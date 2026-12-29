package pt.fortyplanner.mare;

import android.content.Context;
import android.opengl.GLES20;
import android.os.SystemClock;

import javax.microedition.khronos.egl.EGLConfig;
import javax.microedition.khronos.opengles.GL10;

/** O fundo do mar, com peixes verdadeiros, cada um à sua profundidade. A carga é a profundidade: cardume e tubarão-baleia à superfície, tubarão das Galápagos a meio da água, tubarão-martelo no fundo. */
final class Mergulho extends Filme {
    static final int CENA = 12;
    private static final String[] PEIXES = {"cardume", "baleia", "galapagos", "martelo"};
    /** De que carga para cima se vê cada um, e a folga que evita andar para trás e para a frente. */
    private static final float[] LIMITES = {.75f, .50f, .25f}; private static final float FOLGA = .01f;
    private final int[] tex = new int[2];
    private volatile float[] lugar = {1755, 1, 1, 0}; // onde começam as palavras, luz, se as há, profundidade
    private int peixe = -1; private boolean largo; private volatile String nome = "cardume-p";
    private float foto, escuro; private boolean espera; private long antes; // quanto se vê a fotografia em vez do filme, e o escuro em que se muda de peixe

    Mergulho(Context c) { super(c, CENA); lugar[3] = fundura(bateria(c)); }

    private static float fundura(float carga) { return 1 - Math.max(0, Math.min(1, carga)); }
    @Override float[] alvo(float alto, float repouso, float topo, float carga, boolean aberta) { return new float[]{Math.min(repouso, topo), 1, 1, fundura(carga)}; }
    @Override float[] deitado(float largo, float carga) { return new float[]{largo - 1272, 1, 1, fundura(carga)}; }
    @Override float[] fechadura(float alto, float carga) { return new float[]{9999, 1, 0, fundura(carga)}; }
    @Override void estado(float[] e) { lugar = e.clone(); requestRender(); }
    /** Ao acender o ecrã, a luz chega à água. */
    @Override float[] chega(float[] a) { return new float[]{a[0], .4f, a[2], a[3]}; }
    @Override float fundo() { return lugar[0]; }
    @Override float brilho() { return 4; }
    @Override String[] frases() { return new String[]{"do fundo do mar", "Ouvir o fundo do mar", "Calar o fundo do mar", "Toca na água para ouvires o fundo do mar"}; }
    @Override protected String nomeFilme() { return nome + ".mp4"; }
    @Override protected void novoFilme() { espera = false; }

    /** O peixe que se vê com esta carga; perto de um limite, fica o que já lá está. */
    static int qual(float c, int agora) {
        int q = c >= LIMITES[0] ? 0 : c >= LIMITES[1] ? 1 : c >= LIMITES[2] ? 2 : 3; if (agora < 0 || q == agora) return q;
        return Math.abs(q - agora) == 1 && Math.abs(c - LIMITES[Math.min(q, agora)]) < FOLGA ? agora : q;
    }
    private void escolhe(int q, boolean d) { peixe = q; largo = d; nome = PEIXES[q] + (d ? "-d" : "-p"); textura(1, GLES20.GL_TEXTURE_2D, tex[1], ficheiro(nome + ".webp")); }
    @Override public void onSurfaceCreated(GL10 g, EGLConfig cfg) {
        compila(programa(R.raw.mergulho_luz)); GLES20.glGenTextures(2, tex, 0); foto = escuro = 0; espera = false; escolhe(qual(1 - lugar[3], -1), largura > altura);
        GLES20.glUniform1i(u("filme"), 0); GLES20.glUniform1i(u("primeiro"), 1); preparaFilme(tex[0]);
    }
    /** Outro peixe: a luz baixa, muda-se às escuras e ela volta. Ao virar o telemóvel muda-se logo. A fotografia segura o lugar até o filme chegar. */
    private void peixes(float carga) {
        long t = SystemClock.uptimeMillis(); float d = antes == 0 ? 0 : Math.min(.1f, (t - antes) / 1000f); antes = t; int quer = qual(carga, peixe); boolean l = largura > altura;
        if (l != largo) { escolhe(quer, l); foto = 1; espera = true; troca(); requestRender(); return; }
        if (quer != peixe) { escuro = Math.min(1, escuro + d / .9f); if (escuro == 1) { escolhe(quer, l); foto = 1; espera = true; troca(); } requestRender(); return; }
        if (escuro > 0) { escuro = Math.max(0, escuro - d / 1.4f); requestRender(); }
        if (!espera && foto > 0) { foto = Math.max(0, foto - d / .7f); requestRender(); }
    }
    @Override public void onDrawFrame(GL10 g) {
        imagem(); float[] l = lugar; peixes(1 - l[3]); poeTela();
        float k = LARGO / Math.min(largura, altura), w = largura * k, h = altura * k, L = largo ? 2772 : 1272, A = largo ? 1272 : 2772, z = Math.max(w / L, h / A);
        // a filmagem já vem ao tamanho do ecrã; se ele tiver outra forma, corta-se à direita ou em baixo
        GLES20.glUniform2f(u("escala"), w / (L * z), h / (A * z)); GLES20.glUniform4f(u("palavras"), l[0], l[1] * (1 - escuro * escuro * (3 - 2 * escuro)), l[2], largo ? 1 : 0);
        GLES20.glUniform1f(u("peixe"), peixe); GLES20.glUniform1f(u("fundura"), l[3]); GLES20.glUniform1f(u("foto"), foto); GLES20.glUniform1f(u("forte"), forte); GLES20.glUniform1f(u("tempo"), SystemClock.uptimeMillis() % 3600000 / 1000f);
        GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4);
    }
}
