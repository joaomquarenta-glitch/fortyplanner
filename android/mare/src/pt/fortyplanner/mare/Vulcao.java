package pt.fortyplanner.mare;

import android.content.Context;
import android.opengl.GLES20;
import android.os.SystemClock;

import javax.microedition.khronos.egl.EGLConfig;
import javax.microedition.khronos.opengles.GL10;

/** Um vulcão em erupção, filmado de noite. A carga é a altura da coluna de lava: enche o céu com a bateria cheia e fica um lume na cratera quando está a acabar. */
final class Vulcao extends Filme {
    static final int CENA = 11;
    /** Segundos de uma volta, igual no filme e na gravação. */
    static final float VOLTA = 25;
    private final int[] tex = new int[1];
    private volatile float[] lugar = {1755, 1, 1, 1}; // onde começam as palavras, luz, se as há, força da erupção
    private float relogio = -1;

    Vulcao(Context c) { super(c, CENA); lugar[3] = forca(bateria(c)); }

    private static float forca(float carga) { return .30f + .70f * Math.max(0, Math.min(1, carga)); }
    @Override float[] alvo(float alto, float repouso, float topo, float carga, boolean aberta) { return new float[]{Math.min(repouso, topo), 1, 1, forca(carga)}; }
    @Override float[] deitado(float largo, float carga) { return new float[]{largo - 1272, 1, 1, forca(carga)}; }
    @Override float[] fechadura(float alto, float carga) { return new float[]{9999, 1, 0, forca(carga)}; }
    @Override void estado(float[] e) { lugar = e.clone(); requestRender(); }
    @Override float[] chega(float[] a) { return new float[]{a[0], .15f, a[2], a[3] * .6f}; }
    @Override float fundo() { return lugar[0]; }
    @Override boolean vibra() { return true; }
    @Override float brilho() { return 4; }
    @Override String[] frases() { return new String[]{"do vulcão", "Ouvir o vulcão", "Calar o vulcão", "Toca no céu para ouvires o vulcão"}; }
    @Override protected String nomeFilme() { return "vulcao.mp4"; }

    @Override public void onSurfaceCreated(GL10 g, EGLConfig cfg) {
        compila(programa(R.raw.vulcao_luz)); GLES20.glGenTextures(1, tex, 0); GLES20.glUniform1i(u("filme"), 0); preparaFilme(tex[0]);
    }
    @Override public void onDrawFrame(GL10 g) {
        imagem(); float[] l = lugar; poeTela();
        float k = LARGO / Math.min(largura, altura), w = largura * k, h = altura * k; boolean d = w > h;
        // a cratera fica logo acima das palavras; de pé, a coluna cheia sai pelo topo do ecrã
        float x = d ? (w - 1272) * .55f : w * .53f, y = d ? h * .80f : Math.min(l[0] - 60, h * .70f), alto = (d ? h * 1.55f : Math.max(w * 16 / 9f * 1.02f, y / .70f)) * l[3];
        GLES20.glUniform4f(u("lugar"), x, y, alto, l[3]); GLES20.glUniform4f(u("palavras"), l[0], l[1], l[2], d ? 1 : 0);
        GLES20.glUniform1f(u("forte"), forte); GLES20.glUniform1f(u("tempo"), SystemClock.uptimeMillis() % 3600000 / 1000f);
        GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4);
    }
}
