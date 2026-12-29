package pt.fortyplanner.plateia;

import android.content.Context;
import android.net.ConnectivityManager;
import android.os.Handler;
import android.os.Looper;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.function.BooleanSupplier;
import java.util.function.Consumer;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Traduz legendas inglesas para português de Portugal dentro do telemóvel, quando não há nenhumas feitas por pessoas.
 * O modelo é o OPUS-MT da Universidade de Helsínquia (CC BY 4.0), que distingue Portugal do Brasil; são 238 MB, descarregados uma só vez.
 */
final class Tradutor {
    private static final String BASE = "https://huggingface.co/gabrielsmash/opus-mt-tc-big-en-pt-ct2-int8/resolve/a5c120fb8f4be9de1305ada4196e99a914aa6b5e/";
    /** Cada ficheiro com o tamanho e a impressão digital: outro ficheiro qualquer não entra. */
    private static final String[][] FICHEIROS = {
        {"config.json", "223", "8f6496adfc930cbfecbe8281112197705c488fab47d34b4829b06d7f478909af"},
        {"shared_vocabulary.json", "1008431", "9dcef92228c074bd608459f25472da586e2d15ca1ff1af0956d17573d35b9d1b"},
        {"source.spm", "802741", "7a7fcf812cf03a5785daa35d4932bbbe69e7e605c0fe56fce5a3f731d6c355aa"},
        {"target.spm", "824855", "b3cf20ccd4e48a89882cfdba157c05fa1cd71a6b69517dfc80e3a34d387ea91f"},
        {"model.bin", "235625373", "5c2b607d9f0c00e935a00a497aa4c523225288697fbca57ddb7f9ee96fe80006"}};
    private static final long TOTAL = 238_261_623L;
    /** O que se passa com o descarregamento: -1 parado, 0 a 100 a descarregar. */
    static volatile int quanto = -1; static String erro = ""; static Runnable ecra; private static final Handler h = new Handler(Looper.getMainLooper()); private static final List<Consumer<Boolean>> espera = new ArrayList<>();

    static native long abre(byte[] pasta, int fios) throws IOException;
    static native Object[] traduz(long motor, byte[][] frases, int feixe) throws IOException;
    static native void fecha(long motor);

    // ---- o descarregamento ----
    private static File pasta(Context c) { return new File(c.getNoBackupFilesDir(), "tradutor"); }
    static boolean pronto(Context c) { return new File(pasta(c), "pronto").exists(); }
    /** Com dados móveis não se gastam 238 MB sem perguntar. */
    static boolean livre(Context c) { ConnectivityManager m = c.getSystemService(ConnectivityManager.class); return m.getActiveNetwork() != null && !m.isActiveNetworkMetered(); }
    private static void muda(int q) { quanto = q; h.post(() -> { if (ecra != null) ecra.run(); }); }
    /** Descarrega, se ainda não o fez, e avisa no fim. Continua de onde ia se a ligação cair. Chama-se do fio principal. */
    static void prepara(Context c, Consumer<Boolean> fim) {
        if (pronto(c)) { if (fim != null) fim.accept(true); return; }
        if (fim != null) espera.add(fim); if (quanto >= 0) return; erro = ""; muda(0); Context a = c.getApplicationContext();
        new Thread(() -> {
            boolean ok = false; String e = "";
            try {
                File p = pasta(a); if (!p.isDirectory() && !p.mkdirs()) throw new IOException("pasta"); long ja = 0; if (p.getUsableSpace() < 2 * TOTAL) { e = "Não há espaço livre para o tradutor."; throw new IOException("espaço"); }
                for (String[] f : FICHEIROS) { long n = Long.parseLong(f[1]); File d = new File(p, f[0]); if (!d.exists() || d.length() != n) traz(BASE + f[0], new File(p, f[0] + ".parte"), d, n, f[2], ja); ja += n; }
                try (OutputStream o = new FileOutputStream(new File(p, "pronto"))) { o.write('1'); } ok = true;
            } catch (Exception x) { if (e.isEmpty()) e = "Não consegui descarregar o tradutor. Tenta outra vez com Wi-Fi."; }
            boolean r = ok; String s = e; h.post(() -> { erro = s; muda(-1); List<Consumer<Boolean>> l = new ArrayList<>(espera); espera.clear(); for (Consumer<Boolean> x : l) x.accept(r); });
        }, "tradutor").start();
    }
    private static void traz(String u, File parte, File fim, long n, String marca, long antes) throws Exception {
        for (int vez = 0; ; vez++) try {
            long ja = parte.length(); if (ja > n) { parte.delete(); ja = 0; }
            if (ja < n) {
                HttpURLConnection l = Legendas.liga(u); if (ja > 0) l.setRequestProperty("Range", "bytes=" + ja + "-"); int r = l.getResponseCode(); if (r != 200 && r != 206) { l.disconnect(); throw new IOException("resposta " + r); } if (r == 200) ja = 0;
                try (InputStream i = l.getInputStream(); OutputStream o = new FileOutputStream(parte, ja > 0)) { byte[] m = new byte[1 << 16]; for (int k; (k = i.read(m)) > 0; ) { o.write(m, 0, k); ja += k; if (ja > n) throw new IOException("grande demais"); int q = (int) ((antes + ja) * 100 / TOTAL); if (q != quanto) muda(Math.min(99, q)); } } finally { l.disconnect(); }
                if (ja != n) throw new IOException("incompleto");
            }
            if (!Versao.marca(parte).equals(marca)) { parte.delete(); throw new IOException("impressão digital diferente"); } if (!parte.renameTo(fim)) throw new IOException("mudar o nome"); return;
        } catch (IOException x) { if (vez >= 5) throw x; Thread.sleep(2000L * (vez + 1)); }
    }

