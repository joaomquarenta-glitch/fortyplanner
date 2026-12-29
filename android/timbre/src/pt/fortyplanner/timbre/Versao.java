package pt.fortyplanner.timbre;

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

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;

/** Atualiza o Timbre a partir dele próprio. app/timbre.json diz qual é a versão mais recente; o ficheiro tem de ter a impressão digital anunciada e a mesma chave. */
public final class Versao extends BroadcastReceiver {
    private static final String BASE = "https://raw.githubusercontent.com/joaomquarenta-glitch/fortyplanner/"; private static final String[] ONDE = {BASE + "main/app/timbre.json", BASE + "claude/project-thread-q9hmj1/app/timbre.json"};
    static String estado = ""; static boolean ocupado, ha; static Intent pergunta; static Runnable ecra; private static final Handler h = new Handler(Looper.getMainLooper()); private static long visto;
    static PackageInfo esta(Context c) { try { return c.getPackageManager().getPackageInfo(c.getPackageName(), 0); } catch (PackageManager.NameNotFoundException x) { throw new IllegalStateException(x); } }
    private static void diz(String s, boolean o) { h.post(() -> { estado = s; ocupado = o; if (ecra != null) ecra.run(); }); }

    /** Vê sozinho se há novidades, no máximo de hora a hora, e cala-se se não houver internet. */
    static void espreita(Context c) {
        long t = android.os.SystemClock.elapsedRealtime(); if (ocupado || visto != 0 && t - visto < 3600_000L) return; visto = t; Context a = c.getApplicationContext();
        new Thread(() -> { try { JSONObject n = procura(a); if (n != null) h.post(() -> { if (!ocupado) { ha = true; diz("Há uma versão nova: " + n.optString("nome"), false); } }); } catch (IOException x) { h.post(() -> visto = 0); } }).start();
    }
    static void atualiza(Context c) {
        if (ocupado) return; ocupado = true; diz("À procura…", true); Context a = c.getApplicationContext();
        new Thread(() -> {
            File f = new File(a.getCacheDir(), "nova.apk");
            try { JSONObject n = procura(a); if (n == null) { diz("Já tens a versão mais recente.", false); return; } traz(n.getJSONArray("url"), n.getLong("bytes"), f); if (!marca(f).equals(n.getString("sha256"))) throw new IOException("impressão digital diferente"); diz("A instalar…", true); instala(a, f); }
            catch (IOException | JSONException | GeneralSecurityException | RuntimeException x) { diz("Não consegui trazer a versão nova. Fica tudo como estava.", false); } finally { f.delete(); }
        }).start();
    }
    private static JSONObject procura(Context c) throws IOException {
        JSONObject m = null; boolean ouviu = false; long meu = esta(c).getLongVersionCode();
        for (String s : ONDE) try { JSONObject j = new JSONObject(pede(s)); ouviu = true; if (j.getLong("codigo") > (m == null ? meu : m.optLong("codigo"))) m = j; } catch (IOException | JSONException x) { /* esta morada pode não ter o ficheiro */ }
        if (!ouviu) throw new IOException("sem resposta"); return m;
    }
    private static void traz(JSONArray u, long bytes, File f) throws IOException, JSONException {
        HttpURLConnection l = liga(u.getString(0)); long ja = 0; int antes = -1; if (l.getResponseCode() != 200) throw new IOException("resposta");
        try (InputStream i = l.getInputStream(); OutputStream o = new FileOutputStream(f)) { byte[] m = new byte[65536]; for (int k; (k = i.read(m)) > 0; ) { o.write(m, 0, k); ja += k; if (ja > bytes) throw new IOException("grande demais"); int p = (int) (ja * 100 / bytes); if (p != antes) { antes = p; diz("A descarregar, " + p + "%", true); } } } finally { l.disconnect(); }
        if (ja != bytes) throw new IOException("incompleto");
    }
    private static HttpURLConnection liga(String u) throws IOException { HttpURLConnection l = (HttpURLConnection) new java.net.URL(u).openConnection(); l.setConnectTimeout(10_000); l.setReadTimeout(20_000); l.setUseCaches(false); return l; }
    private static String pede(String u) throws IOException { HttpURLConnection l = liga(u); try { if (l.getResponseCode() != 200) throw new IOException("resposta"); try (InputStream i = l.getInputStream()) { return new String(i.readAllBytes(), java.nio.charset.StandardCharsets.UTF_8); } } finally { l.disconnect(); } }
    static String marca(File f) throws IOException, GeneralSecurityException { MessageDigest s = MessageDigest.getInstance("SHA-256"); try (InputStream i = new FileInputStream(f)) { byte[] m = new byte[65536]; for (int k; (k = i.read(m)) > 0; ) s.update(m, 0, k); } StringBuilder t = new StringBuilder(); for (byte b : s.digest()) t.append(String.format("%02x", b)); return t.toString(); }
    private static void instala(Context c, File f) throws IOException {
        PackageInstaller i = c.getPackageManager().getPackageInstaller(); for (PackageInstaller.SessionInfo x : i.getMySessions()) try { i.abandonSession(x.getSessionId()); } catch (RuntimeException e) { /* já tinha acabado */ }
        PackageInstaller.SessionParams p = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL); p.setAppPackageName(c.getPackageName()); p.setSize(f.length()); p.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED); int id = i.createSession(p);
        try (PackageInstaller.Session s = i.openSession(id)) { try (InputStream e = new FileInputStream(f); OutputStream o = s.openWrite("timbre", 0, f.length())) { byte[] m = new byte[65536]; for (int k; (k = e.read(m)) > 0; ) o.write(m, 0, k); s.fsync(o); } s.commit(PendingIntent.getBroadcast(c, id, new Intent(c, Versao.class), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_MUTABLE).getIntentSender()); }
        catch (IOException | RuntimeException x) { try { i.abandonSession(id); } catch (RuntimeException e) { /* já tinha acabado */ } throw x; }
    }
    @Override public void onReceive(Context c, Intent i) {
        int r = i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE); if (r == PackageInstaller.STATUS_PENDING_USER_ACTION) { pergunta = i.getParcelableExtra(Intent.EXTRA_INTENT, Intent.class); diz("À espera da tua confirmação.", false); return; }
        if (r != PackageInstaller.STATUS_SUCCESS) diz(r == PackageInstaller.STATUS_FAILURE_ABORTED ? "" : r == PackageInstaller.STATUS_FAILURE_STORAGE ? "Não há espaço livre para a versão nova." : "O telemóvel não aceitou a versão nova. Fica tudo como estava.", false);
    }
}
