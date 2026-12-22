package pt.fortyplanner.fotografias;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.Service;
import android.content.Intent;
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
 * só responde à página do FortyPlanner, e fecha depois de entregar (ou ao fim de dois minutos e meio). Não grava nada.
 * Pedidos: /código/lista (quem tem fotografia) e /código/fotos/1-5-9 (as fotografias dessas pessoas).
 */
public final class Ponte extends Service {
    static final String ORIGEM = "https://joaomquarenta-glitch.github.io";
    private static final int TEMPO = 150_000;
    private static volatile ServerSocket porta;
    private static volatile String codigo;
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
        m.createNotificationChannel(new NotificationChannel("ponte", "Fotografias para a Família", NotificationManager.IMPORTANCE_LOW));
        startForeground(1, new Notification.Builder(this, "ponte").setSmallIcon(android.R.drawable.stat_sys_upload).setContentTitle("A passar as fotografias para a Família").build());
        final ServerSocket p = porta;
        final String c = codigo;
        new Thread(() -> {
            if (p != null) serve(p, c);
            if (p == porta) fecha(); // se entretanto começou outra passagem, a porta já é dela
            stopSelf(id);
        }).start();
        return START_NOT_STICKY;
    }

    @Override public void onTimeout(int id) { fecha(); stopSelf(); }

    private void serve(ServerSocket p, String c) {
        long fim = System.currentTimeMillis() + TEMPO;
        while (!entregue) {
            int resta = (int) (fim - System.currentTimeMillis());
            if (resta <= 0) return;
            try {
                p.setSoTimeout(resta);
                try (Socket s = p.accept()) { s.setSoTimeout(5000); responde(s, c); }
            } catch (IOException x) { if (p.isClosed()) return; /* ligação que caiu: espera pela seguinte */ }
        }
    }

    private void responde(Socket s, String c) throws IOException {
        BufferedReader r = new BufferedReader(new InputStreamReader(s.getInputStream(), StandardCharsets.US_ASCII));
        String pedido = r.readLine(), origem = "";
        for (String l; (l = r.readLine()) != null && !l.isEmpty(); ) if (l.regionMatches(true, 0, "origin:", 0, 7)) origem = l.substring(7).trim();
        OutputStream o = s.getOutputStream();
        String base = "Access-Control-Allow-Origin: " + ORIGEM + "\r\nAccess-Control-Allow-Private-Network: true\r\nCache-Control: no-store\r\nConnection: close\r\n";
        boolean certo = pedido != null && ORIGEM.equals(origem) && pedido.contains(" /" + c + "/");
        if (certo && pedido.startsWith("OPTIONS ")) { o.write(("HTTP/1.1 204 No Content\r\n" + base + "\r\n").getBytes(StandardCharsets.US_ASCII)); return; }
        if (!certo || !pedido.startsWith("GET ")) { o.write("HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n".getBytes(StandardCharsets.US_ASCII)); return; }
        String caminho = pedido.split(" ")[1].substring(c.length() + 2);
        boolean fotos = caminho.startsWith("fotos/");
        Leitor leitor = new Leitor(this);
        byte[] f;
        try {
            List<Long> ids = new ArrayList<>();
            if (fotos) for (String x : caminho.substring(6).split("-")) if (!x.isEmpty() && ids.size() < 200) ids.add(Long.parseLong(x));
            f = fotos ? leitor.fotos(ids) : leitor.lista();
        } catch (RuntimeException x) { o.write(("HTTP/1.1 500 Erro\r\nContent-Length: 0\r\n" + base + "\r\n").getBytes(StandardCharsets.US_ASCII)); return; }
        o.write(("HTTP/1.1 200 OK\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: " + f.length + "\r\n" + base + "\r\n").getBytes(StandardCharsets.US_ASCII));
        o.write(f);
        o.flush();
        entregue = fotos;
    }
}
