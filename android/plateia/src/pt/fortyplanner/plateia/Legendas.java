package pt.fortyplanner.plateia;

import android.graphics.Typeface;
import android.text.SpannableStringBuilder;
import android.text.Spanned;
import android.text.style.StyleSpan;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.CharBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.Charset;
import java.nio.charset.StandardCharsets;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.zip.GZIPInputStream;

/** Legendas em ficheiro à parte: lê-as, e procura-as em português de Portugal pelo nome do filme. */
final class Legendas {
    static final class Fala { final long de, ate; final CharSequence diz; Fala(long de, long ate, CharSequence d) { this.de = de; this.ate = ate; diz = d; } }
    static final class Achada { final String url; String nome, mais; final boolean brasil; /* só à mão: do Brasil ou em inglês */ int pontos; Achada(String u, String n, boolean b) { url = u; nome = n; brasil = b; } }

    // ---- ler ----
    static String letras(byte[] b) throws IOException {
        if (b.length > 2 && b[0] == 0x1f && b[1] == (byte) 0x8b) { ByteArrayOutputStream o = new ByteArrayOutputStream(); try (InputStream i = new GZIPInputStream(new ByteArrayInputStream(b))) { byte[] m = new byte[8192]; for (int k; (k = i.read(m)) > 0; ) { o.write(m, 0, k); if (o.size() > 8 << 20) throw new IOException("grande demais"); } } b = o.toByteArray(); }
        if (b.length > 1 && b[0] == (byte) 0xff && b[1] == (byte) 0xfe) return new String(b, 2, b.length - 2, StandardCharsets.UTF_16LE);
        if (b.length > 1 && b[0] == (byte) 0xfe && b[1] == (byte) 0xff) return new String(b, 2, b.length - 2, StandardCharsets.UTF_16BE);
        try { CharBuffer c = StandardCharsets.UTF_8.newDecoder().decode(ByteBuffer.wrap(b)); String s = c.toString(); return s.startsWith("\ufeff") ? s.substring(1) : s; }
        catch (CharacterCodingException x) { return new String(b, Charset.forName("windows-1252")); } // muitas legendas portuguesas antigas vêm assim
    }
    private static final Pattern TEMPO = Pattern.compile("(?:(\\d+):)?(\\d{1,2}):(\\d{1,2})[,.](\\d{1,3})\\s*-->\\s*(?:(\\d+):)?(\\d{1,2}):(\\d{1,2})[,.](\\d{1,3})");
    private static final Pattern ANUNCIO = Pattern.compile("(?i)opensubtitles|www\\.|https?://|advertise your product|osdb\\.link"); // publicidade metida nas legendas
    static List<Fala> parte(String s) {
        List<Fala> l = new ArrayList<>(); String[] t = s.replace("\r\n", "\n").replace('\r', '\n').split("\n", -1);
        for (int i = 0; i < t.length; i++) {
            Matcher m = TEMPO.matcher(t[i]); if (!m.find()) continue; StringBuilder b = new StringBuilder(); int j = i + 1;
            for (; j < t.length && !t[j].trim().isEmpty(); j++) { if (TEMPO.matcher(t[j]).find()) { j--; break; } if (b.length() > 0) b.append('\n'); b.append(t[j].trim()); }
            long de = ms(m, 1), ate = ms(m, 5); String diz = b.toString(); if (ate > de && !diz.isEmpty() && !ANUNCIO.matcher(diz).find()) l.add(new Fala(de, ate, enfeita(diz))); i = j;
        }
        l.sort((a, b) -> Long.compare(a.de, b.de)); return l;
    }
    private static long ms(Matcher m, int g) { String f = m.group(g + 3); int k = Integer.parseInt(f) * (f.length() == 1 ? 100 : f.length() == 2 ? 10 : 1); return ((m.group(g) == null ? 0 : Long.parseLong(m.group(g))) * 3600 + Long.parseLong(m.group(g + 1)) * 60 + Long.parseLong(m.group(g + 2))) * 1000 + k; }
    private static CharSequence enfeita(String s) {
        s = s.replaceAll("\\{\\\\[^}]*\\}", "").replace("&amp;", "&").replace("&lt;", "‹").replace("&gt;", "›").replace("&nbsp;", " "); SpannableStringBuilder b = new SpannableStringBuilder(); int it = -1, ng = -1; Matcher m = Pattern.compile("</?([a-zA-Z]+)[^>]*>").matcher(s); int p = 0;
        while (m.find()) {
            b.append(s, p, m.start()); p = m.end(); boolean fecha = m.group().startsWith("</"); String q = m.group(1).toLowerCase(java.util.Locale.ROOT);
            if (q.equals("i")) { if (!fecha) it = b.length(); else if (it >= 0) { b.setSpan(new StyleSpan(Typeface.ITALIC), it, b.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE); it = -1; } }
            if (q.equals("b")) { if (!fecha) ng = b.length(); else if (ng >= 0) { b.setSpan(new StyleSpan(Typeface.BOLD), ng, b.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE); ng = -1; } }
        }
        return b.append(s, p, s.length());
    }
    /** As falas deste instante. */
    static List<Fala> agora(List<Fala> l, long t) {
        List<Fala> r = new ArrayList<>(2); int a = 0, b = l.size(); while (a < b) { int m = (a + b) >>> 1; if (l.get(m).de <= t) a = m + 1; else b = m; }
        for (int i = Math.max(0, a - 6); i < a; i++) if (l.get(i).ate > t) r.add(l.get(i)); return r;
    }

