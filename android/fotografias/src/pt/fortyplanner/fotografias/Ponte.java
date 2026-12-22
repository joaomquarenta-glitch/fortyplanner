package pt.fortyplanner.fotografias;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;
import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.List;

/**
 * Entrega as fotografias ao FortyPlanner dentro do próprio telemóvel. Só ouve em 127.0.0.1, com um código novo de cada vez,
 * só responde à página do FortyPlanner, e fecha depois de entregar (ou ao fim de dois minutos e meio sem pedidos). Não grava nada.
 * Contactos: /código/lista (quem tem fotografia) e /código/fotos/1-5-9 (as fotografias dessas pessoas).
 * Galeria: /código/galeria/lista, /código/galeria/minis/1-5-9, /código/galeria/grandes/1-5 e /código/galeria/fim.
 */
public final class Ponte extends Service {
    static final String ORIGEM = "https://joaomquarenta-glitch.github.io";
    private static final int TEMPO = 150_000;
    private static volatile ServerSocket porta;
    private static volatile String codigo;
    static final String GALERIA = "galeria";
    static volatile boolean entregue;

    /** Abre a porta. Devolve «porta-código» para a ligação que abre a Família. */
    static synchronized String abre() throws IOException {
        fecha();
        entregue = false;
        byte[] b = new byte[16];
        new SecureRandom().nextBytes(b);
        StringBuilder s = new StringBuilder();
        for (byte x : b) s.append(String.format("%02x", x));
        codigo = s.toString();
        porta = new ServerSocket(0, 4, InetAddress.getByAddress(new byte[] {127, 0, 0, 1}));
        return porta.getLocalPort() + "-" + codigo;
    }

    static synchronized void fecha() {
        ServerSocket p = porta;
        porta = null;
        if (p != null) try { p.close(); } catch (IOException x) { /* já estava fechada */ }
    }

    @Override public IBinder onBind(Intent i) { return null; }

    @Override public int onStartCommand(Intent i, int f, int id) {
        NotificationManager m = getSystemService(NotificationManager.class);
        final boolean galeria = i != null && i.getBooleanExtra(GALERIA, false);
        m.createNotificationChannel(new NotificationChannel("ponte", "Passagem de fotografias", NotificationManager.IMPORTANCE_LOW));
        Notification aviso = new Notification.Builder(this, "ponte").setSmallIcon(android.R.drawable.stat_sys_upload).setContentTitle(galeria ? "A passar as fotografias para o FortyPlanner" : "A passar as fotografias para a Família").build();
        // Milhares de fotografias levam mais do que os três minutos de um serviço curto.
        if (Build.VERSION.SDK_INT < 34) startForeground(1, aviso);
        else startForeground(1, aviso, galeria ? ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC : ServiceInfo.FOREGROUND_SERVICE_TYPE_SHORT_SERVICE);
        final ServerSocket p = porta;
        final String c = codigo;
        new Thread(() -> {
            if (p != null) try (Galeria g = galeria ? new Galeria(this) : null) { serve(p, c, g); }
            if (p == porta) fecha(); // se entretanto começou outra passagem, a porta já é dela
            stopSelf(id);
        }).start();
        return START_NOT_STICKY;
    }

    @Override public void onTimeout(int id) { fecha(); stopSelf(); }
    @Override public void onTimeout(int id, int tipo) { fecha(); stopSelf(); }

    private void serve(ServerSocket p, String c, Galeria g) {
        long fim = System.currentTimeMillis() + TEMPO;
        while (!entregue) {
            int resta = (int) (fim - System.currentTimeMillis());
            if (resta <= 0) return;
            try {
                p.setSoTimeout(resta);
                try (Socket s = p.accept()) { s.setSoTimeout(5000); if (responde(s, c, g)) fim = System.currentTimeMillis() + TEMPO; }
            } catch (IOException x) { if (p.isClosed()) return; /* ligação que caiu: espera pela seguinte */ }
        }
    }

    /** Verdadeiro quando foi um pedido da galeria: a passagem continua enquanto a página pedir. */
    private boolean responde(Socket s, String c, Galeria g) throws IOException {
        BufferedReader r = new BufferedReader(new InputStreamReader(s.getInputStream(), StandardCharsets.US_ASCII));
        String pedido = r.readLine(), origem = "";
        for (String l; (l = r.readLine()) != null && !l.isEmpty(); ) if (l.regionMatches(true, 0, "origin:", 0, 7)) origem = l.substring(7).trim();
        OutputStream o = s.getOutputStream();
        String base = "Access-Control-Allow-Origin: " + ORIGEM + "\r\nAccess-Control-Allow-Private-Network: true\r\nCache-Control: no-store\r\nConnection: close\r\n";
        boolean certo = pedido != null && ORIGEM.equals(origem) && pedido.contains(" /" + c + "/");
        if (certo && pedido.startsWith("OPTIONS ")) { o.write(("HTTP/1.1 204 No Content\r\n" + base + "\r\n").getBytes(StandardCharsets.US_ASCII)); return false; }
        if (!certo || !pedido.startsWith("GET ")) { o.write("HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n".getBytes(StandardCharsets.US_ASCII)); return false; }
        String caminho = pedido.split(" ")[1].substring(c.length() + 2);
        boolean fotos = caminho.startsWith("fotos/"), gal = caminho.startsWith("galeria/"), fim = caminho.equals("galeria/fim");
        String tipo = "application/json; charset=utf-8";
        byte[] f;
        try {
            List<Long> ids = new ArrayList<>();
            for (String x : caminho.substring(caminho.lastIndexOf('/') + 1).split("-")) if (x.matches("\\d{1,18}") && ids.size() < 200) ids.add(Long.parseLong(x));
            if (fim) f = "[]".getBytes(StandardCharsets.US_ASCII);
            else if (gal) {
                boolean lista = caminho.equals("galeria/lista");
                if (!lista) tipo = "application/octet-stream";
                f = lista ? g.lista() : caminho.startsWith("galeria/grandes/") ? g.grandes(ids) : g.minis(ids);
            } else f = fotos ? new Leitor(this).fotos(ids) : new Leitor(this).lista();
        } catch (RuntimeException x) { o.write(("HTTP/1.1 500 Erro\r\nContent-Length: 0\r\n" + base + "\r\n").getBytes(StandardCharsets.US_ASCII)); return false; }
        o.write(("HTTP/1.1 200 OK\r\nContent-Type: " + tipo + "\r\nContent-Length: " + f.length + "\r\n" + base + "\r\n").getBytes(StandardCharsets.US_ASCII));
        o.write(f);
        o.flush();
        entregue = fotos || fim;
        return gal;
    }
}
