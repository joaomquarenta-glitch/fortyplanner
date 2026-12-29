package pt.fortyplanner.mare;

import android.app.ActivityManager;
import android.app.ApplicationExitInfo;
import android.content.Context;

import java.io.BufferedReader;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.PrintWriter;
import java.io.StringWriter;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.text.SimpleDateFormat;
import java.util.Date;

/** O que fez o Maré parar nos últimos dias, tal como o próprio Android o guardou. Fica no telemóvel: só sai se o enviares. */
final class Falhas {
    private static final long DIAS = 4 * 86400_000L;
    private static boolean atento;

    /** Guarda o sítio exato de um erro antes de a aplicação fechar. */
    static synchronized void atento(Context x) {
        if (atento) return; atento = true; File f = new File(x.getFilesDir(), "erro.txt"); Thread.UncaughtExceptionHandler antes = Thread.getDefaultUncaughtExceptionHandler();
        Thread.setDefaultUncaughtExceptionHandler((t, e) -> {
            try { StringWriter w = new StringWriter(); e.printStackTrace(new PrintWriter(w)); String s = w.toString(); Files.write(f.toPath(), (hora(System.currentTimeMillis()) + " " + t.getName() + "\n" + s.substring(0, Math.min(3000, s.length()))).getBytes(StandardCharsets.UTF_8)); } catch (IOException | RuntimeException y) { /* o sistema guarda na mesma o motivo */ }
            if (antes != null) antes.uncaughtException(t, e);
        });
    }
    private static String hora(long t) { return new SimpleDateFormat("dd/MM HH:mm:ss", Palavras.PT).format(new Date(t)); }
    private static boolean conta(ApplicationExitInfo i) {
        int r = i.getReason(); return System.currentTimeMillis() - i.getTimestamp() < DIAS && (r == ApplicationExitInfo.REASON_ANR || r == ApplicationExitInfo.REASON_CRASH || r == ApplicationExitInfo.REASON_CRASH_NATIVE || r == ApplicationExitInfo.REASON_LOW_MEMORY && i.getImportance() <= ActivityManager.RunningAppProcessInfo.IMPORTANCE_VISIBLE || r == ApplicationExitInfo.REASON_EXCESSIVE_RESOURCE_USAGE || r == ApplicationExitInfo.REASON_INITIALIZATION_FAILURE);
    }
    /** O relato, ou null se não falhou nada. */
    static String relato(Context x) {
        StringBuilder o = new StringBuilder(); int n = 0;
        try {
            for (ApplicationExitInfo i : x.getSystemService(ActivityManager.class).getHistoricalProcessExitReasons(null, 0, 16)) {
                if (!conta(i) || ++n > 5) continue; int r = i.getReason();
                o.append(hora(i.getTimestamp())).append(r == ApplicationExitInfo.REASON_ANR ? "  deixou de responder" : r == ApplicationExitInfo.REASON_LOW_MEMORY ? "  faltou memória" : r == ApplicationExitInfo.REASON_CRASH || r == ApplicationExitInfo.REASON_CRASH_NATIVE ? "  fechou com um erro" : "  foi fechado pelo telemóvel").append(" (").append(r).append(", ").append(i.getPss() / 1024).append(" MB)\n");
                if (i.getDescription() != null) o.append(i.getDescription(), 0, Math.min(400, i.getDescription().length())).append('\n');
                if (r == ApplicationExitInfo.REASON_ANR) o.append(presos(i)); o.append('\n');
            }
        } catch (RuntimeException e) { /* sem o registo do sistema, fica o nosso */ }
        File f = new File(x.getFilesDir(), "erro.txt");
        if (f.exists() && System.currentTimeMillis() - f.lastModified() < DIAS) try { o.append(new String(Files.readAllBytes(f.toPath()), StandardCharsets.UTF_8)); } catch (IOException e) { /* sem ele */ }
        return o.length() == 0 ? null : "Maré " + Versao.esta(x).versionName + ", " + android.os.Build.MODEL + "\n\n" + o;
    }
    /** Onde estavam parados o ecrã e o desenho quando deixou de responder. */
    private static String presos(ApplicationExitInfo i) {
        StringBuilder o = new StringBuilder();
        try (InputStream e = i.getTraceInputStream()) {
            if (e == null) return ""; BufferedReader l = new BufferedReader(new InputStreamReader(e, StandardCharsets.UTF_8)); int linhas = 0, partes = 0;
            for (String s; (s = l.readLine()) != null && partes < 6; ) {
                if (s.startsWith("\"")) { boolean quer = s.startsWith("\"main\"") || s.startsWith("\"GLThread"); linhas = quer ? 14 : 0; if (quer) { partes++; o.append(s, 0, Math.min(40, s.length())).append('\n'); } }
                else if (linhas > 0 && (s = s.trim()).matches("(at|native:|- waiting|- locked).*")) { linhas--; o.append(' ').append(s, 0, Math.min(150, s.length())).append('\n'); }
            }
        } catch (IOException e) { /* fica sem esta parte */ }
        return o.toString();
    }
}