    // ---- partir em frases ----
    /** Uma frase e as falas por onde passa. */
    static final class Frase { String en; final List<Integer> onde = new ArrayList<>(); final List<Integer> pesos = new ArrayList<>(); boolean nova; /* começa com travessão: fala outra pessoa */ }
    private static final Pattern BARULHO = Pattern.compile("\\[[^\\]]*\\]|\\([^)]*\\)|\\{[^}]*\\}"), QUEM = Pattern.compile("^(- ?)?[A-Z][A-Z .'0-9#]{1,24}: ?"), FIM = Pattern.compile("[.?!…][\"”']?$"), CORTE = Pattern.compile("(?<=[.?!…])[\"”]?\\s+(?=[-–A-Z\"“'0-9])");
    /** As descrições para surdos («PORTA RANGE», «[música]») e o nome de quem fala não se traduzem. */
    static String limpa(String s) {
        StringBuilder b = new StringBuilder();
        for (String l : s.split("\n")) { l = QUEM.matcher(BARULHO.matcher(l).replaceAll("").trim()).replaceFirst("$1").trim(); if (l.replaceAll("[-–—♪#*\\s]", "").isEmpty()) continue; if (l.equals(l.toUpperCase(Locale.ROOT)) && l.matches(".*[A-Z]{3}.*") && !l.matches(".*[.!?]$")) continue; if (b.length() > 0) b.append(l.startsWith("-") || l.startsWith("–") ? "\n" : " "); b.append(l); }
        return b.toString();
    }
    static List<Frase> frases(List<String> falas) {
        List<Frase> r = new ArrayList<>(); Frase aberta = null;
        for (int i = 0; i < falas.size(); i++) for (String linha : limpa(falas.get(i)).split("\n")) {
            if (linha.isEmpty()) continue; boolean outra = linha.startsWith("-") || linha.startsWith("–"); linha = linha.replaceFirst("^[-–]\\s*", "").replaceFirst("^\\.\\.+\\s?(?=\\w)", "").replaceAll("(?<=[.?!]) \\.\\.+ ?(?=\\w)", " ").replaceAll("\\b(Mr|Mrs|Ms|Dr|St)\\. ", "$1 ").trim();
            for (String k : CORTE.split(linha)) {
                k = k.replaceFirst("^[-–]\\s*", "").trim(); if (k.isEmpty()) continue;
                if (aberta != null && !outra && aberta.en.length() < 260 && i - aberta.onde.get(aberta.onde.size() - 1) <= 1 && (Character.isLowerCase(k.charAt(0)) || k.startsWith("I ") || k.startsWith("I'") || aberta.en.endsWith(","))) { aberta.en += " " + k; int u = aberta.onde.size() - 1; if (aberta.onde.get(u) == i) aberta.pesos.set(u, aberta.pesos.get(u) + k.length()); else { aberta.onde.add(i); aberta.pesos.add(k.length()); } }
                else { aberta = new Frase(); aberta.en = k; aberta.onde.add(i); aberta.pesos.add(k.length()); aberta.nova = outra; r.add(aberta); }
                outra = false; if (FIM.matcher(k).find()) aberta = null;
            }
        }
        return r;
    }
    /** Reparte a frase traduzida pelas falas da original, em proporção, de preferência a seguir a uma vírgula. */
    static String[] reparte(String pt, List<Integer> pesos) {
        int n = pesos.size(); String[] r = new String[n]; int total = 0, de = 0, soma = 0; for (int p : pesos) total += p;
        for (int i = 0; i < n - 1; i++) {
            soma += pesos.get(i); int alvo = Math.round((float) pt.length() * soma / total), melhor = -1; float custo = 1e9f;
            for (int j = de + 1; j < pt.length(); j++) if (pt.charAt(j) == ' ') { char a = pt.charAt(j - 1); float c = Math.abs(j - alvo) - (a == ',' || a == ';' || a == ':' ? 9 : 0); if (c < custo) { custo = c; melhor = j; } }
            if (melhor < 0) { r[i] = pt.substring(de).trim(); de = pt.length(); } else { r[i] = pt.substring(de, melhor).trim(); de = melhor; }
        }
        r[n - 1] = pt.substring(de).trim(); return r;
    }

