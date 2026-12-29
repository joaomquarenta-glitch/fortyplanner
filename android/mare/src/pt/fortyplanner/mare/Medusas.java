package pt.fortyplanner.mare;

import android.content.Context;
import android.opengl.GLES20;
import android.os.SystemClock;

import javax.microedition.khronos.egl.EGLConfig;
import javax.microedition.khronos.opengles.GL10;

/** Medusas verdadeiras, filmadas ao alto. A carga é a luz que elas dão: cheia, brilham todas; vazia, só se adivinham no escuro. */
final class Medusas extends Filme {
    static final int CENA = 13;
    private final int[] tex = new int[2];
    private volatile float[] lugar = {1755, 1, 1, 1}; // onde começam as palavras, luz, se as há, carga

    Medusas(Context c) { super(c, CENA); lugar[3] = certa(bateria(c)); }

    private static float certa(float carga) { return Math.max(0, Math.min(1, carga)); }
    @Override float[] alvo(float alto, float repouso, float topo, float carga, boolean aberta) { return new float[]{Math.min(repouso, topo), 1, 1, certa(carga)}; }
    @Override float[] deitado(float largo, float carga) { return new float[]{largo - 1272, 1, 1, certa(carga)}; }
    @Override float[] fechadura(float alto, float carga) { return new float[]{9999, 1, 0, certa(carga)}; }
    @Override void estado(float[] e) { lugar = e.clone(); requestRender(); }
    /** Ao acender o ecrã acendem-se devagar. */
    @Override float[] chega(float[] a) { return new float[]{a[0], .15f, a[2], a[3] * .6f}; }
    @Override float fundo() { return lugar[0]; }
    @Override float brilho() { return 4; }
    @Override String[] frases() { return new String[]{"das medusas", "Ouvir as medusas", "Calar as medusas", "Toca nas medusas para as ouvires"}; }
    @Override protected String nomeFilme() { return "medusas.mp4"; }
    /** Com menos carga nadam mais devagar. */
    @Override protected float pressa() { return .70f + .25f * lugar[3]; }

    @Override public void onSurfaceCreated(GL10 g, EGLConfig cfg) {
        compila(programa(R.raw.medusas_luz)); GLES20.glGenTextures(2, tex, 0); textura(1, GLES20.GL_TEXTURE_2D, tex[1], ficheiro("primeiro.webp"));
        GLES20.glUniform1i(u("filme"), 0); GLES20.glUniform1i(u("primeiro"), 1); preparaFilme(tex[0]);
    }
    @Override public void onDrawFrame(GL10 g) {
        imagem(); float[] l = lugar; poeTela();
        GLES20.glUniform4f(u("palavras"), l[0], l[1], l[2], largura > altura ? 1 : 0); GLES20.glUniform1f(u("carga"), l[3]);
        GLES20.glUniform1f(u("forte"), forte); GLES20.glUniform1f(u("tempo"), SystemClock.uptimeMillis() % 3600000 / 1000f);
        GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4);
    }
}
