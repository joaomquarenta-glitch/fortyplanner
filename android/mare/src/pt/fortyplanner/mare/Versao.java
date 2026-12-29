package pt.fortyplanner.mare;

import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.content.pm.PackageManager;
import android.os.Handler;
import android.os.Looper;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.DataInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.RandomAccessFile;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.util.zip.GZIPInputStream;

/**
 * Atualiza o Maré a partir do próprio ecrã. O ficheiro mare.json (feito por versao.py) diz qual é a versão mais recente.
 * Descarrega só o que mudou e junta-o ao que já está instalado; se isso falhar, descarrega tudo. O resultado tem de ter a impressão digital anunciada,
 * e o Android só aceita uma versão nova assinada com a mesma chave.
 */
public final class Versao extends BroadcastReceiver {
    static final String BASE = "https://raw.githubusercontent.com/joaomquarenta-glitch/fortyplanner/";
    private static final String[] ONDE = {BASE + "main/app/mare.json", BASE + "claude/project-thread-7cvi49/app/mare.json"};
    enum Passo { PARADO, A_VER, A_DESCARREGAR, A_INSTALAR, EM_DIA }

    /** Só mudam na linha do ecrã. */
    static Passo passo = Passo.PARADO;
    static int parte; // de 0 a 100
    static JSONObject nova; // a versão mais recente, se for mais nova do que esta
    static Intent pergunta; // o pedido do Android para confirmar, à espera de que o Maré esteja à vista
    static Ecra ecra;
    private static long visto;
    private static final Handler h = new Handler(Looper.getMainLooper());
    interface Ecra { void mudou(); void diz(String s); void confirma(); }

    static PackageInfo esta(Context c) { try { return c.getPackageManager().getPackageInfo(c.getPackageName(), 0); } catch (PackageManager.NameNotFoundException x) { throw new IllegalStateException(x); } }
    static boolean ocupado() { return passo == Passo.A_VER || passo == Passo.A_DESCARREGAR || passo == Passo.A_INSTALAR; }
    private static void vai(Passo p) { passo = p; if (ecra != null) ecra.mudou(); }
    private static void falhou(String s) { vai(Passo.PARADO); if (ecra != null) ecra.diz(s); }

    /** Vê sozinho se há novidades, no máximo de hora a hora, sem incomodar se não houver internet. */
    static void espreita(Context c) {
        long agora = android.os.SystemClock.elapsedRealtime();
        if (ocupado() || visto != 0 && agora - visto < 3600_000L) return;
        visto = agora; Context a = c.getApplicationContext();
        new Thread(() -> { try { JSONObject n = procura(a); h.post(() -> { if (!ocupado()) { nova = n; if (ecra != null) ecra.mudou(); } }); } catch (IOException x) { h.post(() -> visto = 0); } }).start();
    }

    /** O botão: vê, descarrega e instala. */
    static void atualiza(Context c) {
        if (ocupado()) return;
        vai(Passo.A_VER); Context a = c.getApplicationContext();
        new Thread(() -> {
            JSONObject n;
            try { n = procura(a); } catch (IOException x) { h.post(() -> falhou("Não consegui ver se há uma versão nova. Confirma a internet e toca outra vez.")); return; }
            h.post(() -> { nova = n; if (n == null) { vai(Passo.EM_DIA); h.postDelayed(() -> { if (passo == Passo.EM_DIA) vai(Passo.PARADO); }, 4000); } else { parte = 0; vai(Passo.A_DESCARREGAR); } });
            if (n == null) return;
            File f = new File(a.getCacheDir(), "nova.apk");
            try {
                traz(a, n, f);
                h.post(() -> vai(Passo.A_INSTALAR));
                instala(a, f);
            } catch (IOException | JSONException | GeneralSecurityException | RuntimeException x) { h.post(() -> falhou(x instanceof SemCaminho ? "Não há caminho da tua versão para a nova. Fica tudo como estava." : "A versão nova não chegou inteira. Fica tudo como estava; toca outra vez em «Atualizar».")); }
            finally { f.delete(); }
        }).start();
    }