    // ---- escolher e arranjar ----
    private static final Pattern VOCE = Pattern.compile("(?iu)(?<!\\p{L})vocês?(?!\\p{L})"), BRASIL = Pattern.compile("(?iu)(?<!\\p{L})(?:est(?:á|ou|ão|ava|avam|amos|ás) \\p{L}+[aeio]ndo|celular|ônibus|trem|fato|equipe|banheiro|bebê|registro|a gente|pra|pro|cadê|garoto|xícara|café da manhã|necrotério|cachorro|gerente|arquivo|em um|em uma|seus?|suas?)(?!\\p{L})"),
        ANTES = Pattern.compile("(?u)(?:^|[.!?,] )(?:[Mm]e|[Tt]e|[Ss]e|[Ll]he) \\p{Ll}+|(?<!\\p{L})(?:[Ee]u|[Ee]l[ea]s?|[Nn]ós|\\p{Lu}\\p{Ll}+) (?:me|te|se|lhe|nos) \\p{Ll}+"), GERUNDIO = Pattern.compile("(?iu)(?<!\\p{L})(est(?:á|ou|ão|ava|avam|ávamos|amos|ás|avas|ive|eve)) (\\p{L}*)(ando|endo|indo|ondo)(?!\\p{L})");
    static float castigo(String t) { float n = 0; for (Matcher m = VOCE.matcher(t); m.find(); ) n += .25f; for (Pattern p : new Pattern[]{BRASIL, ANTES}) for (Matcher m = p.matcher(t); m.find(); ) n += .12f; return n; }
    /** De várias hipóteses («nota<tab>texto» por linha), a que soa mais a Portugal sem perder o sentido. */
    static String melhor(String l) { String r = ""; float m = -1e9f; for (String x : l.split("\n")) { int t = x.indexOf('\t'); if (t < 0) continue; float n = Float.parseFloat(x.substring(0, t)) - castigo(x.substring(t + 1)); if (n > m) { m = n; r = x.substring(t + 1); } } return r; }
    static String arranja(String en, String pt, String nome, String traduzido) {
        StringBuffer b = new StringBuffer(); Matcher m = GERUNDIO.matcher(pt); while (m.find()) { String f = m.group(3).toLowerCase(Locale.ROOT); m.appendReplacement(b, Matcher.quoteReplacement(m.group(1) + " a " + m.group(2) + (f.equals("ando") ? "ar" : f.equals("endo") ? "er" : f.equals("indo") ? "ir" : "ôr"))); } m.appendTail(b); pt = b.toString();
        if (nome != null && traduzido != null && Pattern.compile("(?<!\\p{L})" + Pattern.quote(nome) + "(?!\\p{L})").matcher(en).find()) pt = Pattern.compile("(?iu)(?<!\\p{L})" + Pattern.quote(traduzido) + "(?!\\p{L})").matcher(pt).replaceAll(Matcher.quoteReplacement(nome));
        pt = pt.replaceAll("\\s*⁇\\s*", " ").replaceFirst("^[-–]\\s*", "").trim(); if (!pt.isEmpty() && Character.isUpperCase(en.charAt(0))) pt = pt.substring(0, 1).toUpperCase(Ui.PT) + pt.substring(1); return pt;
    }
    /** Os sinais que o modelo não conhece vão por extenso. */
    static String dizivel(String s) { return s.replaceAll("£\\s?([\\d.,]*\\d)", "$1 pounds").replaceAll("€\\s?([\\d.,]*\\d)", "$1 euros").replace('’', '\'').replace('‘', '\'').replace('“', '"').replace('”', '"').replace("♪", "").replace("#", "").trim(); }

