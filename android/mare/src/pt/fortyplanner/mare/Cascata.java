package pt.fortyplanner.mare;

import android.content.Context;
import android.opengl.GLES20;

import javax.microedition.khronos.egl.EGLConfig;
import javax.microedition.khronos.opengles.GL10;

/** Uma queda de água na floresta. A 100% o caudal é enorme; com menos carga os fios secam um a um, e no fim corre só um. */
final class Cascata extends Filme {
    private static final String[] IMAGENS = {"filme", "primeiro", "rocha", "mapa"};
    private final int[] tex = new int[IMAGENS.length];
    private volatile float[] lugar = {-19, 1660, .91f, 1, 1755}; // canto da filmagem, altura do lago, escala, carga, onde começam as palavras

    Cascata(Context c) { super(c, 7); }

    @Override float[] alvo(float alto, float repouso, float topo, float carga, boolean aberta) { float p = Math.min(repouso, topo); return new float[]{-19, p - 95, .91f, carga, p}; }
    @Override float[] deitado(float largo, float carga) { return new float[]{-150, 1130, 1.6f, carga, largo - 1272}; }
    @Override float[] fechadura(float alto, float carga) { return new float[]{-19, alto * .86f, .91f, carga, 9999}; }
    @Override void estado(float[] e) { lugar = e.clone(); requestRender(); }
    /** Ao acender o ecrã, a água engrossa até à carga que há. */
    @Override float[] chega(float[] a) { return new float[]{a[0], a[1], a[2], a[3] * .15f, a[4]}; }
    @Override float fundo() { return lugar[1] + 100; }
    @Override String[] frases() { return new String[]{"da água", "Ouvir a cascata", "Calar a cascata", "Toca na água para a ouvires"}; }

    @Override public void onSurfaceCreated(GL10 g, EGLConfig cfg) {
        compila(programa(R.raw.cascata_luz)); GLES20.glGenTextures(tex.length, tex, 0);
        for (int i = 0; i < tex.length; i++) { if (i > 0) textura(i, GLES20.GL_TEXTURE_2D, tex[i], ficheiro(IMAGENS[i] + ".webp")); GLES20.glUniform1i(u(IMAGENS[i]), i); }
        preparaFilme(tex[0]);
    }
    @Override public void onDrawFrame(GL10 g) {
        imagem();
        float[] l = lugar;
        poeTela(); GLES20.glUniform1f(u("forte"), forte); GLES20.glUniform1f(u("tempo"), android.os.SystemClock.uptimeMillis() % 600000 / 1000f);
        GLES20.glUniform4f(u("lugar"), l[0], l[1], l[2], l[3]); GLES20.glUniform1f(u("palavras"), l[4]); GLES20.glUniform1f(u("achata"), largura > altura ? .8f : .88f);
        GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4);
    }
}
