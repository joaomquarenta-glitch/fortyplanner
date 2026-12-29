package pt.fortyplanner.mare;

import android.content.Context;
import android.content.SharedPreferences;
import android.media.AudioManager;

import java.util.Calendar;

/** A passagem de ano: à meia-noite de 31 de dezembro o fogo de artifício entra sozinho, e às oito da manhã volta o cenário de sempre. */
final class Ano {
    private static final long HORA = 3600_000L, GRANDE = 20 * 60_000L; private static final int ATE = 8;
    static final long CONTAGEM = 10_000;
    private static volatile long adianta; // no ensaio, quanto se adianta o relógio
    private static volatile boolean ensaiado; // já se festejou neste ensaio
    private static volatile boolean sim = true;

    static boolean ligado(Context c) { return sim = p(c).getBoolean("ano", true); }
    static void liga(Context c, boolean s) { p(c).edit().putBoolean("ano", s).apply(); sim = s; }
    private static SharedPreferences p(Context c) { return c.getSharedPreferences("mare", 0); }

    private static long agora() { return System.currentTimeMillis() + adianta; }
    private static Calendar primeiro(int maisAnos) { Calendar a = Calendar.getInstance(); a.setTimeInMillis(agora()); a.set(a.get(Calendar.YEAR) + maisAnos, Calendar.JANUARY, 1, 0, 0, 0); a.set(Calendar.MILLISECOND, 0); return a; }
    /** Milésimos de segundo até à próxima meia-noite de ano novo, e desde a última. */
    static long falta() { return primeiro(1).getTimeInMillis() - agora(); }
    static long passou() { return agora() - primeiro(0).getTimeInMillis(); }
    static int ano() { return primeiro(0).get(Calendar.YEAR); }

    /** É a noite de ano novo, e o dono não escolheu outro cenário entretanto. */
    static boolean agora(Context c) { return ligado(c) && passou() < ATE * HORA && (ensaio() || p(c).getInt("ano:nao", 0) != ano()); }
    static void hojeNao(Context c) { if (!ensaio()) p(c).edit().putInt("ano:nao", ano()).apply(); }
    /** Nos primeiros vinte minutos é sempre o grande final, haja a carga que houver. Começa uns segundos antes, para o filme certo já estar a abrir à meia-noite. */
    static boolean grande() { return sim && (passou() < GRANDE || falta() < 3000); }
    /** Só se festeja uma vez, e só perto da meia-noite. */
    static boolean porFestejar(Context c) { return agora(c) && passou() < GRANDE && (ensaio() ? !ensaiado : p(c).getInt("ano:visto", 0) != ano()); }
    static void festejou(Context c) { if (ensaio()) ensaiado = true; else p(c).edit().putInt("ano:visto", ano()).apply(); }
    /** De 26 a 31 de dezembro fala-se dela, para os filmes chegarem a tempo. */
    static boolean aChegar(Context c) { return ligado(c) && falta() < 6 * 24 * HORA; }
    static boolean epoca() { return falta() < 12 * 24 * HORA || passou() < 24 * HORA; }

    static boolean ensaio() { return adianta != 0; }
    static void ensaia() { ensaiado = false; adianta = 0; adianta = falta() - CONTAGEM - 600; }
    static void acabaEnsaio() { adianta = 0; }

    /** O som só entra sozinho com o telemóvel fora do silêncio, sem chamada e sem outra música. */
    static boolean podeTocar(Context c) { AudioManager a = c.getSystemService(AudioManager.class); return a.getRingerMode() == AudioManager.RINGER_MODE_NORMAL && a.getMode() == AudioManager.MODE_NORMAL && !a.isMusicActive(); }
}