    private static boolean calada; // a atualização de agora é a da noite: ninguém está a ver
    /** O mesmo sem ninguém a tocar. Se o Android quiser perguntar, desiste e deixa a versão para o botão. «pode» confirma, já com tudo descarregado, que o telemóvel continua pousado. */
    static void deNoite(Context c, java.util.function.BooleanSupplier pode, Runnable fim) {
        Context a = c.getApplicationContext(); vai(Passo.A_VER);
        new Thread(() -> {
            File f = new File(a.getCacheDir(), "nova.apk"); boolean foi = false;
            try {
                JSONObject n = procura(a);
                if (n != null && a.getSharedPreferences("mare", 0).getLong("noite:recusou", 0) != n.getLong("codigo")) {
                    traz(a, n, f); if (pode.getAsBoolean()) { calada = true; a.getSharedPreferences("mare", 0).edit().putLong("noite:tenta", n.getLong("codigo")).commit(); instala(a, f); foi = true; }
                }
            } catch (IOException | JSONException | GeneralSecurityException | RuntimeException x) { calada = false; }
            finally { f.delete(); }
            boolean espera = foi; h.post(() -> { if (!espera) vai(Passo.PARADO); fim.run(); });
        }).start();
    }

    /** A versão mais recente que esteja anunciada, ou null se já é esta. */
    private static JSONObject procura(Context c) throws IOException {
        JSONObject melhor = null; boolean ouviu = false; long meu = esta(c).getLongVersionCode();
        for (String s : ONDE) try {
            JSONObject j = new JSONObject(new String(tudo(s), StandardCharsets.UTF_8)); ouviu = true;
            if (j.getLong("codigo") > (melhor == null ? meu : melhor.optLong("codigo"))) melhor = j;
        } catch (IOException | JSONException x) { /* esta morada pode não ter o ficheiro */ }
        if (!ouviu) throw new IOException("sem resposta");
        return melhor;
    }

    private static void traz(Context c, JSONObject n, File f) throws IOException, JSONException, GeneralSecurityException {
        JSONObject so = n.optJSONObject("mudou"); so = so == null ? null : so.optJSONObject(String.valueOf(esta(c).getLongVersionCode()));
        if (so != null) {
            File d = new File(c.getCacheDir(), "mudou.bin");
            try { descarrega(so.getJSONArray("url"), so.getLong("bytes"), d, Versao::andou); junta(new File(c.getApplicationInfo().sourceDir), d, f); if (certo(f, n)) return; }
            catch (IOException | RuntimeException x) { /* segue para o ficheiro inteiro */ }
            finally { d.delete(); }
        }
        if (so == null && n.getJSONArray("url").length() == 0) throw new SemCaminho();
        descarrega(n.getJSONArray("url"), n.getLong("bytes"), f, Versao::andou);
        if (!certo(f, n)) throw new IOException("impressão digital diferente");
    }

    private static final class SemCaminho extends IOException { }
    private static HttpURLConnection abre(String s) throws IOException {
        HttpURLConnection l = (HttpURLConnection) new URL(s).openConnection(); l.setConnectTimeout(10_000); l.setReadTimeout(20_000); l.setUseCaches(false);
        if (l.getResponseCode() != 200) { int n = l.getResponseCode(); l.disconnect(); throw new IOException("resposta " + n); }
        return l;
    }
    private static byte[] tudo(String s) throws IOException {
        HttpURLConnection l = abre(s);
        try (InputStream i = l.getInputStream()) { ByteArrayOutputStream b = new ByteArrayOutputStream(); byte[] m = new byte[4096]; for (int k; (k = i.read(m)) > 0; ) { b.write(m, 0, k); if (b.size() > 65536) throw new IOException("grande demais"); } return b.toByteArray(); }
        finally { l.disconnect(); }
    }
    private static void andou(int p) { h.post(() -> { parte = p; if (ecra != null) ecra.mudou(); }); }
    /** Experimenta as moradas por ordem. */
    static void descarrega(JSONArray moradas, long bytes, File f, java.util.function.IntConsumer andou) throws IOException, JSONException {
        IOException ultimo = new IOException("sem morada");
        for (int q = 0; q < moradas.length(); q++) try {
            HttpURLConnection l = abre(moradas.getString(q)); long ja = 0; int antes = -1;
            try (InputStream i = l.getInputStream(); OutputStream o = new FileOutputStream(f)) {
                byte[] m = new byte[65536];
                for (int k; (k = i.read(m)) > 0; ) {
                    o.write(m, 0, k); ja += k; if (ja > bytes) throw new IOException("grande demais");
                    int p = (int) (ja * 100 / bytes); if (p != antes) { antes = p; andou.accept(p); }
                }
            } finally { l.disconnect(); }
            if (ja != bytes) throw new IOException("incompleto");
            return;
        } catch (IOException x) { ultimo = x; }
        throw ultimo;
    }

