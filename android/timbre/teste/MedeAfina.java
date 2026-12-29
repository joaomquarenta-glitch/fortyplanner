package pt.fortyplanner.timbre;
/** Mostra a curva de cada saída: javac -d /tmp/x src/pt/fortyplanner/timbre/Afina.java teste/MedeAfina.java && java -cp /tmp/x pt.fortyplanner.timbre.MedeAfina */
public final class MedeAfina {
    public static void main(String[] x) {
        String[] n = {"altifalantes", "xm5", "outros"}; boolean mau = false;
        for (int s = 0; s < 3; s++) for (float[] j : new float[][]{{0, 0, 0, 0}, {1, 1, 1, 0}, {-1, 0, -1, 1}}) {
            Afina a = Afina.de(s, j[0], j[1], j[2], j[3]); StringBuilder r = new StringBuilder(); float mx = -99, mn = 99; for (int i = 0; i < Afina.N; i++) { mx = Math.max(mx, a.db[i]); mn = Math.min(mn, a.db[i]); if (i % 6 == 2) r.append(String.format("%.0f:%.1f ", a.ate[i], a.db[i])); if (Float.isNaN(a.db[i])) mau = true; if (i > 0 && a.ate[i] <= a.ate[i - 1]) mau = true; }
            System.out.printf("%s %s entrada %.1f, de %.1f a %.1f | %s%n", n[s], java.util.Arrays.toString(j), a.entrada, mn, mx, r); if (a.entrada > 3 || mx > 12) mau = true; }
        Afina o = Afina.original(); for (float v : o.db) if (v != 0) mau = true; if (o.entrada != 0) mau = true; for (float[] f : o.faixas) if (f[2] != 1 || f[3] != 0) mau = true; System.out.println(mau ? "ERRO" : "certo"); if (mau) System.exit(1);
    }
}
