package pt.fortyplanner.mare;

import android.content.Context;
import android.opengl.GLES20;

import javax.microedition.khronos.egl.EGLConfig;
import javax.microedition.khronos.opengles.GL10;

/** Uma lareira filmada. A 100% as labaredas vão alto; com menos carga encolhem, e no fim ficam só as brasas a respirar. */
final class Lareira extends Filme {
    /** Do cimo da filmagem até à beira da pedra. */
    private static final float PEDRA = 1034;
    private final int[] tex = new int[4];
    private volatile float[] lugar = {-72, 721, 1, 1755}; // canto da filmagem, carga, onde começam as palavras

    Lareira(Context c) { super(c, 4); }

    @Override float[] alvo(float alto, float repouso, float topo, float carga, boolean aberta) { float p = Math.min(repouso, topo); return new float[]{-72, p - PEDRA + 14, carga, p}; }
    @Override float[] deitado(float largo, float carga) { return new float[]{-70, 40, carga, 9999}; }
    @Override float[] fechadura(float alto, float carga) { return new float[]{-72, alto * .82f - PEDRA, carga, 9999}; }
    @Override void estado(float[] e) { lugar = e.clone(); requestRender(); }
    /** Ao acender, o lume pega e sobe até à carga que há. */
    @Override float[] chega(float[] a) { return new float[]{a[0], a[1], a[2] * .35f, a[3]}; }
    @Override float brilho() { return 4; }
    @Override float fundo() { return lugar[1] + PEDRA; }
    @Override String[] frases() { return new String[]{"das chamas", "Ouvir a lareira", "Calar a lareira", "Toca no lume para o ouvires"}; }

    @Override public void onSurfaceCreated(GL10 g, EGLConfig cfg) {
        compila(programa(R.raw.lareira_luz)); GLES20.glGenTextures(4, tex, 0);
        String[] n = {"filme", "primeiro", "brasas", "contorno"};
        for (int i = 0; i < 4; i++) { if (i > 0) textura(i, GLES20.GL_TEXTURE_2D, tex[i], ficheiro(n[i] + ".webp")); GLES20.glUniform1i(u(n[i]), i); }
        preparaFilme(tex[0]);
    }
    @Override public void onDrawFrame(GL10 g) {
        imagem();
        float[] l = lugar;
        poeTela(); GLES20.glUniform1f(u("forte"), forte); GLES20.glUniform1f(u("tempo"), android.os.SystemClock.uptimeMillis() % 600000 / 1000f); GLES20.glUniform4f(u("lugar"), l[0], l[1], l[2], l[3]);
        GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4);
    }
}
