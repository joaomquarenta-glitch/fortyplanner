package pt.fortyplanner.plateia;

/** As afinações, por saída. A dos WH-1000XM5 vem das medições de oratory1990, publicadas no AutoEq (licença MIT, © Jaakko Pasanen). */
final class Perfis {
    static final int ALTIFALANTES = 0, XM5 = 1, AUSCULTADORES = 2, OUTRA = 3;
    private static final float[][] EQ_XM5 = {{1, 105, -3.2f, .70f}, {0, 2448, 6.9f, 2.46f}, {0, 173, -5.6f, .96f}, {0, 3028, -5.4f, 2.03f}, {0, 1327, 3.3f, .58f}, {2, 10000, 4.9f, .70f}, {0, 6110, -2.3f, 5.81f}, {0, 875, -1.2f, 4.07f}, {0, 1197, 1, 3.28f}, {0, 63, .4f, 2.13f}};
    /** Uma coluna de telemóvel não dá nada abaixo dos 90 Hz: tirar-lhe isso deixa-lhe força para o resto. */
    private static final float[][] EQ_COLUNAS = {{3, 95, 0, .7f}, {0, 230, 3, .8f}, {0, 700, .5f, .9f}, {0, 3600, 1.2f, .8f}, {2, 9000, 1.5f, .7f}};
    private static final float[][] FAIXAS_COLUNAS = {{-30, 2.6f, 6.5f}, {-30, 2.4f, 6.5f}, {-31, 2, 4.8f}};

    static Mesa.Afina de(int saida, boolean ligado, float vozes, float noite, float sala) {
        Mesa.Afina a = new Mesa.Afina(); if (!ligado) { a.original = true; return a; }
        a.vozes = vozes; a.noite = noite;
        switch (saida) {
            case ALTIFALANTES: a.eq = EQ_COLUNAS; a.faixas = FAIXAS_COLUNAS; a.graves = .7f; a.ganho = 5; a.vozes = Math.max(vozes, .2f); a.sala = sala * .4f; break;
            case XM5: a.eq = parte(EQ_XM5, .85f); a.ouvidos = true; a.sala = sala; a.vozes = vozes * .7f; break; // a correção já traz as vozes à frente
            case AUSCULTADORES: a.ouvidos = true; a.sala = sala; break;
            default: break;
        }
        a.ganho += 6 * noite; // o modo noite aperta tudo para baixo: devolve-se o volume
        return a;
    }
    private static float[][] parte(float[][] e, float k) { float[][] r = new float[e.length][]; for (int i = 0; i < e.length; i++) r[i] = new float[]{e[i][0], e[i][1], e[i][2] * k, e[i][3]}; return r; }
}
