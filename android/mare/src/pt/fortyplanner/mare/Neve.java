package pt.fortyplanner.mare;

import android.content.Context;
import android.opengl.GLES20;
import android.os.SystemClock;

import javax.microedition.khronos.egl.EGLConfig;
import javax.microedition.khronos.opengles.GL10;

/** Uma cabana iluminada na neve, à noite. A 100% há tempestade; com menos carga a neve abranda, e no fim caem uns flocos sob um céu de estrelas. */
final class Neve extends Filme {
    private static final String[] IMAGENS = {"filme", "casa", "mapa"};
    private final int[] tex = new int[IMAGENS.length];
    private volatile float[] lugar = {-8, 1640, .585f, 1, 1755}; // canto da fotografia, chão da cabana, escala, carga, onde começam as palavras
    private float vento, pressa, lado, x, y, nx, ny; private boolean comecou;

    Neve(Context c) { super(c, 9); }

    @Override float[] alvo(float alto, float repouso, float topo, float carga, boolean aberta) { float p = Math.min(repouso, topo); return new float[]{-8, p - 115, .585f, carga, p}; }
    @Override float[] deitado(float largo, float carga) { return new float[]{-290, 1090, (largo + 292) / 2772, carga, largo - 1272}; }
    @Override float[] fechadura(float alto, float carga) { return new float[]{-8, alto * .74f, .585f, carga, alto * .86f}; }
    @Override void estado(float[] e) { lugar = e.clone(); requestRender(); }
    /** Ao acender o ecrã, a tempestade cresce até à carga que há. */
    @Override float[] chega(float[] a) { return new float[]{a[0], a[1], a[2], a[3] * .2f, a[4]}; }
    @Override boolean fino() { return true; }
    @Override float fundo() { return lugar[4]; }
    @Override String[] frases() { return new String[]{"da neve", "Ouvir a neve", "Calar a neve", "Toca na neve para a ouvires"}; }

    @Override public void onSurfaceCreated(GL10 g, EGLConfig cfg) {
        compila(programa(R.raw.neve_luz)); GLES20.glGenTextures(tex.length, tex, 0);
        for (int i = 0; i < tex.length; i++) { if (i > 0) textura(i, GLES20.GL_TEXTURE_2D, tex[i], ficheiro(IMAGENS[i] + ".webp")); GLES20.glUniform1i(u(IMAGENS[i]), i); }
        preparaFilme(tex[0]);
    }
    @Override public void onDrawFrame(GL10 g) {
        imagem(); float[] l = lugar; float d = passou, c = Math.max(0, Math.min(1, l[3])), t = SystemClock.uptimeMillis() % 600000 / 1000f;
        // a neve nunca cai sempre igual: entre as rajadas quase pára, e cada rajada leva-a de lado e depressa
        float onda = .5f + .3f * (float) Math.sin(t * .23f) + .2f * (float) Math.sin(t * .61f + 1.3f), r = Nuvens.rajada(9);
        float qp = .34f + .30f * c + .22f * onda + 1.05f * r * (.25f + .75f * c), ql = 6 + 16 * c * onda + 34 * r * (.2f + .8f * c), mole = comecou ? Math.min(1, d * 1.6f) : 1;
        comecou = true; vento += (r - vento) * Math.min(1, d * 2.5f); pressa += (qp - pressa) * mole; lado += (ql - lado) * mole;
        // na filmagem a neve anda 672 por 840 pontos em cada segundo, a 38,7 graus; aqui soma-se o que falta ou tira-se o que sobra
        x = (x + 672 * (pressa - 1) * d) % 1024; y = (y + 840 * (pressa - 1) * d) % 1864; nx = (nx + (60 + 700 * pressa * c) * d) % 1000000; ny = (ny + (40 + 300 * c) * d) % 1000000; double gira = Math.toRadians(38.7 - lado);
        // a 120 imagens por segundo, entre duas do filme os flocos já vão a meio caminho da seguinte
        float h = d > 0 || !ha() ? 0 : 1 / 120f; if (fina) requestRender();
        poeTela(); GLES20.glUniform1f(u("forte"), forte); GLES20.glUniform1f(u("tempo"), t); GLES20.glUniform1f(u("vento"), vento);
        GLES20.glUniform2f(u("roda"), (float) Math.cos(gira), (float) Math.sin(gira)); GLES20.glUniform2f(u("cai"), x + 672 * pressa * h, y + 840 * pressa * h); GLES20.glUniform2f(u("voa"), nx + (60 + 700 * pressa * c) * h, ny + (40 + 300 * c) * h);
        GLES20.glUniform4f(u("lugar"), l[0], l[1], l[2], l[3]); GLES20.glUniform1f(u("palavras"), l[4]);
        GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4);
    }
}
