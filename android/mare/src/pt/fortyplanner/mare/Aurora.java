package pt.fortyplanner.mare;

import android.content.Context;
import android.opengl.GLES20;

import javax.microedition.khronos.egl.EGLConfig;
import javax.microedition.khronos.opengles.GL10;

/** Uma aurora boreal filmada na Islândia. A 100% enche o céu; com menos carga desce, e no fim é um fio verde sobre o mar. */
final class Aurora extends Filme {
    /** Segundos de uma volta do filme; o som sobe e desce com a luz dele (ver som.py). */
    static final float VOLTA = 48;
    private static final String[] IMAGENS = {"filme", "primeiro", "ceu", "estrelas"};
    private final int[] tex = new int[IMAGENS.length];
    private volatile float[] lugar = {-25, 1600, 1.02f, 1, 1755}; // canto da filmagem, horizonte, escala, carga, onde começam as palavras

    Aurora(Context c) { super(c, 6); }

    @Override float[] alvo(float alto, float repouso, float topo, float carga, boolean aberta) { float p = Math.min(repouso, topo); return new float[]{-25, p - 170, 1.02f, carga, p}; }
    @Override float[] deitado(float largo, float carga) { return new float[]{-10, 1010, (largo + 20) / 1296, carga, largo - 1272}; }
    @Override float[] fechadura(float alto, float carga) { return new float[]{-25, alto * .80f, 1.02f, carga, 9999}; }
    @Override void estado(float[] e) { lugar = e.clone(); requestRender(); }
    /** Ao acender o ecrã, a aurora levanta-se do horizonte até à carga que há. */
    @Override float[] chega(float[] a) { return new float[]{a[0], a[1], a[2], a[3] * .15f, a[4]}; }
    @Override boolean lento() { return true; }
    @Override float fundo() { return lugar[1] + 150; }
    @Override String[] frases() { return new String[]{"da aurora", "Ouvir a aurora", "Calar a aurora", "Toca no céu para o ouvires"}; }

    @Override public void onSurfaceCreated(GL10 g, EGLConfig cfg) {
        compila(programa(R.raw.aurora_luz)); GLES20.glGenTextures(tex.length, tex, 0);
        for (int i = 0; i < tex.length; i++) { if (i > 0) textura(i, GLES20.GL_TEXTURE_2D, tex[i], ficheiro(IMAGENS[i] + ".webp")); GLES20.glUniform1i(u(IMAGENS[i]), i); }
        preparaFilme(tex[0]);
    }
    @Override public void onDrawFrame(GL10 g) {
        imagem();
        float[] l = lugar;
        poeTela(); GLES20.glUniform1f(u("forte"), forte); GLES20.glUniform1f(u("tempo"), android.os.SystemClock.uptimeMillis() % 600000 / 1000f);
        GLES20.glUniform4f(u("lugar"), l[0], l[1], l[2], l[3]); GLES20.glUniform1f(u("palavras"), l[4]); GLES20.glUniform1f(u("achata"), largura > altura ? .5f : .85f);
        GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4);
    }
}
