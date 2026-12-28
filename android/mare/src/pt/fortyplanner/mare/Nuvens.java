package pt.fortyplanner.mare;

import android.content.Context;
import android.opengl.GLES20;
import android.os.SystemClock;

import javax.microedition.khronos.egl.EGLConfig;
import javax.microedition.khronos.opengles.GL10;

/** Um mar de nuvens nos Alpes, ao fim da tarde. A 100% só os cumes ficam de fora; com menos carga as nuvens descem e a montanha aparece inteira. */
final class Nuvens extends Filme {
    /** Segundos de uma volta do som, e as rajadas dele: pico, duração e força (as mesmas de som.py). */
    private static final float VOLTA = 96;
    private static final float[][] RAJADAS = {{9, 3.2f, .7f}, {24, 4, 1}, {37, 2.6f, .5f}, {52, 4.5f, .9f}, {66, 3, .65f}, {82, 4, 1}};
    private static final String[] IMAGENS = {"filme", "primeiro", "serra", "altura"};
    private final int[] tex = new int[IMAGENS.length];
    private volatile float[] lugar = {-25, 830, .82f, 1, 1755}; // canto da fotografia, horizonte, escala, carga, onde começam as palavras
    private float vento, caminho; private long antes;

    Nuvens(Context c) { super(c, 8); }

    @Override float[] alvo(float alto, float repouso, float topo, float carga, boolean aberta) { float p = Math.min(repouso, topo); return new float[]{-25, p * .473f, .82f, carga, p}; }
    @Override float[] deitado(float largo, float carga) { return new float[]{-10, 470, (largo + 20) / 2968, carga, largo - 1272}; }
    @Override float[] fechadura(float alto, float carga) { return new float[]{-25, alto * .47f, .82f, carga, 9999}; }
    @Override void estado(float[] e) { lugar = e.clone(); requestRender(); }
    /** Ao acender o ecrã, as nuvens sobem do vale até à carga que há. */
    @Override float[] chega(float[] a) { return new float[]{a[0], a[1], a[2], a[3] * .15f, a[4]}; }
    @Override float fundo() { return lugar[4] + 100; }
    @Override String[] frases() { return new String[]{"do vento", "Ouvir o vento", "Calar o vento", "Toca nas nuvens para ouvires o vento"}; }

    @Override public void onSurfaceCreated(GL10 g, EGLConfig cfg) {
        compila(programa(R.raw.nuvens_luz)); GLES20.glGenTextures(tex.length, tex, 0);
        for (int i = 0; i < tex.length; i++) { if (i > 0) textura(i, GLES20.GL_TEXTURE_2D, tex[i], ficheiro(IMAGENS[i] + ".webp")); GLES20.glUniform1i(u(IMAGENS[i]), i); }
        preparaFilme(tex[0]);
    }
    /** A força do vento agora, de 0 a 1: a rajada que se ouve ou, sem som, a mesma mas mais mansa. A Neve usa as mesmas. */
    static float rajada(int cena) {
        float s = Som.relogio(cena), t = s < 0 ? SystemClock.uptimeMillis() % 96000 / 1000f : s % VOLTA, quer = 0;
        for (float[] r : RAJADAS) { float x = Math.abs(t - r[0]); x = Math.min(x, VOLTA - x) / r[1]; quer += r[2] * (float) Math.exp(-x * x); }
        return s < 0 ? quer * .5f : quer;
    }
    /** A rajada que se ouve empurra as nuvens. */
    private void sopra() {
        long agora = SystemClock.uptimeMillis(); float d = antes == 0 ? 0 : Math.min(.1f, (agora - antes) / 1000f); antes = agora;
        vento += (rajada(8) - vento) * Math.min(1, d * 3); caminho = (caminho + vento * d) % 4000;
    }
    @Override public void onDrawFrame(GL10 g) {
        imagem(); sopra();
        float[] l = lugar;
        poeTela(); GLES20.glUniform1f(u("forte"), forte); GLES20.glUniform1f(u("tempo"), SystemClock.uptimeMillis() % 3600000 / 1000f); GLES20.glUniform2f(u("vento"), vento, caminho);
        GLES20.glUniform4f(u("lugar"), l[0], l[1], l[2], l[3]); GLES20.glUniform1f(u("palavras"), l[4]);
        GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4);
    }
}