    /** Refaz a versão nova: pedaços iguais vêm da instalada, os outros do ficheiro descarregado (ver versao.py). */
    private static void junta(File velha, File mudou, File f) throws IOException {
        try (RandomAccessFile v = new RandomAccessFile(velha, "r"); DataInputStream d = new DataInputStream(new BufferedInputStream(new GZIPInputStream(new FileInputStream(mudou)))); OutputStream o = new FileOutputStream(f)) {
            byte[] m = new byte[65536];
            for (int n = d.readInt(); n > 0; n--) {
                boolean igual = d.readBoolean(); if (igual) v.seek(d.readLong());
                for (long falta = d.readLong(); falta > 0; ) { int k = (int) Math.min(m.length, falta); if (igual) v.readFully(m, 0, k); else d.readFully(m, 0, k); o.write(m, 0, k); falta -= k; }
            }
        }
    }
    private static boolean certo(File f, JSONObject n) throws IOException, JSONException, GeneralSecurityException { return marca(f).equals(n.getString("sha256")); }
    static String marca(File f) throws IOException, GeneralSecurityException {
        MessageDigest s = MessageDigest.getInstance("SHA-256");
        try (InputStream i = new FileInputStream(f)) { byte[] m = new byte[65536]; for (int k; (k = i.read(m)) > 0; ) s.update(m, 0, k); }
        StringBuilder t = new StringBuilder(); for (byte b : s.digest()) t.append(String.format("%02x", b));
        return t.toString();
    }

    private static void instala(Context c, File f) throws IOException {
        PackageInstaller i = c.getPackageManager().getPackageInstaller();
        for (PackageInstaller.SessionInfo x : i.getMySessions()) try { i.abandonSession(x.getSessionId()); } catch (RuntimeException e) { /* já tinha acabado */ }
        PackageInstaller.SessionParams p = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        p.setAppPackageName(c.getPackageName()); p.setSize(f.length());
        p.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED); // o Android pode perguntar na mesma
        int id = i.createSession(p);
        try (PackageInstaller.Session s = i.openSession(id)) {
            try (InputStream e = new FileInputStream(f); OutputStream o = s.openWrite("mare", 0, f.length())) { byte[] m = new byte[65536]; for (int k; (k = e.read(m)) > 0; ) o.write(m, 0, k); s.fsync(o); }
            if (!calada) c.getSharedPreferences("mare", 0).edit().putLong("atualizar", System.currentTimeMillis()).commit();
            s.commit(PendingIntent.getBroadcast(c, id, new Intent(c, Versao.class), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_MUTABLE).getIntentSender());
        } catch (IOException | RuntimeException x) { try { i.abandonSession(id); } catch (RuntimeException e) { /* já tinha acabado */ } throw x; }
    }

    /** A resposta do Android. Quando corre bem, este programa já foi trocado pelo novo e nada disto se vê. */
    @Override public void onReceive(Context c, Intent i) {
        if (Intent.ACTION_MY_PACKAGE_REPLACED.equals(i.getAction())) { // já é a versão nova: volta ao ecrã, porque o Android mostrou a aplicação que estava por baixo
            if (c.getSharedPreferences("mare", 0).getLong("atualizar", 0) > System.currentTimeMillis() - 120_000)
                try { c.startActivity(new Intent(c, Principal.class).setAction(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); } catch (RuntimeException x) { /* fica para o botão de início */ }
            return;
        }
        int r = i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
        if (calada) { // de noite não se pergunta nada nem se diz nada
            calada = false; vai(Passo.PARADO); android.content.SharedPreferences p = c.getSharedPreferences("mare", 0); if (r != PackageInstaller.STATUS_SUCCESS) p.edit().putLong("noite:recusou", p.getLong("noite:tenta", 0)).apply();
            if (r == PackageInstaller.STATUS_PENDING_USER_ACTION) try { c.getPackageManager().getPackageInstaller().abandonSession(i.getIntExtra(PackageInstaller.EXTRA_SESSION_ID, -1)); } catch (RuntimeException x) { /* já tinha acabado */ }
            return;
        }
        if (r == PackageInstaller.STATUS_PENDING_USER_ACTION) { pergunta = i.getParcelableExtra(Intent.EXTRA_INTENT); if (ecra != null) ecra.confirma(); return; }
        pergunta = null; if (r == PackageInstaller.STATUS_SUCCESS) return;
        if (r == PackageInstaller.STATUS_FAILURE_ABORTED) vai(Passo.PARADO);
        else falhou(r == PackageInstaller.STATUS_FAILURE_STORAGE ? "Não há espaço livre para a versão nova." : "O telemóvel não aceitou a versão nova. Fica tudo como estava.");
    }
}
