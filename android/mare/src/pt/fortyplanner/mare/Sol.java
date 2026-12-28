package pt.fortyplanner.mare;

import android.content.Context;
import android.opengl.GLES20;

import javax.microedition.khronos.egl.EGLConfig;
import javax.microedition.khronos.opengles.GL10;

/** O sol sobre um mar filmado. A altura dele é a carga: alto e branco a 100%, metade dentro de água no fim. */
final class Sol extends Filme {
    /** Da linha do horizonte até onde a rebentação acaba na areia. */
    private static final float MAR = 745;
    private final int[] tex = new int[4];
    private volatile float[] lugar = {1010, 780, 1}; // horizonte, altura do sol acima dele, carga

    Sol(Context c) { super(c, 2, R.raw.sol_mar); }

    private static float[] em(float horizonte, float cheio, float carga) {
        float k = Math.max(0, Math.min(1, carga));
        return new float[]{horizonte, -30 + (cheio + 30) * k, k};
    }
    /** As palavras ficam na areia; com uma lista aberta a câmara baixa-se e o céu sai por cima. */
    @Override float[] alvo(float alto, float repouso, float topo, float carga, boolean aberta) {
        return em(Math.min(repouso, topo) - MAR, Math.max(560, repouso - MAR - 240), carga);
    }
    @Override float[] deitado(float largo, float carga) { return em(570, 400, carga); }
    @Override float[] fechadura(float alto, float carga) { return em(alto * .60f, alto * .60f - 330, carga); }
    @Override void estado(float[] e) { lugar = e.clone(); requestRender(); }
    /** Ao acender, o sol sobe até à carga que há. */
    @Override float[] chega(float[] a) { return new float[]{a[0], a[1] - 110, a[2] * .86f}; }
    @Override float fundo() { return lugar[0] + MAR; }
    /** De dia o céu é claro atrás dos ícones do sistema; ao pôr do sol escurece. */
    @Override boolean claro(float[] a) { return a[0] > 60 && a[2] > .3f; }
    @Override String[] frases() { return new String[]{"do sol", "Ouvir o mar", "Calar o mar", "Toca no sol para ouvires o mar"}; }

    @Override public void onSurfaceCreated(GL10 g, EGLConfig cfg) {
        compila(programa(R.raw.sol_luz)); GLES20.glGenTextures(4, tex, 0);
        textura(1, GLES20.GL_TEXTURE_2D, tex[1], R.raw.areia); textura(2, GLES20.GL_TEXTURE_2D, tex[2], R.raw.sol_primeiro); textura(3, GLES20.GL_TEXTURE_2D, tex[3], R.raw.sol_nuvens);
        GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, GLES20.GL_TEXTURE_WRAP_S, GLES20.GL_MIRRORED_REPEAT);
        GLES20.glUniform1i(u("filme"), 0); GLES20.glUniform1i(u("areia"), 1); GLES20.glUniform1i(u("primeiro"), 2); GLES20.glUniform1i(u("nuvens"), 3);
        preparaFilme(tex[0]);
    }

    private float antes = -1;
    @Override boolean vibra() { return true; }
    @Override float brilho() { return 4; }
    @Override public void onDrawFrame(GL10 g) {
        imagem(); float s = Som.relogio(2), t = s < 0 ? -1 : s % VOLTAS[2]; if (t >= 0 && antes >= 0 && passou(antes, t, .2f)) rola(.6f); antes = t; // a onda que cai em cada volta (sol() em som.py)
        float[] l = lugar;
        poeTela(); GLES20.glUniform1f(u("forte"), forte);
        GLES20.glUniform1f(u("tempo"), android.os.SystemClock.uptimeMillis() % 86400000 / 1000f);
        GLES20.glUniform3f(u("lugar"), l[0], l[1], l[2]);
        GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4);
    }
}
