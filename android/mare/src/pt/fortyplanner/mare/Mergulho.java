package pt.fortyplanner.mare;

import android.content.Context;
import android.opengl.GLES20;
import android.os.SystemClock;

import javax.microedition.khronos.egl.EGLConfig;
import javax.microedition.khronos.opengles.GL10;

/** O mar visto de dentro, a olhar para a luz. A carga é a profundidade: com a bateria cheia estás logo abaixo das ondas, e vais descendo para o azul à medida que ela gasta. */
final class Mergulho extends Filme {
    static final int CENA = 12;
    private static final float W = 1944, H = 3442, SOL = .20f; // a filmagem, e a altura a que está o sol
    private final int[] tex = new int[2];
    private volatile float[] lugar = {1755, 1, 1, 0}; // onde começam as palavras, luz, se as há, profundidade

    Mergulho(Context c) { super(c, CENA); lugar[3] = fundura(bateria(c)); }

    private static float fundura(float carga) { return 1 - Math.max(0, Math.min(1, carga)); }
    @Override float[] alvo(float alto, float repouso, float topo, float carga, boolean aberta) { return new float[]{Math.min(repouso, topo), 1, 1, fundura(carga)}; }
    @Override float[] deitado(float largo, float carga) { return new float[]{largo - 1272, 1, 1, fundura(carga)}; }
    @Override float[] fechadura(float alto, float carga) { return new float[]{9999, 1, 0, fundura(carga)}; }
    @Override void estado(float[] e) { lugar = e.clone(); requestRender(); }
    /** Ao acender o ecrã vem-se um pouco de mais fundo para o sítio certo. */
    @Override float[] chega(float[] a) { return new float[]{a[0], .4f, a[2], Math.min(1, a[3] + .18f)}; }
    @Override float fundo() { return lugar[0]; }
    @Override float brilho() { return 4; }
    @Override String[] frases() { return new String[]{"do fundo do mar", "Ouvir o fundo do mar", "Calar o fundo do mar", "Toca na água para ouvires o fundo do mar"}; }
    @Override protected String nomeFilme() { return "mergulho.mp4"; }
    /** Mais fundo, as ondas lá em cima parecem mais lentas. */
    @Override protected float pressa() { return .92f - .22f * lugar[3]; }

    @Override public void onSurfaceCreated(GL10 g, EGLConfig cfg) {
        compila(programa(R.raw.mergulho_luz)); GLES20.glGenTextures(2, tex, 0); textura(1, GLES20.GL_TEXTURE_2D, tex[1], ficheiro("primeiro.webp"));
        GLES20.glUniform1i(u("filme"), 0); GLES20.glUniform1i(u("primeiro"), 1); preparaFilme(tex[0]);
    }
    @Override public void onDrawFrame(GL10 g) {
        imagem(); float[] l = lugar; poeTela();
        float k = LARGO / Math.min(largura, altura), w = largura * k, h = altura * k, f = l[3]; boolean d = w > h;
        // a superfície afasta-se: sobe no ecrã e fica um pouco mais pequena
        float larga = d ? 2050 - 200 * f : 1420 - 148 * f, alta = larga * H / W, x = d ? (w - 1272) * .52f : w * .5f, sol = d ? h * (.34f - .42f * f) : h * (.20f - .24f * f);
        GLES20.glUniform4f(u("lugar"), x, sol - SOL * alta, larga, alta); GLES20.glUniform4f(u("palavras"), l[0], l[1], l[2], d ? 1 : 0);
        GLES20.glUniform1f(u("fundura"), f); GLES20.glUniform1f(u("forte"), forte); GLES20.glUniform1f(u("tempo"), SystemClock.uptimeMillis() % 3600000 / 1000f);
        GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4);
    }
}
