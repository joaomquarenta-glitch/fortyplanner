package pt.fortyplanner.mare;

import android.content.Context;
import android.opengl.GLES20;
import android.os.SystemClock;

import javax.microedition.khronos.egl.EGLConfig;
import javax.microedition.khronos.opengles.GL10;

/** Três quedas de água verdadeiras. A carga é o caudal: uma cheia, uma queda na floresta e, no fim, um fio comprido nos Açores. */
final class Cascata extends Filme {
    /** De que carga para cima corre cada uma, e quanto a carga tem de passar do limite para trocar (para não andar para trás e para a frente). */
    private static final float[] LIMITES = {.66f, .30f}; private static final float FOLGA = .01f;
    /** Largura e altura de cada filmagem; nela, o meio e o fundo da queda; a escala de pé, e a escala, o canto e o fundo com o telemóvel deitado; a largura da névoa. */
    private static final float[][] QUEDAS = {{1944, 3456, 996, 2142, .83f, 1.1f, -250, 1150, 620}, {1440, 2560, 690, 2341, .91f, 1.6f, -150, 1130, 560}, {2160, 2880, 780, 1720, 1.05f, 1.36f, -200, 1190, 260}};
    private final int[] tex = new int[3];
    private volatile float[] lugar = {1, 1755, 1}; // carga, onde começam as palavras, luz
    private int queda = -1; private volatile String nome = "q0.mp4";
    private float foto, escuro; private boolean espera; private long antes; // quanto se vê a fotografia em vez do filme, e o escuro em que se muda de queda

    Cascata(Context c) { super(c, 7); lugar[0] = bateria(c); }

    @Override float[] alvo(float alto, float repouso, float topo, float carga, boolean aberta) { return new float[]{carga, Math.min(repouso, topo), 1}; }
    @Override float[] deitado(float largo, float carga) { return new float[]{carga, largo - 1272, 1}; }
    @Override float[] fechadura(float alto, float carga) { return new float[]{carga, 9999, 1}; }
    @Override void estado(float[] e) { lugar = e.clone(); requestRender(); }
    /** Ao acender o ecrã, a luz chega à floresta. */
    @Override float[] chega(float[] a) { return new float[]{a[0], a[1], .35f}; }
    @Override float fundo() { return lugar[1]; }
    @Override String[] frases() { return new String[]{"da água", "Ouvir a cascata", "Calar a cascata", "Toca na água para a ouvires"}; }
    @Override protected String nomeFilme() { return nome; }
    /** Com mais carga a água cai com mais força. */
    @Override protected float pressa() { return .85f + .15f * lugar[0]; }
    @Override protected void novoFilme() { espera = false; }

    /** A queda que corre com esta carga; perto de um limite, fica a que já lá está. */
    static int qual(float c, int agora) {
        int q = c >= LIMITES[0] ? 0 : c >= LIMITES[1] ? 1 : 2; if (agora < 0 || q == agora) return q;
        float l = LIMITES[Math.min(q, agora)]; return Math.abs(q - agora) == 1 && Math.abs(c - l) < FOLGA ? agora : q;
    }
    @Override public void onSurfaceCreated(GL10 g, EGLConfig cfg) {
        compila(programa(R.raw.cascata_luz)); GLES20.glGenTextures(tex.length, tex, 0);
        queda = qual(lugar[0], -1); nome = "q" + queda + ".mp4"; foto = escuro = 0; espera = false; fotografa(); textura(2, GLES20.GL_TEXTURE_2D, tex[2], ficheiro("rocha.webp"));
        GLES20.glUniform1i(u("filme"), 0); GLES20.glUniform1i(u("primeiro"), 1); GLES20.glUniform1i(u("rocha"), 2);
        preparaFilme(tex[0]);
    }
    private void fotografa() { textura(1, GLES20.GL_TEXTURE_2D, tex[1], ficheiro("q" + queda + ".webp")); }
    /** Quando a carga passa para outra queda: a luz baixa, muda-se às escuras, e a queda nova aparece logo em fotografia, que passa a filme assim que ele chega. */
    private void quedas(float carga) {
        long t = SystemClock.uptimeMillis(); float d = antes == 0 ? 0 : Math.min(.1f, (t - antes) / 1000f); antes = t; int quer = qual(carga, queda);
        if (quer != queda) { escuro = Math.min(1, escuro + d / .9f); if (escuro == 1) { queda = quer; nome = "q" + queda + ".mp4"; fotografa(); foto = 1; espera = true; troca(); } requestRender(); return; }
        if (escuro > 0) { escuro = Math.max(0, escuro - d / 1.4f); requestRender(); }
        if (!espera && foto > 0) { foto = Math.max(0, foto - d / .7f); requestRender(); }
    }
    @Override public void onDrawFrame(GL10 g) {
        imagem(); float[] l = lugar; quedas(l[0]); poeTela();
        float k = LARGO / Math.min(largura, altura), w = largura * k, h = altura * k; float[] c = QUEDAS[queda]; boolean d = w > h;
        float base = d ? c[7] : (l[1] > 9000 ? h * .80f : l[1] - 95), z = d ? c[5] : Math.max(c[4], h * .9f / c[1]), x = d ? c[6] : 636 - c[2] * z, y = base - c[3] * z;
        GLES20.glUniform2f(u("F"), c[0], c[1]); GLES20.glUniform4f(u("lugar"), x, y, z, l[1]); GLES20.glUniform3f(u("queda"), x + c[2] * z, base, c[8] * (d ? 1.5f : 1));
        GLES20.glUniform1f(u("qual"), queda); GLES20.glUniform1f(u("carga"), l[0]); GLES20.glUniform1f(u("luz"), l[2] * (1 - escuro * escuro * (3 - 2 * escuro))); GLES20.glUniform1f(u("foto"), foto);
        GLES20.glUniform1f(u("forte"), forte); GLES20.glUniform1f(u("tempo"), SystemClock.uptimeMillis() % 600000 / 1000f);
        GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4);
    }
}
