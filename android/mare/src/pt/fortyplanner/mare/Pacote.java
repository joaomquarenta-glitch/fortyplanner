package pt.fortyplanner.mare;

import android.content.Context;
import android.os.Handler;
import android.os.Looper;

import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.function.Consumer;
import java.util.function.IntConsumer;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

/** O filme e os sons de um cenário que só se descarregam quando se escolhe, e ficam no telemóvel. Feitos por pacote.py. */
final class Pacote {
    final String nome, sha, morada; final long bytes; private Pacote resto;
    /** O número do commit diz exatamente que ficheiro é; a impressão digital confirma que chegou inteiro. */
    Pacote(String nome, String commit, long bytes, String sha) { this.nome = nome; this.sha = sha; this.bytes = bytes; morada = Versao.BASE + commit + "/app/cenas/" + nome + ".zip"; }

    /** Um cenário que não cabe num ficheiro só (o GitHub recusa 100 MB): esta é a parte seguinte, que pode ter outra, e ficam todas na mesma pasta. */
    Pacote mais(Pacote segunda) { resto = segunda; return this; }

    private static File raiz(Context c) { return new File(c.getNoBackupFilesDir(), "cenas"); }
    private File pasta(Context c) { return new File(raiz(c), nome + "-" + marcas()); }
    boolean ha(Context c) { return pasta(c).isDirectory(); }
    String em(Context c, String ficheiro) { return new File(pasta(c), ficheiro).getPath(); }
    String peso() { return Math.max(1, Math.round(total() / 1e6)) + " MB"; }

    private String marcas() { return sha.substring(0, 8) + (resto == null ? "" : resto.marcas()); }
    private long total() { return bytes + (resto == null ? 0 : resto.total()); }

    private static boolean ocupado;
    static boolean ocupado() { return ocupado; }
    /** Vai buscar o cenário. «andou» recebe a percentagem e «fim» diz se ficou pronto, os dois na linha do ecrã. */
    void traz(Context c0, IntConsumer andou, Consumer<Boolean> fim) {
        Context c = c0.getApplicationContext(); Handler h = new Handler(Looper.getMainLooper()); ocupado = true;
        new Thread(() -> {
            File z = new File(c.getCacheDir(), nome + ".zip"), novo = new File(raiz(c), "novo"); boolean bem = false;
            try {
                apaga(novo); if (!novo.mkdirs()) throw new IOException("sem espaço");
                long antes = 0;
                for (Pacote q = this; q != null; antes += q.bytes, q = q.resto) {
                    long ja = antes, b = q.bytes; Versao.descarrega(new org.json.JSONArray().put(q.morada), b, z, n -> h.post(() -> andou.accept((int) ((ja * 100 + b * n) / total()))));
                    if (!Versao.marca(z).equals(q.sha)) throw new IOException("impressão digital diferente");
                    try (ZipInputStream i = new ZipInputStream(new BufferedInputStream(new FileInputStream(z)))) {
                        byte[] m = new byte[65536];
                        for (ZipEntry e; (e = i.getNextEntry()) != null; ) try (OutputStream o = new FileOutputStream(new File(novo, new File(e.getName()).getName()))) { for (int k; (k = i.read(m)) > 0; ) o.write(m, 0, k); }
                    }
                    z.delete();
                }
                File[] outras = raiz(c).listFiles((d, n) -> n.startsWith(nome + "-")); // versões antigas deste cenário
                bem = novo.renameTo(pasta(c)); if (bem && outras != null) for (File f : outras) if (!f.equals(pasta(c))) apaga(f);
            } catch (Exception x) { /* fica como estava */ }
            finally { z.delete(); apaga(novo); }
            boolean ok = bem; h.post(() -> { ocupado = false; fim.accept(ok); });
        }).start();
    }
    private static void apaga(File f) { File[] d = f.listFiles(); if (d != null) for (File x : d) apaga(x); f.delete(); }
}
