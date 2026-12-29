package pt.fortyplanner.plateia;

import java.util.Random;

/**
 * A mesa de som: recebe o som do filme (1 a 8 canais, 16 bits) e devolve dois canais afinados para onde se está a ouvir.
 * Não depende do Android, para se poder medir no computador (teste/MedeSom.java).
 * Caminho: canais para esquerda e direita → vozes → sala → equalizador → graves → compressor → modo noite → limitador → 16 bits.
 */
final class Mesa {
    /** Tudo o que distingue uma afinação. */
    static final class Afina {
        float[][] eq = {};            // {tipo, frequência, dB, Q}; tipo 0 sino, 1 prateleira grave, 2 prateleira aguda, 3 passa-altos
        float ganho = 0;              // dB antes do limitador
        float graves = 0;             // harmónicos dos graves que a coluna não dá, 0 a 1
        float vozes = 0, noite = 0, sala = 0; // 0 a 1
        boolean ouvidos = false;      // auscultadores: cada canal tem o seu lugar à volta da cabeça
        float[][] faixas = null;      // três faixas do compressor: {limiar dB, razão, ganho dB}
        boolean original = false;     // só juntar os canais, sem afinar nada
    }

    // ---------- peças ----------
    static final class Filtro {
        double b0 = 1, b1, b2, a1, a2, x1, x2, y1, y2;
        double passa(double x) { double y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = Math.abs(y) < 1e-18 ? 0 : y; return y; }
        private void poe(double b0, double b1, double b2, double a0, double a1, double a2) { this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0; this.a1 = a1 / a0; this.a2 = a2 / a0; }
        static Filtro de(int tipo, double f, double db, double q, double fs) {
            Filtro r = new Filtro(); double w = 2 * Math.PI * Math.min(f, fs * .45) / fs, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q), A = Math.pow(10, db / 40), k = 2 * Math.sqrt(A) * al;
            switch (tipo) {
                case 0: r.poe(1 + al * A, -2 * c, 1 - al * A, 1 + al / A, -2 * c, 1 - al / A); break;
                case 1: r.poe(A * ((A + 1) - (A - 1) * c + k), 2 * A * ((A - 1) - (A + 1) * c), A * ((A + 1) - (A - 1) * c - k), (A + 1) + (A - 1) * c + k, -2 * ((A - 1) + (A + 1) * c), (A + 1) + (A - 1) * c - k); break;
                case 2: r.poe(A * ((A + 1) + (A - 1) * c + k), -2 * A * ((A - 1) + (A + 1) * c), A * ((A + 1) + (A - 1) * c - k), (A + 1) - (A - 1) * c + k, 2 * ((A - 1) - (A + 1) * c), (A + 1) - (A - 1) * c - k); break;
                case 3: r.poe((1 + c) / 2, -(1 + c), (1 + c) / 2, 1 + al, -2 * c, 1 - al); break;
                case 4: r.poe((1 - c) / 2, 1 - c, (1 - c) / 2, 1 + al, -2 * c, 1 - al); break;
                default: r.poe(1 - al, -2 * c, 1 + al, 1 + al, -2 * c, 1 - al); // passa-tudo
            }
            return r;
        }
    }
    private static final class Atraso {
        final double[] m; int i; Atraso(int n) { m = new double[Math.max(1, n)]; }
        double passa(double x) { double y = m[i]; m[i] = x; if (++i == m.length) i = 0; return y; }
    }
    /** O que chega ao outro ouvido: mais tarde e com menos agudos, porque a cabeça faz sombra. */
    private static final class Sombra {
        final Atraso a; final double k, g; double y;
        Sombra(double ms, double corte, double g, double fs) { a = new Atraso((int) Math.round(ms * fs / 1000)); k = 1 - Math.exp(-2 * Math.PI * corte / fs); this.g = g; }
        double passa(double x) { y += (a.passa(x) - y) * k; return y * g; }
    }
    private static double db(double x) { return Math.pow(10, x / 20); }

    // ---------- estado ----------
    final Afina a; final int canais; final double fs;
    private final Filtro[][] eq; private final Filtro[] gravesA, gravesB, gravesC; private final Filtro voz, corpo;
    private final Sombra[] cruza = new Sombra[2], tras = new Sombra[4]; private final Filtro[] orelha = new Filtro[4], sub = new Filtro[1]; private final Atraso[] eco = new Atraso[6]; private final double[] ecoY = new double[2];
    private final Filtro[][][] corta; private final double[] forca = {0, 0, 0}, ata = new double[3], larga = new double[3];
    private double noiteE; private final double noiteA, noiteL;
    // limitador com um pouco de futuro: baixa antes de o pico chegar
    private final int olha; private final double[] futL, futR, pico; private int pos; private double red = 1; private final double redL;
    private final double entra; private final Random acaso = new Random(7);

    Mesa(Afina a, int canais, double fs) {
        this.a = a; this.canais = canais; this.fs = fs;
        eq = new Filtro[2][a.eq.length]; for (int c = 0; c < 2; c++) for (int i = 0; i < a.eq.length; i++) eq[c][i] = Filtro.de((int) a.eq[i][0], a.eq[i][1], a.eq[i][2], a.eq[i][3], fs);
        gravesA = new Filtro[]{Filtro.de(4, 120, 0, .7, fs)}; gravesB = new Filtro[]{Filtro.de(3, 130, 0, .7, fs)}; gravesC = new Filtro[]{Filtro.de(4, 420, 0, .7, fs)};
        voz = Filtro.de(0, 2600, 5.5 * a.vozes, .8, fs); corpo = Filtro.de(0, 280, -3 * a.vozes, .9, fs);
        for (int i = 0; i < 2; i++) cruza[i] = new Sombra(.27, 900, .42, fs);              // frente, a 30 graus
        for (int i = 0; i < 4; i++) { tras[i] = new Sombra(i < 2 ? .62 : .42, 1100, .55, fs); orelha[i] = Filtro.de(2, 4500, i < 2 ? -3.5 : -5, .7, fs); } // lados a 100 graus, trás a 150
        sub[0] = Filtro.de(4, 120, 0, .7, fs);
        double[] ms = {11.3, 13.9, 19.1, 23.7, 31.3, 36.7}; for (int i = 0; i < 6; i++) eco[i] = new Atraso((int) (ms[i] * fs / 1000));
        corta = new Filtro[2][3][4];
        for (int c = 0; c < 2; c++) { double q = Math.sqrt(.5); Filtro[][] k = corta[c];
            for (int j = 0; j < 2; j++) { k[0][j] = Filtro.de(4, 260, 0, q, fs); k[1][j] = Filtro.de(3, 260, 0, q, fs); k[1][j + 2] = Filtro.de(4, 2800, 0, q, fs); k[2][j] = Filtro.de(3, 2800, 0, q, fs); }
            k[0][2] = Filtro.de(5, 2800, 0, q, fs); k[0][3] = null; }
        double[] at = {15, 8, 4}, la = {220, 160, 110}; for (int i = 0; i < 3; i++) { ata[i] = 1 - Math.exp(-1000 / (at[i] * fs)); larga[i] = 1 - Math.exp(-1000 / (la[i] * fs)); }
        noiteA = 1 - Math.exp(-1000 / (12 * fs)); noiteL = 1 - Math.exp(-1000 / (450 * fs));
        olha = (int) (fs * .004); futL = new double[olha]; futR = new double[olha]; pico = new double[olha]; redL = 1 - Math.exp(-1000 / (90 * fs));
        entra = a.original ? 1 : db(a.ganho);
    }

    /** Quantas amostras o limitador atrasa: conta para acertar a imagem. */
    int atraso() { return a.original ? 0 : olha; }

    /** quantos: número de instantes. Lê canais × quantos e escreve 2 × quantos. */
    void passa(short[] in, int de, short[] out, int para, int quantos) {
        for (int n = 0; n < quantos; n++) {
            double l, r, c = 0, lfe = 0, sl = 0, sr = 0, bl = 0, br = 0; int p = de + n * canais; final double u = 1 / 32768.;
            if (canais == 1) { l = r = in[p] * u; }
            else {
                l = in[p] * u; r = in[p + 1] * u;
                if (canais == 3) c = in[p + 2] * u;
                else if (canais == 4) { bl = in[p + 2] * u; br = in[p + 3] * u; }
                else if (canais == 5) { c = in[p + 2] * u; sl = in[p + 3] * u; sr = in[p + 4] * u; }
                else if (canais >= 6) { c = in[p + 2] * u; lfe = in[p + 3] * u; sl = in[p + 4] * u; sr = in[p + 5] * u; if (canais >= 8) { bl = sl; br = sr; sl = in[p + 6] * u; sr = in[p + 7] * u; } }
            }
            double L, R; boolean multi = canais > 2;
            if (a.original) { double k = multi ? .5 : 1; L = k * (l + .707 * c + .707 * (sl + bl)); R = k * (r + .707 * c + .707 * (sr + br)); }
            else {
                // As vozes vivem ao centro. Num filme de dois canais, o centro é o que os dois têm em comum.
                double m, s;
                if (multi) { m = c * .85; s = 0; } else { m = (l + r) * .5; s = (l - r) * .5; }
                if (a.vozes > 0) m = voz.passa(corpo.passa(m)) * (1 + .15 * a.vozes);
                if (multi) { L = l + m; R = r + m; } else { L = m + s; R = m - s; }
                if (a.ouvidos && a.sala > 0) {
                    double x = a.sala, a0 = L, b0 = R; L = a0 * (1 - .12 * x) + cruza[0].passa(b0 - m) * x; R = b0 * (1 - .12 * x) + cruza[1].passa(a0 - m) * x;
                }
                if (multi) {
                    if (a.ouvidos) { L += .8 * (orelha[0].passa(sl) + orelha[2].passa(bl)) + .8 * (tras[1].passa(sr) + tras[3].passa(br)); R += .8 * (orelha[1].passa(sr) + orelha[3].passa(br)) + .8 * (tras[0].passa(sl) + tras[2].passa(bl)); }
                    else { L += .6 * (sl + bl); R += .6 * (sr + br); }
                    double g = sub[0].passa(lfe) * (a.ouvidos ? .9 : .5); double k = a.ouvidos ? .8 : .66; L = (L + g) * k; R = (R + g) * k;
                }
                if (a.sala > 0) { // primeiras reflexões de uma sala, cada ouvido com as suas
                    double e = (L + R) * .5, ex = L - R, x0 = eco[0].passa(e + ex * .5), x1 = eco[1].passa(e - ex * .5), x2 = eco[2].passa(e - ex), x3 = eco[3].passa(e + ex), x4 = eco[4].passa(e + ex * .3), x5 = eco[5].passa(e - ex * .3);
                    ecoY[0] += (x1 * .8 + x2 * .6 + x4 * .45 - ecoY[0]) * .45; ecoY[1] += (x0 * .8 + x3 * .6 + x5 * .45 - ecoY[1]) * .45; L += ecoY[0] * .2 * a.sala; R += ecoY[1] * .2 * a.sala;
                }
                if (a.graves > 0) { double x = gravesC[0].passa(gravesB[0].passa(Math.tanh(3 * gravesA[0].passa((L + R) * .5) + .5) - .46211715726)) * .55 * a.graves; L += x; R += x; }
                for (Filtro f : eq[0]) L = f.passa(L); for (Filtro f : eq[1]) R = f.passa(R);
                if (a.faixas != null) {
                    double sL = 0, sR = 0;
                    for (int b = 0; b < 3; b++) {
                        Filtro[] kl = corta[0][b], kr = corta[1][b]; double yl = L, yr = R; for (Filtro f : kl) if (f != null) yl = f.passa(yl); for (Filtro f : kr) if (f != null) yr = f.passa(yr);
                        double en = Math.max(yl * yl, yr * yr); forca[b] += (en - forca[b]) * (en > forca[b] ? ata[b] : larga[b]);
                        double nivel = 10 * Math.log10(forca[b] + 1e-12), sobe = nivel - a.faixas[b][0], red = sobe > 0 ? -sobe * (1 - 1 / a.faixas[b][1]) : 0, g = db(red + a.faixas[b][2] * porta(nivel));
                        sL += yl * g; sR += yr * g;
                    }
                    L = sL; R = sR;
                }
                if (a.noite > 0) { // aproxima os sussurros das explosões
                    double en = Math.max(L * L, R * R); noiteE += (en - noiteE) * (en > noiteE ? noiteA : noiteL);
                    double nivel = 10 * Math.log10(noiteE + 1e-12), g = (-24 - nivel) * .62; g = Math.max(-18, Math.min(11, g)) * a.noite; if (nivel < -58) g = Math.min(g, 0); g *= g > 0 ? porta(nivel) : 1; L *= db(g); R *= db(g);
                }
                L *= entra; R *= entra;
                // limitador
                double pk = Math.max(Math.abs(L), Math.abs(R)); double oL = futL[pos], oR = futR[pos]; futL[pos] = L; futR[pos] = R; pico[pos] = pk; if (++pos == olha) pos = 0;
                if (pk > maxi) maxi = pk; if (--resta <= 0) { double mx = 0; for (double v : pico) if (v > mx) mx = v; maxi = mx; resta = 16; }
                double quer = maxi > TETO ? TETO / maxi : 1; red += (quer - red) * (quer < red ? desce : redL); double g = Math.min(red, 1); L = oL * g; R = oR * g;
                // o que ainda passar arredonda-se em vez de cortar
                L = macio(L); R = macio(R);
            }
            out[para + 2 * n] = curto(L); out[para + 2 * n + 1] = curto(R);
        }
    }
    static final double TETO = .84; private double maxi; private int resta; private static final double desce = .06;
    private static double porta(double nivel) { return nivel < -66 ? 0 : nivel > -52 ? 1 : (nivel + 66) / 14; } // não levantar o ruído de fundo
    private static double macio(double x) { double y = Math.abs(x); return y <= TETO ? x : Math.signum(x) * (TETO + (.94 - TETO) * Math.tanh((y - TETO) / (.94 - TETO))); }
    private short curto(double x) { double y = x * 32767; if (!a.original) y += acaso.nextFloat() - acaso.nextFloat(); return (short) Math.max(-32768, Math.min(32767, Math.round(y))); }
}
