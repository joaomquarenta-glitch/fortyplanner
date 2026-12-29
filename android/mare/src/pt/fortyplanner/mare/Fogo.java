package pt.fortyplanner.mare;

import android.content.Context;
import android.opengl.GLES20;
import android.os.SystemClock;

import javax.microedition.khronos.egl.EGLConfig;
import javax.microedition.khronos.opengles.GL10;

/** Fogo de artifício filmado sobre uma baía; a filmagem enche o ecrã todo, ao alto e deitado. A carga é o tamanho da festa: grande final, espetáculo, estouros dourados e, no fim, um foguete de vez em quando. */
final class Fogo extends Filme {
    static final int CENA = 10;
    /** Segundos de uma volta, igual em todos os filmes e em todas as gravações. */
    static final float VOLTA = 24.2f;
    /** Os estouros da filmagem: segundo, lado (0 a 1), força. som.py lê esta tabela, para o som, a luz e a vibração serem do mesmo instante. */
    static final float[][] FESTA = {
            {.08f, .60f, .9f}, {.75f, .45f, .8f}, {1.33f, .43f, .6f}, {1.88f, .50f, .9f}, {3.13f, .48f, .65f}, {3.88f, .46f, .65f}, {4.75f, .63f, 1}, {5.63f, .34f, .65f}, {6.84f, .47f, .95f}, {7.88f, .31f, .65f},
            {8.43f, .37f, .9f}, {9.88f, .33f, .65f}, {10.62f, .57f, 1}, {11.68f, .42f, .65f}, {12.26f, .44f, .9f}, {13.18f, .36f, .65f}, {15.31f, .19f, .7f}, {15.56f, .52f, 1}, {16.02f, .40f, .45f}, {17.14f, .41f, .4f},
            {18.39f, .34f, 1}, {19.47f, .48f, 1}, {21.35f, .37f, 1}, {21.77f, .40f, .45f}, {22.56f, .42f, .7f}, {24.11f, .40f, .9f}};
    /** O que cada filme leva: {segundo da filmagem em que começa, segundo em que acaba, quando entra na volta, 1 se vem ao espelho}. */
    private static final float[][][] PARTES = {null, {{12.8f, 25.6f, 0, 0}, {12.8f, 25.6f, 12.1f, 0}}, {{0, 25.6f, 0, 0}}, {{0, 25.6f, 0, 0}, {0, 25.6f, 12.1f, 0}}};
    /** Com pouca carga, um foguete de cada vez, uns perto e outros longe. */
    private static final float[][] POUCOS = {{2.4f, .56f, 1}, {8.63f, .30f, .5f}, {14.5f, .36f, .75f}, {19.97f, .70f, .42f}};
    static final float[][][] ESTOUROS = {POUCOS, junta(1), junta(2), junta(3)};
    private static float[][] junta(int n) {
        java.util.List<float[]> o = new java.util.ArrayList<>();
        for (float[] p : PARTES[n]) for (float[] e : FESTA) if (e[0] >= p[0] && e[0] < p[1]) o.add(new float[]{(e[0] - p[0] + p[2]) % VOLTA, p[3] > 0 ? 1 - e[1] : e[1], e[2]});
        return o.toArray(new float[0][]);
    }
    /** Que festa se vê com esta carga, de 0 a 3. */
    static int festa(float carga) { return Ano.grande() || carga >= .75f ? 3 : carga >= .45f ? 2 : carga >= .15f ? 1 : 0; }

    private final int[] tex = new int[1];
    private volatile float[] lugar = {1755, 1, 1}; // onde começam as palavras, luz, se as há
    private volatile float carga; private int esta = -1; private boolean largo; private volatile String nome = "f3-p.mp4";
    private float veu; private boolean espera; private long antes; private float relogio = -1;

    Fogo(Context c) { super(c, CENA); carga = bateria(c); }

