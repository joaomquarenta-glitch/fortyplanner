package pt.fortyplanner.timbre;

/**
 * As contas da afinação, sem nada do Android, para se poderem medir no computador (teste/MedeAfina.java).
 * A correção dos WH-1000XM5 vem das medições de oratory1990, publicadas no AutoEq (licença MIT, © Jaakko Pasanen).
 */
final class Afina {
    static final int ALTIFALANTES = 0, XM5 = 1, OUTROS = 2, N = 72;
    /** {tipo, frequência, dB, Q}; tipo 0 sino, 1 prateleira grave, 2 prateleira aguda, 3 passa-altos. */
    private static final float[][] EQ_XM5 = {{1, 105, -3.2f, .70f}, {0, 2448, 6.9f, 2.46f}, {0, 173, -5.6f, .96f}, {0, 3028, -5.4f, 2.03f}, {0, 1327, 3.3f, .58f}, {2, 10000, 4.9f, .70f}, {0, 6110, -2.3f, 5.81f}, {0, 875, -1.2f, 4.07f}, {0, 1197, 1, 3.28f}, {0, 63, .4f, 2.13f}};
    /** Uma coluna de telemóvel não dá nada abaixo dos 90 Hz: tirar-lhe isso deixa-lhe força para o resto. */
    private static final float[][] EQ_COLUNAS = {{3, 95, 0, .7f}, {0, 230, 3, .8f}, {0, 700, .5f, .9f}, {0, 3600, 1.2f, .8f}, {2, 9000, 1.5f, .7f}};
    /** Três faixas do compressor: {até que frequência, limiar dB, razão, ganho dB}. */
    private static final float[][] LIVRE = {{260, 0, 1, 0}, {2800, 0, 1, 0}, {20000, 0, 1, 0}}, COLUNAS = {{260, -30, 2.6f, 10}, {2800, -30, 2.4f, 10}, {20000, -31, 2, 8}};

    final float[] ate = new float[N], db = new float[N]; final float[][] faixas = new float[3][]; float entrada;

    /** graves e brilho de -1 a 1; voz e noite de 0 a 1. */
    static Afina de(int saida, float graves, float voz, float brilho, float noite) {
        Afina a = new Afina(); float[][] eq = saida == XM5 ? EQ_XM5 : saida == ALTIFALANTES ? EQ_COLUNAS : new float[0][]; float k = saida == XM5 ? .85f : 1, g = saida == ALTIFALANTES ? 230 : 95;
        double soma = 0, peso = 0;
        for (int i = 0; i < N; i++) {
            double baixo = 20 * Math.pow(1000, i / (double) N), alto = 20 * Math.pow(1000, (i + 1) / (double) N), f = Math.sqrt(baixo * alto); a.ate[i] = (float) alto; double x = 0;
            for (float[] e : eq) x += resposta((int) e[0], e[1], e[2] * k, e[3], f);
            x += resposta(saida == ALTIFALANTES ? 0 : 1, g, graves * 6, .75, f) + resposta(0, 2600, voz * 5, .8, f) + resposta(0, 300, voz * -2.5, .9, f) + resposta(2, 7500, brilho * 5, .7, f);
            a.db[i] = (float) Math.max(-24, Math.min(12, x));
            double w = f < 60 ? .15 : f < 120 ? .5 : f > 1500 ? 1.6 : 1; w /= 1 + Math.pow(f / 5000, 2); soma += w * Math.pow(10, a.db[i] / 10); peso += w; // peso do ouvido sobre um som com o equilíbrio normal da música
        }
        // Melhor não é mais alto: a afinação sai com o mesmo volume que o original.
        a.entrada = (float) Math.max(-12, Math.min(3, -10 * Math.log10(soma / peso)));
        float[][] c = saida == ALTIFALANTES ? COLUNAS : LIVRE;
        for (int b = 0; b < 3; b++) a.faixas[b] = new float[]{c[b][0], mistura(c[b][1] == 0 ? -20 : c[b][1], -36, noite), mistura(c[b][2], 3.6f, noite), c[b][3] + 9 * noite * (saida == ALTIFALANTES ? .35f : 1)};
        return a;
    }
    static Afina original() { Afina a = de(OUTROS, 0, 0, 0, 0); a.entrada = 0; return a; }
    private static float mistura(float a, float b, float k) { return a + (b - a) * k; }

    /** Quantos dB um filtro dá ou tira numa frequência. */
    static double resposta(int tipo, double f0, double db, double q, double f) {
        if (tipo != 3 && db == 0) return 0; double fs = 96000, w = 2 * Math.PI * f0 / fs, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q), A = Math.pow(10, db / 40), k = 2 * Math.sqrt(A) * al, b0, b1, b2, a0, a1, a2;
        switch (tipo) {
            case 0: b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * c; a2 = 1 - al / A; break;
            case 1: b0 = A * ((A + 1) - (A - 1) * c + k); b1 = 2 * A * ((A - 1) - (A + 1) * c); b2 = A * ((A + 1) - (A - 1) * c - k); a0 = (A + 1) + (A - 1) * c + k; a1 = -2 * ((A - 1) + (A + 1) * c); a2 = (A + 1) + (A - 1) * c - k; break;
            case 2: b0 = A * ((A + 1) + (A - 1) * c + k); b1 = -2 * A * ((A - 1) + (A + 1) * c); b2 = A * ((A + 1) + (A - 1) * c - k); a0 = (A + 1) - (A - 1) * c + k; a1 = 2 * ((A - 1) - (A + 1) * c); a2 = (A + 1) - (A - 1) * c - k; break;
            default: b0 = (1 + c) / 2; b1 = -(1 + c); b2 = (1 + c) / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al;
        }
        double z = 2 * Math.PI * f / fs, c1 = Math.cos(z), s1 = Math.sin(z), c2 = Math.cos(2 * z), s2 = Math.sin(2 * z);
        double nr = b0 + b1 * c1 + b2 * c2, ni = b1 * s1 + b2 * s2, dr = a0 + a1 * c1 + a2 * c2, di = a1 * s1 + a2 * s2;
        return 10 * Math.log10((nr * nr + ni * ni) / (dr * dr + di * di) + 1e-12);
    }
}
