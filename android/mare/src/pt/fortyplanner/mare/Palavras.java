package pt.fortyplanner.mare;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.ApplicationInfo;
import android.content.pm.LauncherActivityInfo;
import android.content.pm.LauncherApps;
import android.os.Process;

import java.text.Collator;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/** Que aplicações ficam em cada palavra. A primeira regra que servir decide; o que a pessoa mudar à mão fica acima de tudo. */
final class Palavras {
    static final String[] NOMES = {"Falar", "Ir", "Pagar", "Trabalhar", "Cuidar", "Ver", "Ouvir", "Fotografar", "Forty", "Tudo"};
    static final int TUDO = 9;
    static final Locale PT = new Locale("pt", "PT");

    static final class App { String nome, limpo, id; LauncherActivityInfo info; int palavra = -1; int ordem = 999; float uso; float[] horas; }

    // Cada linha: palavra e pedaços do nome ou do pacote, pela ordem em que aparecem na lista.
    private static final Object[][] REGRAS = {
        {8, "fortyplanner", "=forty", "forty"},
        {6, "youtube.music", "spotify", "sonos", "shazam", "podcast", "soundcloud", "deezer", "tidal", "heytap.music", "music", "musica", "radio"},
        {0, "whatsapp", "dialer", "=telefone", "apps.messaging", "=mensagens", ".mms", "facebook.orca", "instagram", "facebook.katana", "barcelona", "threads", "telegram", "signal", "tinder", "linkedin", "discord", "=contactos", "contacts", "messenger"},
        {1, "waze", "apps.maps", "ubercab", "taxify", "bolt", "booking", "weather", "meteorologia", "compass", "bussola", "carris", "metrolisboa", "cp.pt", "ryanair", "tap.", "airbnb"},
        {7, "camera", "camara", "gallery", "=fotografias", "apps.photos", "vsco", "snapseed", "niksoftware", "capcut", "lemon.", "lightroom", "photoshop"},
        {5, "stremio", "youtube", "netflix", "meo", "nos.tv", "vlc", "primevideo", "amazonvideo", "disney", "hbo", "max.", "plex", "apps.tv", "googletv", "=videos", "uci", "tv"},
        {4, "sns24", "sns 24", "sams", "mi fitness", "xiaomi.wearable", "withings", "oralb", "oral-b", "health", "saude", "fitness", "relax", "zepp", "medis", "farmacia"},
        {2, "mbway", "mb way", "millennium", "wallet", "paypal", "pingodoce", "pingo doce", "lidl", "continente", "cartao", "oney", "corteingles", "corte ingles", "santander", "cgd", "caixa", "novobanco", "bpi", "revolut", "scml", "jogossantacasa", "shop", "temu", "amazon.mshop", "fever"},
        {3, "outlook", "microsoft.teams", "=teams", "office.word", "=word", "office.excel", "=excel", "sharepoint", "pdf", "ponto", "calendar", "=calendario", "=gmail", "android.gm", "notebook", "=notas", ".note", "docs", "drive", "microsoft", "translate", "tradu", "recorder", "gravador", "claude", "chatgpt", "openai", "bard", "gemini", "copilot", "chrome", "authenticator", "bitwarden", "github", "wps", "files", "ficheiros"},
    };

    static String limpa(String s) { return Normalizer.normalize(s, Normalizer.Form.NFD).replaceAll("\\p{M}", "").toLowerCase(PT).trim(); }

    static List<App> todas(Context c) {
        LauncherApps la = c.getSystemService(LauncherApps.class);
        SharedPreferences p = c.getSharedPreferences("mare", 0);
        List<App> r = new ArrayList<>();
        for (LauncherActivityInfo i : la.getActivityList(null, Process.myUserHandle())) {
            String pac = i.getComponentName().getPackageName();
            if (pac.equals(c.getPackageName())) continue;
            App a = new App(); a.info = i; a.nome = String.valueOf(i.getLabel()).trim(); a.limpo = limpa(a.nome); a.id = i.getComponentName().flattenToShortString();
            arruma(a, pac.toLowerCase(Locale.ROOT), i.getApplicationInfo().category);
            a.palavra = p.getInt("palavra:" + a.id, a.palavra);
            if (p.contains("primeira:" + a.id)) a.ordem = -1;
            a.uso = uso(p, a.id); a.horas = horas(p, a.id);
            r.add(a);
        }
        distingue(r);
        Collator k = Collator.getInstance(PT); k.setStrength(Collator.PRIMARY);
        r.sort((x, y) -> k.compare(x.nome, y.nome));
        return r;
    }

    // ---------- As que mais usas ----------
    private static final double METADE = 14 * 86400000.0; // passados 14 dias, uma abertura vale metade
    static float uso(SharedPreferences p, String id) {
        float n = p.getFloat("uso:" + id, 0);
        return n == 0 ? 0 : (float) (n * Math.pow(.5, Math.max(0, System.currentTimeMillis() - p.getLong("quando:" + id, 0)) / METADE));
    }
    static void usou(SharedPreferences p, App a) {
        // cada abertura fica também na sua hora, com os dias de trabalho separados do fim de semana; as antigas vão perdendo peso como o resto
        float antes = p.getFloat("uso:" + a.id, 0), fica = antes == 0 ? 1 : uso(p, a.id) / antes; float[] h = horas(p, a.id); for (int i = 0; i < h.length; i++) h[i] *= fica;
        h[casa(java.util.Calendar.getInstance())]++; a.horas = h; StringBuilder t = new StringBuilder(); for (float x : h) t.append(x < .01f ? "0" : String.format(Locale.ROOT, "%.2f", x)).append(' ');
        p.edit().putString("horas:" + a.id, t.toString().trim()).apply(); a.uso = uso(p, a.id) + 1;
        p.edit().putFloat("uso:" + a.id, a.uso).putLong("quando:" + a.id, System.currentTimeMillis()).apply();
    }

