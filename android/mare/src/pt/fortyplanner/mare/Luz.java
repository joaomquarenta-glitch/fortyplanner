package pt.fortyplanner.mare;

import java.util.Calendar;

/** A luz de cada hora, a partir do nascer e do pôr do sol verdadeiros em Lisboa. */
final class Luz {
    // areia, mar, espuma (r, g, b), brilho, tinta das palavras
    static final float[] DIA = {1.00f, .93f, .84f, 1, 1, 1, 1, 1, 1, 1.04f};
    static final float[] POENTE = {1.03f, .80f, .82f, .98f, .70f, 1.02f, 1.04f, .90f, .88f, 1f};
    static final float[] NOITE = {.20f, .24f, .46f, .16f, .36f, .66f, .74f, .86f, 1.08f, .95f};
    static final int TINTA_DIA = 0xFF281A60, TINTA_POENTE = 0xFF421462, TINTA_NOITE = 0xFFECEFFF;

    final float[] v = new float[10];
    int tinta;
    boolean escuro;

    static Luz agora(Calendar c) {
        double[] s = sol(c);
        double t = c.get(Calendar.HOUR_OF_DAY) * 60 + c.get(Calendar.MINUTE), nasce = s[0], poe = s[1];
        if (t < (nasce + poe) / 2) {
            if (t < nasce - 15) return mistura(NOITE, POENTE, passo(nasce - 60, nasce - 15, t));
            return mistura(POENTE, DIA, passo(nasce + 15, nasce + 70, t));
        }
        if (t < poe) return mistura(DIA, POENTE, passo(poe - 70, poe - 20, t));
        return mistura(POENTE, NOITE, passo(poe + 15, poe + 70, t));
    }

    /** A noite de sempre, para os cenários escuros. */
    static Luz noite() { return mistura(NOITE, NOITE, 0); }

    static float passo(double a, double b, double x) {
        double p = Math.max(0, Math.min(1, (x - a) / (b - a)));
        return (float) (p * p * (3 - 2 * p));
    }

    private static Luz mistura(float[] a, float[] b, float p) {
        Luz l = new Luz();
        for (int i = 0; i < 10; i++) l.v[i] = a[i] + (b[i] - a[i]) * p;
        float noite = a == NOITE ? 1 - p : b == NOITE ? p : 0;
        l.escuro = noite >= .38f;
        l.tinta = l.escuro ? TINTA_NOITE : (a == DIA && p < .5f) || (b == DIA && p >= .5f) ? TINTA_DIA : TINTA_POENTE;
        return l;
    }

    /** Minutos do dia em que o sol nasce e se põe, com erro de poucos minutos. */
    static double[] sol(Calendar c) {
        double lat = Math.toRadians(38.72), lon = -9.14, g = 2 * Math.PI / 365 * (c.get(Calendar.DAY_OF_YEAR) - 1);
        double eq = 229.18 * (.000075 + .001868 * Math.cos(g) - .032077 * Math.sin(g) - .014615 * Math.cos(2 * g) - .040849 * Math.sin(2 * g));
        double d = .006918 - .399912 * Math.cos(g) + .070257 * Math.sin(g) - .006758 * Math.cos(2 * g) + .000907 * Math.sin(2 * g);
        double h = Math.toDegrees(Math.acos(Math.cos(Math.toRadians(90.833)) / (Math.cos(lat) * Math.cos(d)) - Math.tan(lat) * Math.tan(d)));
        double fuso = c.getTimeZone().getOffset(c.getTimeInMillis()) / 60000.0;
        return new double[]{720 - 4 * (lon + h) - eq + fuso, 720 - 4 * (lon - h) - eq + fuso};
    }
}
