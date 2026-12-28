package pt.fortyplanner.mare;

import android.content.Context;
import android.opengl.GLES20;
import android.view.Choreographer;

import javax.microedition.khronos.egl.EGLConfig;
import javax.microedition.khronos.opengles.GL10;

/** Uma cabana iluminada na neve, à noite. A 100% há tempestade; com menos carga a neve abranda, e no fim caem uns flocos sob um céu de estrelas. */
final class Neve extends Cena {
    private static final String[] IMAGENS = {"casa", "mapa"};
    private final int[] tex = new int[IMAGENS.length];
    private volatile float[] lugar = {-8, 1640, .585f, 1, 1755}; // canto da fotografia, chão da cabana, escala, carga, onde começam as palavras
    private volatile long quando; private long antes, pedido;
    private float vento, x, y;

    Neve(Context c) { super(c); }

    @Override float[] alvo(float alto, float repouso, float topo, float carga, boolean aberta) { float p = Math.min(repouso, topo); return new float[]{-8, p - 115, .585f, carga, p}; }
    @Override float[] deitado(float largo, float carga) { return new float[]{-290, 1090, (largo + 292) / 2772, carga, largo - 1272}; }
    @Override float[] fechadura(float alto, float carga) { return new float[]{-8, alto * .74f, .585f, carga, alto * .86f}; }
    @Override void estado(float[] e) { lugar = e.clone(); requestRender(); }
    /** Ao acender o ecrã, a tempestade cresce até à carga que há. */
    @Override float[] chega(float[] a) { return new float[]{a[0], a[1], a[2], a[3] * .2f, a[4]}; }
    @Override float fundo() { return lugar[4]; }
    @Override String[] frases() { return new String[]{"da neve", "Ouvir a neve", "Calar a neve", "Toca na neve para a ouvires"}; }

    /** Sessenta imagens por segundo, sempre certas com o ecrã: num de 120 desenha-se uma sim, uma não. */
    private final Choreographer.FrameCallback pulsa = new Choreographer.FrameCallback() { @Override public void doFrame(long t) {
        if (!visivel) return;
        if (t - pedido > 12_500_000L) { pedido = t; quando = t; requestRender(); }
        Choreographer.getInstance().postFrameCallback(this);
    } };
    @Override protected void toca() { Choreographer.getInstance().removeFrameCallback(pulsa); Choreographer.getInstance().postFrameCallback(pulsa); }
    @Override protected void pausa() { Choreographer.getInstance().removeFrameCallback(pulsa); }

    @Override public void onSurfaceCreated(GL10 g, EGLConfig cfg) {
        compila(programa(R.raw.neve_luz)); GLES20.glGenTextures(tex.length, tex, 0);
        for (int i = 0; i < tex.length; i++) { textura(i, GLES20.GL_TEXTURE_2D, tex[i], PACOTES[9].em(getContext(), IMAGENS[i] + ".webp")); GLES20.glUniform1i(u(IMAGENS[i]), i); }
    }
    @Override public void onDrawFrame(GL10 g) {
        float[] l = lugar; long t = quando; float d = antes == 0 ? 0 : Math.max(0, Math.min(.1f, (t - antes) / 1e9f)); antes = t;
        vento += (Nuvens.rajada(9) - vento) * Math.min(1, d * 3);
        // cada rajada empurra a neve; com pouca carga ela só cai
        float c = Math.max(0, l[3]), f = (float) Math.pow(c, 1.4), rx = -(20 + 950 * f) * (.75f + .75f * vento * c), ry = (110 + 620 * f) * (.9f + .4f * vento * c);
        x = (x + rx * d) % 60000; y = (y + ry * d) % 60000;
        poeTela(); GLES20.glUniform1f(u("forte"), forte); GLES20.glUniform1f(u("tempo"), t / 1_000_000L % 600000 / 1000f); GLES20.glUniform1f(u("vento"), vento);
        GLES20.glUniform2f(u("rumo"), rx, ry); GLES20.glUniform2f(u("cai"), x, y);
        GLES20.glUniform4f(u("lugar"), l[0], l[1], l[2], l[3]); GLES20.glUniform1f(u("palavras"), l[4]);
        GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4);
    }
}