    // ---- que filme é este ----
    static final class Nome { String titulo; int ano, serie = -1, episodio = -1; boolean eSerie() { return episodio >= 0; } }
    private static final Pattern EP = Pattern.compile("(?i)[ (\\[]s(\\d{1,2}) ?e(\\d{1,3})(?!\\d)|[ (\\[](\\d{1,2})x(\\d{1,3})(?!\\d)"), ANO = Pattern.compile("[ (\\[]((?:19|20)\\d\\d)(?=[ )\\]]|$)"),
        LIXO = Pattern.compile("(?i)[ (\\[](2160p|1080[pi]|720p|480p|4k|uhd|bluray|blu ray|bdrip|brrip|web ?dl|webrip|web|hdtv|dvdrip|hdr|x26[45]|h ?26[45]|hevc|remux|extended|remastered|proper|repack|unrated|imax)(?=[ )\\]]|$).*");
    static Nome nome(String s) {
        s = s.replaceAll("(?i)\\.(mkv|mp4|avi|m4v|ts|webm|mov|m3u8)$", "").replaceAll("^\\[[^\\]]*\\]\\s*", ""); if (!s.contains(" ") || s.matches(".*\\w\\.\\w+\\.\\w.*")) s = s.replace('.', ' '); s = " " + s.replace('_', ' ').replaceAll("\\s+", " ").trim();
        s = s.replaceFirst("(?i)^ (www|the) ?\\S+ (com|org|to|net) - ", " "); Nome n = new Nome(); int fim = s.length(); Matcher m = EP.matcher(s);
        if (m.find()) { n.serie = Integer.parseInt(m.group(1) != null ? m.group(1) : m.group(3)); n.episodio = Integer.parseInt(m.group(2) != null ? m.group(2) : m.group(4)); fim = m.start(); }
        m = LIXO.matcher(s); if (m.find()) fim = Math.min(fim, m.start());
        m = ANO.matcher(s); int q = -1; while (m.find()) if (m.start() > 0 && m.start() <= fim + 7) { n.ano = Integer.parseInt(m.group(1)); q = m.start(); } // o último ano: há filmes com um ano no nome
        if (q > 0) fim = Math.min(fim, q);
        n.titulo = s.substring(0, fim).replaceAll("[\\s\\-–:(\\[]+$", "").trim(); return n;
    }
    private static final Pattern TEMPORADA = Pattern.compile("(?i)[ (\\[,:](?:s|season|temporada) ?(\\d{1,2})(?=[ )\\],]|$)(?! ?- ?s?\\d)"), SO_EPISODIO = Pattern.compile("(?i)(?:^|[^a-z0-9])(?:e|ep|episode|episodio|episódio)[ ._]?(\\d{1,3})(?!\\d)"), NUMERO = Pattern.compile("^(\\d{1,2})(?= ?- | |$)");
    private static String limpo(String s) { return " " + s.replaceAll("(?i)\\.(mkv|mp4|avi|m4v|ts|webm|mov|m3u8)$", "").replaceAll("^\\[[^\\]]*\\]\\s*", "").replaceAll("[._]", " ").replaceAll("\\s+", " ").trim(); }
    /** O número da temporada em «Patience S01» ou «Patience.S01.1080p.WEB», ou -1. Um pacote com várias temporadas não diz qual é. */
    static int temporada(String s) { if (s == null) return -1; Matcher m = TEMPORADA.matcher(limpo(s)); return m.find() ? Integer.parseInt(m.group(1)) : -1; }
    /** Só o nome da série, sem ano, temporada nem o resto. */
    static String serie(String s) { String l = limpo(s); Matcher m = TEMPORADA.matcher(l); return nome(m.find() ? l.substring(0, m.start()) : s).titulo; }
    static boolean soTemporada(String t) { return t != null && !nome(t).eSerie() && temporada(t) >= 0; }
    /** O episódio que o nome de um ficheiro diz: «S01E03», «E03», «03 - Título» ou «103». O segundo número é a temporada, ou -1 se não a diz. */
    static int[] episodio(String f, int temporada) {
        if (f == null) return null; Nome n = nome(f); if (n.eSerie()) return new int[]{n.episodio, n.serie}; if (temporada < 0) return null; String l = limpo(f).trim(); Matcher m = SO_EPISODIO.matcher(l); if (m.find()) return new int[]{Integer.parseInt(m.group(1)), -1};
        m = NUMERO.matcher(l); if (m.find()) return new int[]{Integer.parseInt(m.group(1)), -1}; m = Pattern.compile("(?:^| )" + temporada + "(\\d\\d)(?= |$)").matcher(l); return m.find() ? new int[]{Integer.parseInt(m.group(1)), -1} : null;
    }
    static String junta(String t, String ficheiro) { return junta(t, ficheiro, null); }
    /** O Stremio às vezes diz só «Patience S01», ou só o nome do pacote com a temporada inteira. O episódio vem então do nome do ficheiro. Devolve o nome completo, ou o que havia. */
    static String junta(String t, String ficheiro, String pacote) {
        int s = temporada(t); if (t != null) { Nome n = nome(t); if (n.eSerie() || n.ano > 0 && s < 0) return t; } if (s < 0) s = temporada(pacote);
        int[] e = episodio(ficheiro, s); if (e == null) return t != null ? t : ficheiro == null || pacote != null && nome(ficheiro).ano == 0 ? (pacote != null ? pacote : ficheiro) : ficheiro;
        String so = t != null ? serie(t) : e[1] >= 0 ? nome(ficheiro).titulo : ""; if (so.isEmpty() && pacote != null) so = serie(pacote); if (so.isEmpty()) return t != null ? t : ficheiro;
        return String.format(java.util.Locale.ROOT, "%s S%02dE%02d", so, temporada(t) >= 0 || e[1] < 0 ? s : e[1], e[0]);
    }
    static String raso(String s) { return Normalizer.normalize(s, Normalizer.Form.NFD).replaceAll("\\p{M}", "").toLowerCase(java.util.Locale.ROOT).replace("&", "and").replaceAll("[^a-z0-9]+", ""); }
    /** O código do filme no IMDb. Sem certeza no nome, devolve null: legendas do filme errado são piores do que nenhumas. */
    static String imdb(Nome n) throws IOException, JSONException {
        if (n.titulo.isEmpty()) return null;
        JSONArray a = new JSONObject(pede("https://v3-cinemeta.strem.io/catalog/" + (n.eSerie() ? "series" : "movie") + "/top/search=" + URLEncoder.encode(n.titulo, "UTF-8").replace("+", "%20") + ".json")).optJSONArray("metas"); return escolhe(a, n);
    }
    static String escolhe(JSONArray a, Nome n) {
        String so = null; if (a == null) return null; String quer = raso(n.titulo);
        for (int i = 0; i < a.length(); i++) {
            JSONObject o = a.optJSONObject(i); if (o == null || !raso(o.optString("name")).equals(quer)) continue; String id = o.optString("imdb_id", o.optString("id")); if (!id.startsWith("tt")) continue;
            Matcher m = Pattern.compile("(\\d{4})").matcher(o.optString("releaseInfo")); int ano = m.find() ? Integer.parseInt(m.group(1)) : 0;
            if (n.ano == 0 || n.eSerie()) { if (so == null) so = id; if (n.ano != 0 && ano == n.ano) return id; } else if (ano != 0 && Math.abs(ano - n.ano) <= 1) { if (ano == n.ano) return id; so = id; }
        }
        return so;
    }
    /** As portuguesas primeiro; as do Brasil vêm no fim e só entram se forem escolhidas à mão. */
    static List<Achada> procura(String id, Nome n, long bytes, String marca, String ficheiro, float fps) throws IOException, JSONException {
        String s = "https://opensubtitles-v3.strem.io/subtitles/" + (n.eSerie() ? "series/" + id + "%3A" + n.serie + "%3A" + n.episodio : "movie/" + id) + (marca == null ? "" : "/videoHash=" + marca + "&videoSize=" + bytes) + ".json"; return lista(new JSONObject(pede(s)).optJSONArray("subtitles"), ficheiro, fps);
    }
    static List<Achada> lista(JSONArray a, String ficheiro, float fps) {
        List<Achada> pt = new ArrayList<>(), br = new ArrayList<>(), en = new ArrayList<>();
        for (int i = 0; a != null && i < a.length(); i++) {
            JSONObject o = a.optJSONObject(i); if (o == null) continue; String l = o.optString("lang").toLowerCase(java.util.Locale.ROOT), u = o.optString("url"); if (!u.startsWith("http")) continue;
            boolean p = l.equals("por") || l.equals("pt") || l.equals("pt-pt"), b = l.equals("pob") || l.equals("pt-br"), g = l.equals("eng") || l.equals("en"); if (!p && !b && !g) continue;
            String f = o.optString("subtitleFileName"), v = o.optString("movieReleaseName", f); Achada x = new Achada(u, "", !p); x.mais = v.isEmpty() ? null : v; x.pontos = pontos(v + " " + f, ficheiro, o.optInt("fpsMilli") / 1000f, fps, o.optString("m")); (p ? pt : b ? br : en).add(x);
        }
        java.util.Comparator<Achada> c = (x, y) -> y.pontos - x.pontos; pt.sort(c); br.sort(c); en.sort(c); for (int i = 0; i < en.size(); i++) en.get(i).nome = "Inglês " + (i + 1); for (int i = 0; i < pt.size(); i++) pt.get(i).nome = "Português " + (i + 1); for (int i = 0; i < br.size(); i++) br.get(i).nome = "Português do Brasil " + (i + 1);
        pt.addAll(br); pt.addAll(en.subList(0, Math.min(3, en.size()))); return pt;
    }
    private static final Pattern CORTADA = Pattern.compile("(?i)\\b(cd ?[12]|[12] ?of ?2|parte ?[12])\\b");
    private static final String[][] ORIGEM = {{"bluray", "bdrip", "brrip", "hddvd", "uhd", "remux"}, {"webdl", "webrip", "web", "amzn", "nflx"}, {"hdtv", "pdtv"}, {"dvdrip", "dvd"}, {"extended", "directorscut", "unrated"}};
    /** A legenda certa é a feita para a mesma cópia do filme: mesma cadência, mesma origem, mesmo grupo. */
    static int pontos(String legenda, String ficheiro, float f, float fps, String como) {
        int n = como.equals("h") ? 200 : 0; if (CORTADA.matcher(legenda).find()) n -= 120;
        float v = fps > 0 ? fps : 23.976f; if (f > 0) n += Math.abs(f / v - 1) < .004f ? 40 : fps > 0 ? -60 : -30;
        if (ficheiro == null) return n; String l = raso(legenda), k = raso(ficheiro); int a = -1, b = -1;
        for (int i = 0; i < 4; i++) for (String o : ORIGEM[i]) { if (a < 0 && l.contains(o)) a = i; if (b < 0 && k.contains(o)) b = i; } if (a >= 0 && b >= 0) n += a == b ? 25 : -15;
        boolean e = false, g = false; for (String o : ORIGEM[4]) { e |= l.contains(o); g |= k.contains(o); } if (e != g) n -= 40;
        java.util.Set<String> t = new java.util.HashSet<>(java.util.Arrays.asList(legenda.toLowerCase(java.util.Locale.ROOT).split("[^a-z0-9]+"))); for (String q : new java.util.HashSet<>(java.util.Arrays.asList(ficheiro.toLowerCase(java.util.Locale.ROOT).split("[^a-z0-9]+")))) if (q.length() > 1 && t.contains(q)) n += 3;
        return n;
    }
    private static final Pattern DO_BRASIL = Pattern.compile("(?iu)(?<!\\p{L})(?:vocês?|pr[ao]s?|est(?:á|ou|ão|amos|ava|avam)\\s\\p{L}+[aei]ndo|a gente)(?!\\p{L})"), DE_PORTUGAL = Pattern.compile("(?iu)(?<!\\p{L})(?:est(?:á|ou|ão|ás|amos|ava|avam|avas)\\sa\\s\\p{L}+r|(?:tu|estás|és|tens|queres|sabes|podes|contigo|convosco|connosco))(?!\\p{L})");
    /** Há legendas do Brasil arrumadas como portuguesas: conhecem-se pela maneira de falar. */
    static boolean brasileira(List<Fala> l) { int b = 0, p = 0; for (Fala f : l) { Matcher m = DO_BRASIL.matcher(f.diz); while (m.find()) b++; m = DE_PORTUGAL.matcher(f.diz); while (m.find()) p++; } return b > 8 && b > 2 * p; }
    /** Uma legenda que acaba muito antes ou depois do filme é de outra cópia. */
    static boolean cabe(List<Fala> l, long duracao) { if (l.isEmpty()) return false; if (duracao <= 0) return true; long u = l.get(l.size() - 1).de; return u <= duracao && u >= duracao * .7; }
    /** A impressão digital que o OpenSubtitles usa: o tamanho e os primeiros e últimos 64 KB. Devolve {tamanho, marca} ou null. */
    static String[] marca(String url) {
        try {
            HttpURLConnection l = liga(url); l.setRequestProperty("Range", "bytes=0-65535"); if (l.getResponseCode() != 206) { l.disconnect(); return null; } String r = l.getHeaderField("Content-Range"); long t = Long.parseLong(r.substring(r.lastIndexOf('/') + 1)); byte[] a = le(l, 65536);
            l = liga(url); l.setRequestProperty("Range", "bytes=" + (t - 65536) + "-" + (t - 1)); if (l.getResponseCode() != 206) { l.disconnect(); return null; } byte[] b = le(l, 65536); if (a.length != 65536 || b.length != 65536) return null; return new String[]{"" + t, marca(t, a, b)};
        } catch (IOException | RuntimeException x) { return null; }
    }
    static String marca(long t, byte[] a, byte[] b) { long s = t; for (byte[] x : new byte[][]{a, b}) { java.nio.LongBuffer l = ByteBuffer.wrap(x).order(ByteOrder.LITTLE_ENDIAN).asLongBuffer(); while (l.hasRemaining()) s += l.get(); } return String.format("%016x", s); }

    static HttpURLConnection liga(String s) throws IOException { HttpURLConnection l = (HttpURLConnection) new URL(s).openConnection(); l.setConnectTimeout(8000); l.setReadTimeout(20_000); l.setRequestProperty("User-Agent", "Mozilla/5.0 (Android)"); return l; }
    static byte[] le(HttpURLConnection l, int max) throws IOException { try (InputStream i = l.getInputStream()) { ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] m = new byte[8192]; for (int k; (k = i.read(m)) > 0; ) { o.write(m, 0, k); if (o.size() > max) throw new IOException("grande demais"); } return o.toByteArray(); } finally { l.disconnect(); } }
    static byte[] traz(String s) throws IOException { HttpURLConnection l = liga(s); if (l.getResponseCode() != 200) { int n = l.getResponseCode(); l.disconnect(); throw new IOException("resposta " + n); } return le(l, 4 << 20); }
    static String pede(String s) throws IOException { return new String(traz(s), StandardCharsets.UTF_8); }
}
