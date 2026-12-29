package pt.fortyplanner.mare;

import android.content.Context;

import java.io.IOException;
import java.io.InputStream;
import java.util.Arrays;
import java.util.Calendar;
import java.util.TimeZone;

/** As estrelas que há mesmo no céu de Lisboa, olhando da Graça para o castelo e a ponte. De noite são as deste momento; de dia, as da noite que vem, às duas da manhã. Os números são os de estrelas.py. */
final class Ceu {
    private static final double LAT = Math.toRadians(38.7164), LON = -9.1316, AZ = Math.toRadians(222), RAIO = 1050, X0 = 656, Y0 = 800;
    private static byte[] todas;

    /** Horas do Sol e das estrelas, em dias desde o meio-dia de 1 de janeiro de 2000. */
    private static double dias(long ms) { return (ms - 946728000000L) / 86400000.0; }
    private static double gira(double d) { return 280.46061837 + 360.98564736629 * d + LON; }
    /** Quantos graus está o Sol acima do horizonte de Lisboa. */
    static double sol(long ms) {
        double d = dias(ms), g = Math.toRadians(357.529 + .98560028 * d), l = Math.toRadians(280.459 + .98564736 * d + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)), e = Math.toRadians(23.439);
        double ra = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l)), dec = Math.asin(Math.sin(e) * Math.sin(l)), h = Math.toRadians(gira(d)) - ra;
        return Math.toDegrees(Math.asin(Math.sin(dec) * Math.sin(LAT) + Math.cos(dec) * Math.cos(h) * Math.cos(LAT)));
    }
    static long hora(long agora) {
        if (sol(agora) < -9) return agora;
        Calendar c = Calendar.getInstance(TimeZone.getTimeZone("Europe/Lisbon")); c.setTimeInMillis(agora); if (c.get(Calendar.HOUR_OF_DAY) >= 2) c.add(Calendar.DATE, 1);
        c.set(Calendar.HOUR_OF_DAY, 2); c.set(Calendar.MINUTE, 0); c.set(Calendar.SECOND, 0); c.set(Calendar.MILLISECOND, 0); return c.getTimeInMillis();
    }
    private static synchronized byte[] le(Context c) {
        if (todas == null) try (InputStream i = c.getResources().openRawResource(R.raw.lisboa_estrelas)) { todas = i.readAllBytes(); } catch (IOException e) { todas = new byte[0]; }
        return todas;
    }
    /** Enche «o» com a imagem do céu: no vermelho a luz, no verde a grandeza da estrela, no azul a cor e o tempo de cintilar. A linha de baixo é a linha 800 da fotografia. */
    static void desenha(Context ctx, long ms, int[] o, int largo, int alto) {
        Arrays.fill(o, 0xFF000000); byte[] b = le(ctx); double g = gira(dias(ms)), sl = Math.sin(LAT), cl = Math.cos(LAT), sa = Math.sin(AZ), ca = Math.cos(AZ); int topo = 800 - alto;
        for (int i = 0, k = 0; k + 5 < b.length; i++, k += 6) {
            double ra = ((b[k] & 255) << 8 | b[k + 1] & 255) / 65535.0 * 360, dec = Math.toRadians((short) ((b[k + 2] & 255) << 8 | b[k + 3] & 255) / 32767.0 * 90), h = Math.toRadians(g - ra);
            double sd = Math.sin(dec), cd = Math.cos(dec), e = -cd * Math.sin(h), n = sd * cl - cd * Math.cos(h) * sl, u = sd * sl + cd * Math.cos(h) * cl, a = e * sa + n * ca; if (u <= 0 || a <= -.2) continue;
            double p = 2 / (1 + a) * RAIO; float x = (float) (X0 + (e * ca - n * sa) * p), y = (float) (Y0 - u * p) - topo; if (x < -6 || y < -6 || x > largo + 6 || y > alto + 6) continue;
            int gr = b[k + 4] & 255, cor = (b[k + 5] & 15) << 4 | i & 15; float m = gr / 255f * 8 - 1.5f, s = .95f + .34f * Math.max(0, 3.2f - m), f = Math.min(1, (float) Math.pow(10, -.115f * (m - 1.2f)));
            for (int yy = Math.max(0, (int) y - 8); yy < Math.min(alto, (int) y + 9); yy++) for (int xx = Math.max(0, (int) x - 8); xx < Math.min(largo, (int) x + 9); xx++) {
                float dx = xx + .5f - x, dy = yy + .5f - y; int w = Math.round(255 * f * (float) Math.exp(-(dx * dx + dy * dy) / (2 * s * s)));
                if (w > (o[yy * largo + xx] & 255)) o[yy * largo + xx] = 0xFF000000 | cor << 16 | gr << 8 | w;
            }
        }
    }
}