    @Override float[] alvo(float alto, float repouso, float topo, float carga, boolean aberta) { this.carga = carga; return new float[]{Math.min(repouso, topo), 1, 1}; }
    @Override float[] deitado(float largo, float carga) { this.carga = carga; return new float[]{largo - 1272, 1, 1}; }
    @Override float[] fechadura(float alto, float carga) { this.carga = carga; return new float[]{9999, 1, 0}; }
    @Override void estado(float[] e) { lugar = e.clone(); requestRender(); }
    @Override float[] chega(float[] a) { return new float[]{a[0], .15f, a[2]}; }
    @Override float fundo() { return lugar[0]; }
    @Override boolean vibra() { return true; }
    @Override float brilho() { return 4; }
    @Override String[] frases() { return new String[]{"do fogo", "Ouvir o fogo de artifício", "Calar o fogo de artifício", "Toca no céu para ouvires o fogo de artifício"}; }
    @Override protected String nomeFilme() { return nome; }
    @Override protected void novoFilme() { espera = false; }

    @Override public void onSurfaceCreated(GL10 g, EGLConfig cfg) {
        compila(programa(R.raw.fogo_luz)); GLES20.glGenTextures(1, tex, 0);
        escolhe(festa(carga)); veu = 0; espera = false; relogio = -1;
        GLES20.glUniform1i(u("filme"), 0); preparaFilme(tex[0]);
    }
    private void escolhe(int q) { esta = q; largo = largura > altura; nome = "f" + q + (largo ? "-d.mp4" : "-p.mp4"); }
    /** Quando a carga muda de festa, o céu escurece, o filme troca e a festa nova começa. Ao virar o telemóvel troca-se logo, às escuras. */
    private void festas() {
        long t = SystemClock.uptimeMillis(); float d = antes == 0 ? 0 : Math.min(.1f, (t - antes) / 1000f); antes = t; int quer = festa(carga);
        if (largo != largura > altura) { escolhe(quer); veu = 1; espera = true; troca(); requestRender(); }
        else if (quer != esta) { veu = Math.min(1, veu + d / 1.2f); if (veu == 1 && !espera) { escolhe(quer); espera = true; troca(); } requestRender(); }
        else if (!espera && veu > 0) { veu = Math.max(0, veu - d / 1.2f); requestRender(); }
    }
    /** O clarão dos estouros deste instante, que ilumina o fumo e a água; e um toque na mão, se o som se ouvir. */
    private float clarao(float agora) {
        float c = 0;
        for (float[] e : ESTOUROS[esta]) {
            float t = agora - e[0]; if (t < 0) t += VOLTA; if (t < 1.2f) c = Math.max(c, e[2] * Math.min(1, t / .03f + .2f) * (float) Math.exp(-t / .22f));
            if (relogio >= 0 && passou(relogio, agora, e[0])) bate(e[2]);
        }
        relogio = Som.relogio(CENA) >= 0 ? agora : -1; return c;
    }
    @Override public void onDrawFrame(GL10 g) {
        imagem(); festas(); float[] l = lugar; poeTela();
        float k = LARGO / Math.min(largura, altura), w = largura * k, h = altura * k;
        // a filmagem já vem com a forma do ecrã; se ele tiver outra, corta-se o que sobra dos lados ou em baixo
        float L = largo ? 2160 : 1272, A = largo ? 992 : 2772, z = Math.max(w / L, h / A);
        float s = Som.relogio(CENA), agora = s >= 0 ? s % VOLTA : segundo();
        GLES20.glUniform2f(u("escala"), w / (L * z), h / (A * z)); GLES20.glUniform4f(u("palavras"), l[0], l[1] * (1 - veu * veu * (3 - 2 * veu)), l[2], clarao(agora));
        GLES20.glUniform1f(u("forte"), forte); GLES20.glUniform1f(u("tempo"), SystemClock.uptimeMillis() % 3600000 / 1000f);
        GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4);
    }
}
