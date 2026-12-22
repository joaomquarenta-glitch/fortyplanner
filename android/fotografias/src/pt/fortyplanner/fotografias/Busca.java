package pt.fortyplanner.fotografias;

import android.content.Context;
import android.content.SharedPreferences;
import android.util.Base64;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.json.JSONObject;

/**
 * Vai buscar à conta o resumo que o FortyPlanner deixa para o widget (js/widget.js). Vem cifrado: só este telemóvel e o FortyPlanner têm a chave.
 * O código e a chave chegam uma vez, pelo botão «Pôr no ecrã do telemóvel» (Ligar.java), e ficam na pasta privada desta app.
 */
final class Busca {
    private static final String ONDE = "https://wciykayydkunczegjenz.supabase.co/rest/v1/rpc/planner_widget_le", PUBLICA = "sb_publishable__giiy-Dgr_E60GbfSjf8Iw_Z-33EfTG";
    private static final String FORMA = "[A-Za-z0-9_-]{43}"; // 32 bytes

    private static SharedPreferences prefs(Context c) { return c.getSharedPreferences("widget", Context.MODE_PRIVATE); }
    private static File ficheiro(Context c) { return new File(c.getFilesDir(), "widget.json"); }

    static boolean ligado(Context c) { return prefs(c).contains("t"); }

    static boolean liga(Context c, String t, String k) {
        if (t == null || k == null || !t.matches(FORMA) || !k.matches(FORMA)) return false;
        SharedPreferences p = prefs(c);
        if (!t.equals(p.getString("t", "")) || !k.equals(p.getString("k", ""))) p.edit().putString("t", t).putString("k", k).remove("at").commit();
        return true;
    }

    /** O último resumo recebido, ou null. */
    static JSONObject guardado(Context c) {
        try { return new JSONObject(new String(Files.readAllBytes(ficheiro(c).toPath()), StandardCharsets.UTF_8)); } catch (Exception x) { return null; }
    }

    /** Verdadeiro se chegou alguma coisa nova. Sem rede fica tudo como estava. */
    static synchronized boolean agora(Context c) {
        SharedPreferences p = prefs(c);
        String t = p.getString("t", null), k = p.getString("k", null);
        if (t == null || k == null) return false;
        try {
            String r = pede(new JSONObject().put("segredo", t).put("desde", ficheiro(c).exists() ? p.getString("at", "") : "").toString());
            if (r.trim().equals("null")) { // o widget foi desligado no FortyPlanner
                ficheiro(c).delete();
                p.edit().clear().commit();
                return true;
            }
            JSONObject o = new JSONObject(r);
            if (!o.has("dados")) return false;
            byte[] d = Base64.decode(o.getString("dados"), Base64.DEFAULT);
            Cipher z = Cipher.getInstance("AES/GCM/NoPadding");
            z.init(Cipher.DECRYPT_MODE, new SecretKeySpec(Base64.decode(k, Base64.URL_SAFE), "AES"), new GCMParameterSpec(128, d, 0, 12));
            byte[] claro = z.doFinal(d, 12, d.length - 12);
            new JSONObject(new String(claro, StandardCharsets.UTF_8)); // só se guarda o que se consegue ler
            File novo = new File(c.getFilesDir(), "widget.novo");
            try (OutputStream s = new FileOutputStream(novo)) { s.write(claro); }
            if (!novo.renameTo(ficheiro(c))) return false;
            p.edit().putString("at", o.getString("at")).commit();
            return true;
        } catch (Exception x) { return false; }
    }

    private static String pede(String corpo) throws IOException {
        HttpURLConnection h = (HttpURLConnection) new URL(ONDE).openConnection();
        try {
            h.setConnectTimeout(4000); h.setReadTimeout(4500);
            h.setRequestMethod("POST"); h.setDoOutput(true);
            h.setRequestProperty("Content-Type", "application/json"); h.setRequestProperty("apikey", PUBLICA);
            try (OutputStream s = h.getOutputStream()) { s.write(corpo.getBytes(StandardCharsets.UTF_8)); }
            if (h.getResponseCode() != 200) throw new IOException("resposta " + h.getResponseCode());
            ByteArrayOutputStream b = new ByteArrayOutputStream();
            try (InputStream i = h.getInputStream()) { byte[] m = new byte[16384]; for (int n; (n = i.read(m)) > 0; ) { b.write(m, 0, n); if (b.size() > 1_000_000) throw new IOException("grande demais"); } }
            return b.toString("UTF-8");
        } finally { h.disconnect(); }
    }

    private Busca() { }
}