    // ---------- As da hora ----------
    /** 24 horas dos dias de trabalho e depois 24 do fim de semana. */
    static int casa(java.util.Calendar c) { int d = c.get(java.util.Calendar.DAY_OF_WEEK); return c.get(java.util.Calendar.HOUR_OF_DAY) + (d == java.util.Calendar.SATURDAY || d == java.util.Calendar.SUNDAY ? 24 : 0); }
    static float[] horas(SharedPreferences p, String id) {
        float[] h = new float[48]; String[] t = p.getString("horas:" + id, "").split(" "); if (t.length == 48) for (int i = 0; i < 48; i++) try { h[i] = Float.parseFloat(t[i]); } catch (NumberFormatException e) { h[i] = 0; }
        return h;
    }
    /** Quanto se costuma abrir a esta hora, a contar também a hora antes e a seguinte, e um pouco o outro tipo de dia. */
    static float daHora(float[] h, int casa) {
        if (h == null) return 0; int q = casa % 24, d = casa - q; float s = 0;
        for (int k = -1; k <= 1; k++) { int i = (q + k + 24) % 24; s += (k == 0 ? 1 : .55f) * (h[d + i] + .3f * h[24 - d + i]); }
        return s;
    }
    /** O que decide a ordem: o hábito desta hora vale quatro vezes mais do que o uso geral, mas uma só abertura não chega para trocar o costume. */
    static float peso(App a, int casa) { float h = daHora(a.horas, casa); return a.uso + (h < 1.5f ? 0 : 4 * h); }

    /** Duas aplicações com o mesmo nome passam a dizer de quem são. */
    private static void distingue(List<App> t) {
        String[][] donos = {{"com.google.", "Google"}, {"com.android.", "Android"}, {"com.coloros.", "OPPO"}, {"com.oppo.", "OPPO"}, {"com.oplus.", "OPPO"}, {"com.heytap.", "OPPO"}, {"com.oneplus.", "OPPO"}, {"com.microsoft.", "Microsoft"}, {"com.samsung.", "Samsung"}};
        java.util.Map<String, Integer> n = new java.util.HashMap<>();
        for (App a : t) n.merge(a.limpo, 1, Integer::sum);
        for (App a : t) if (n.get(a.limpo) > 1) for (String[] d : donos) if (a.info.getComponentName().getPackageName().startsWith(d[0])) {
            if (!a.limpo.contains(limpa(d[1]))) { a.nome += " " + d[1]; a.limpo = limpa(a.nome); }
            break;
        }
    }

    /** O pedaço tem de começar uma palavra; se for curto, tem de ser a palavra toda («tv» não serve em «tvde»). */
    static boolean tem(String onde, String s) {
        for (int i = onde.indexOf(s); i >= 0; i = onde.indexOf(s, i + 1)) {
            int f = i + s.length();
            if ((i == 0 || !Character.isLetter(onde.charAt(i - 1)) || !Character.isLetter(s.charAt(0))) && (s.length() > 4 || f == onde.length() || !Character.isLetter(onde.charAt(f)) || !Character.isLetter(s.charAt(s.length() - 1)))) return true;
        }
        return false;
    }

    static void arruma(App a, String pac, int cat) {
        for (Object[] g : REGRAS) for (int i = 1; i < g.length; i++) {
            String s = (String) g[i];
            if (s.startsWith("=") ? a.limpo.equals(s.substring(1)) : tem(pac, s) || tem(a.limpo, s)) { a.palavra = (Integer) g[0]; a.ordem = i; return; }
        }
        switch (cat) {
            case ApplicationInfo.CATEGORY_AUDIO: a.palavra = 6; break;
            case ApplicationInfo.CATEGORY_VIDEO: a.palavra = 5; break;
            case ApplicationInfo.CATEGORY_IMAGE: a.palavra = 7; break;
            case ApplicationInfo.CATEGORY_SOCIAL: a.palavra = 0; break;
            case ApplicationInfo.CATEGORY_MAPS: a.palavra = 1; break;
            case ApplicationInfo.CATEGORY_PRODUCTIVITY: a.palavra = 3; break;
            default:
        }
    }

    static List<App> de(List<App> t, int palavra) {
        List<App> r = new ArrayList<>();
        for (App a : t) if (palavra == TUDO || a.palavra == palavra) r.add(a);
        int casa = casa(java.util.Calendar.getInstance()); java.util.Map<App, Float> w = new java.util.HashMap<>(); for (App a : r) w.put(a, peso(a, casa));
        if (palavra != TUDO) r.sort((x, y) -> x.ordem < 0 != y.ordem < 0 ? Integer.compare(x.ordem, y.ordem) : !w.get(x).equals(w.get(y)) ? Float.compare(w.get(y), w.get(x)) : Integer.compare(x.ordem, y.ordem));
        return r;
    }
}