    // ---- traduzir ----
    private static File guardada(Context c, String url) { return new File(new File(c.getCacheDir(), "traduzidas"), Integer.toHexString(url.hashCode()) + "." + url.length() + ".v1.srt"); }
    /**
     * Traduz a partir de onde o filme vai e entrega aos poucos: «meio» recebe a lista sempre que há mais falas prontas. Devolve true se chegou ao fim.
     * «nome» é o título, quando é uma só palavra: «Patience» não pode virar «Paciência».
     */
    static synchronized boolean traduz(Context c, String url, List<Legendas.Fala> en, String nome, java.util.function.LongSupplier onde, BooleanSupplier parar, Consumer<List<Legendas.Fala>> meio) throws IOException {
        File g = guardada(c, url); if (g.exists()) { List<Legendas.Fala> l = Legendas.parte(new String(java.nio.file.Files.readAllBytes(g.toPath()), StandardCharsets.UTF_8)); if (!l.isEmpty()) { meio.accept(l); return true; } }
        System.loadLibrary("tradutor"); android.os.Process.setThreadPriority(4); long m = abre(pasta(c).getPath().getBytes(StandardCharsets.UTF_8), 4);
        try {
            List<String> t = new ArrayList<>(); for (Legendas.Fala f : en) t.add(f.diz.toString()); List<Frase> fr = frases(t); String[] pt = new String[fr.size()]; int feitas = 0; String traduzido = null;
            if (nome != null) { traduzido = melhor(texto(traduz(m, new byte[][]{(nome + ".").getBytes(StandardCharsets.UTF_8)}, 1)[0])).replaceAll("[^\\p{L}]", ""); if (traduzido.isEmpty() || traduzido.equalsIgnoreCase(nome)) traduzido = null; }
            while (feitas < pt.length) {
                if (parar.getAsBoolean()) return false; long agora = onde.getAsLong(); int i = 0; while (i < pt.length && (pt[i] != null || en.get(fr.get(i).onde.get(fr.get(i).onde.size() - 1)).ate < agora)) i++; if (i == pt.length) { i = 0; while (pt[i] != null) i++; }
                List<Integer> q = new ArrayList<>(); int letras = 0; for (int k = i; k < pt.length && q.size() < (feitas == 0 ? 4 : 12) && letras < 500; k++) if (pt[k] == null) { q.add(k); letras += fr.get(k).en.length(); }
                byte[][] e = new byte[q.size()][]; for (int k = 0; k < e.length; k++) e[k] = dizivel(fr.get(q.get(k)).en).getBytes(StandardCharsets.UTF_8); Object[] r = traduz(m, e, 6);
                for (int k = 0; k < e.length; k++) { Frase f = fr.get(q.get(k)); pt[q.get(k)] = arranja(f.en, melhor(texto(r[k])), nome, traduzido); feitas++; } if (!parar.getAsBoolean()) meio.accept(monta(en, fr, pt));
            }
            guarda(g, monta(en, fr, pt)); return true;
        } finally { fecha(m); }
    }
    private static String texto(Object b) { return new String((byte[]) b, StandardCharsets.UTF_8); }
    static List<Legendas.Fala> monta(List<Legendas.Fala> en, List<Frase> fr, String[] pt) {
        StringBuilder[] b = new StringBuilder[en.size()];
        for (int i = 0; i < pt.length; i++) if (pt[i] != null) { Frase f = fr.get(i); String[] p = reparte(pt[i], f.pesos); for (int k = 0; k < p.length; k++) { if (p[k].isEmpty()) continue; int o = f.onde.get(k); if (b[o] == null) b[o] = new StringBuilder(); else b[o].append(f.nova && k == 0 ? "\n" : " "); if (f.nova && k == 0) b[o].append("- "); b[o].append(p[k]); } }
        List<Legendas.Fala> r = new ArrayList<>(); for (int i = 0; i < b.length; i++) if (b[i] != null) { String s = b[i].toString(); if (s.startsWith("- ") && !s.contains("\n")) s = s.substring(2); r.add(new Legendas.Fala(en.get(i).de, en.get(i).ate, s)); } return r;
    }
    /** Fica guardada, para o mesmo episódio abrir logo traduzido. Guarda as últimas 40. */
    private static void guarda(File g, List<Legendas.Fala> l) {
        File p = g.getParentFile(); if (!p.isDirectory() && !p.mkdirs()) return; StringBuilder b = new StringBuilder(); int n = 1; for (Legendas.Fala f : l) b.append(n++).append('\n').append(hora(f.de)).append(" --> ").append(hora(f.ate)).append('\n').append(f.diz).append("\n\n");
        File t = new File(p, g.getName() + ".parte"); try (OutputStream o = new FileOutputStream(t)) { o.write(b.toString().getBytes(StandardCharsets.UTF_8)); } catch (IOException x) { t.delete(); return; } t.renameTo(g);
        File[] a = p.listFiles(); if (a != null && a.length > 40) { java.util.Arrays.sort(a, (x, y) -> Long.compare(x.lastModified(), y.lastModified())); for (int i = 0; i < a.length - 40; i++) a[i].delete(); }
    }
    private static String hora(long t) { return String.format(Locale.ROOT, "%02d:%02d:%02d,%03d", t / 3600000, t / 60000 % 60, t / 1000 % 60, t % 1000); }
}
