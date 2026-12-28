package pt.fortyplanner.mare;

import java.util.Calendar;

/** A luz de cada hora, a partir do nascer e do pôr do sol verdadeiros em Lisboa. */
final class Luz {
    // areia, mar, espuma (r, g, b), brilho
    static final float[] DIA = {1.00f, .93f, .84f, 1, 1, 1, 1, 1, 1, 1.04f};
    static final float[] POENTE = {1.03f, .80f, .82f, .98f, .70f, 1.02f, 1.04f, .90f, .88f, 1f};
    static final float[] NOITE = {.31f, .375f, .48f, .16f, .36f, .66f, .74f, .86f, 1.08f, .95f};
    /** As palavras são brancas como a espuma, em todos os cenários e a qualquer hora. */
    static final int TINTA = 0xFFFFFFFF;

    final float[] v = new float[10];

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

    static float passo(double a, double b, double x) {
        double p = Math.max(0, Math.min(1, (x - a) / (b - a)));
        return (float) (p * p * (3 - 2 * p));
    }

    private static Luz mistura(float[] a, float[] b, float p) {
        Luz l = new Luz();
        for (int i = 0; i < 10; i++) l.v[i] = a[i] + (b[i] - a[i]) * p;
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
