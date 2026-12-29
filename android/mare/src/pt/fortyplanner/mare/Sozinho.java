package pt.fortyplanner.mare;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONObject;

import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Calendar;

/**
 * O cenário escolhe-se a si próprio: chove em Lisboa, é a Chuva; senão, é a hora que manda.
 * O tempo vem do Open-Meteo (gratuito, sem conta). O pedido leva só as coordenadas de Lisboa: nada do telemóvel nem do dono.
 */
final class Sozinho {
    private static final String TEMPO = "https://api.open-meteo.com/v1/forecast?latitude=38.72&longitude=-9.14&current=weather_code,cloud_cover&timezone=Europe%2FLisbon";
    private static final int MAR = 0, LUA = 1, SOL = 2, CHUVA = 3, LAREIRA = 4, LISBOA = 5, NUVENS = 8, NEVE = 9, FOGO = 10;
    private static final long MEIA_HORA = 30 * 60_000L;
    private static boolean aVer; private static long tentou;

    static boolean ligado(Context c) { return p(c).getBoolean("sozinho", false); }
    static void liga(Context c, boolean sim) { p(c).edit().putBoolean("sozinho", sim).apply(); }
    private static SharedPreferences p(Context c) { return c.getSharedPreferences("mare", 0); }

    /** O melhor cenário para agora, entre os que já estão no telemóvel. */
    static int qual(Context c) {
        SharedPreferences p = p(c); boolean fresco = Math.abs(System.currentTimeMillis() - p.getLong("tempo:quando", 0)) < 3 * MEIA_HORA; // com mais de hora e meia, o tempo já não conta
        for (int q : ordem(Calendar.getInstance(), fresco ? p.getInt("tempo:codigo", -1) : -1, fresco ? p.getInt("tempo:nuvens", 50) : 50)) if (Cena.ha(c, q)) return q;
        return MAR;
    }
    /** Do mais indicado para o menos; os códigos do tempo são os da Organização Meteorológica Mundial. */
    static int[] ordem(Calendar a, int codigo, int nuvens) {
        int h = a.get(Calendar.HOUR_OF_DAY), dia = a.get(Calendar.DAY_OF_YEAR), mes = a.get(Calendar.MONTH) + 1, d = a.get(Calendar.DAY_OF_MONTH);
        if (mes == 12 && d == 31 && h >= 22) return new int[]{LISBOA, LUA}; // o fogo de artifício guarda-se para a meia-noite (Ano)
        if (mes == 1 && d == 1 && h < 3 || mes == 6 && d == 12 && h >= 22) return new int[]{FOGO, LISBOA, LUA};
        if (codigo >= 71 && codigo <= 77 || codigo == 85 || codigo == 86) return new int[]{NEVE, LAREIRA, CHUVA};
        if (codigo >= 51) return new int[]{CHUVA};
        // o sol põe-se perto das 17h15 em dezembro e das 21h05 em junho (hora de Lisboa, já com a hora de verão)
        double onda = Math.cos((dia - 172) * 2 * Math.PI / 365), poe = 19.1 + 1.9 * onda + (mes > 3 && mes < 11 ? 0 : -.1), nasce = 7.0 - .85 * onda, t = h + a.get(Calendar.MINUTE) / 60.0;
        boolean frio = mes >= 11 || mes <= 3;
        if (t >= nasce - .75 && t < nasce + 2) return codigo == 45 || codigo == 48 || nuvens >= 40 ? new int[]{NUVENS, MAR} : new int[]{MAR};
        if (t >= nasce && t < poe - 1.5) return codigo == 45 || codigo == 48 ? new int[]{NUVENS, MAR} : new int[]{MAR};
        if (t >= poe - 1.5 && t < poe + .6) return new int[]{SOL};
        if (t >= poe && t < 23) return frio ? new int[]{LAREIRA, LISBOA, LUA} : new int[]{LISBOA, LUA};
        return new int[]{LUA};
    }
    /** Vai ver o tempo, no máximo de meia em meia hora; sem internet, fica só a hora. */
    static void ve(Context c, Runnable depois) {
        SharedPreferences p = p(c); long agora = System.currentTimeMillis();
        if (!ligado(c) || aVer || Math.abs(agora - p.getLong("tempo:quando", 0)) < MEIA_HORA || Math.abs(agora - tentou) < 5 * 60_000L) return;
        aVer = true; tentou = agora; android.os.Handler h = new android.os.Handler(android.os.Looper.getMainLooper());
        new Thread(() -> {
            try {
                HttpURLConnection l = (HttpURLConnection) new URL(TEMPO).openConnection(); l.setConnectTimeout(8000); l.setReadTimeout(8000);
                try (InputStream f = l.getInputStream()) {
                    JSONObject o = new JSONObject(new String(f.readNBytes(20000), StandardCharsets.UTF_8)).getJSONObject("current");
                    p.edit().putInt("tempo:codigo", o.getInt("weather_code")).putInt("tempo:nuvens", o.optInt("cloud_cover", 50)).putLong("tempo:quando", System.currentTimeMillis()).apply();
                } finally { l.disconnect(); }
            } catch (Exception e) { /* fica o que se sabia */ }
            h.post(() -> { aVer = false; depois.run(); });
        }).start();
    }
}
