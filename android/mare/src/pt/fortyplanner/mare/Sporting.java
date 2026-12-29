package pt.fortyplanner.mare;

import android.content.Context;
import android.opengl.GLES20;
import android.os.SystemClock;

import javax.microedition.khronos.egl.EGLConfig;
import javax.microedition.khronos.opengles.GL10;

/** O emblema do Sporting bate como um coração: 100 vezes por minuto com a carga cheia, e cada vez mais devagar até às 40. */
final class Sporting extends Cena {
    static final int CENA = 14;
    private static final int LENTO = 40, PASSO = 5;
    /** Uma gravação por cada ritmo, de 40 a 100, de cinco em cinco (sporting.py). Todas têm um número certo de batidas. */
    static final int[] SONS = {R.raw.scp_40, R.raw.scp_45, R.raw.scp_50, R.raw.scp_55, R.raw.scp_60, R.raw.scp_65, R.raw.scp_70, R.raw.scp_75, R.raw.scp_80, R.raw.scp_85, R.raw.scp_90, R.raw.scp_95, R.raw.scp_100};
    /** Que gravação toca com esta carga: 12 com ela cheia, 0 no fim. */
    static int ritmo(float carga) { return Math.max(0, Math.min(12, Math.round(carga * 12))); }
    static float porMinuto(int ritmo) { return LENTO + PASSO * ritmo; }
    /** Segundos do primeiro ao segundo som de cada batida; igual em sporting.py. */
    private static float entre(float porMinuto) { return .19f + .15f * 60 / porMinuto; }
    /** Um aperto: sobe em 70 milésimos e solta-se devagar. */
    static float aperto(float s) { return s <= 0 ? 0 : s / .07f * (float) Math.exp(1 - s / .07f); }

    private final int[] tex = new int[2];
    private volatile float[] lugar = {636, 760, 560, 1, 9999}; // centro, meia altura, carga e onde começam as palavras
    private float fase; private long visto, tocou; // fase: batidas dadas, contando as partes; tocou: quando se sentiu a última na mão

    Sporting(Context c) { super(c); }

    @Override float[] alvo(float alto, float repouso, float topo, float carga, boolean aberta) {
        if (!aberta) { float fim = Math.min(repouso, topo), h = Math.min(640, (fim - 170) / 2 - 64); return new float[]{636, 160 + (fim - 170) / 2, h, carga, fim}; }
        float livre = topo - 150, h = Math.max(330, Math.min(560, livre / 2 - 20)); // com uma lista aberta, sobe para o espaço livre
        return new float[]{636, Math.min(150 + livre / 2, topo - 40 - h), h, carga, topo};
    }
    @Override float[] deitado(float largo, float carga) { return new float[]{largo / 2 - 640, 640, 520, carga, 9999}; }
    @Override float[] fechadura(float alto, float carga) { return new float[]{636, alto * .57f, 640, carga, 9999}; }
    @Override void estado(float[] e) { lugar = e.clone(); requestRender(); }
    @Override float[] chega(float[] a) { return new float[]{a[0], a[1] + 30, a[2] * .9f, a[3] * .3f, a[4]}; }
    @Override float fundo() { return lugar[1] + lugar[2]; }
    @Override boolean fino() { return true; }
    @Override boolean vibra() { return true; }
    @Override String[] frases() { return new String[]{"do emblema", "Ouvir o coração", "Calar o coração", "Toca no emblema para o ouvires bater"}; }

    @Override public void onSurfaceCreated(GL10 g, EGLConfig cfg) {
        compila(programa(R.raw.sporting_luz)); GLES20.glGenTextures(2, tex, 0); int[] r = {R.raw.scp_emblema, R.raw.scp_tecido};
        for (int i = 0; i < 2; i++) {
            textura(i, GLES20.GL_TEXTURE_2D, tex[i], r[i]); GLES20.glGenerateMipmap(GLES20.GL_TEXTURE_2D);
            GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, GLES20.GL_TEXTURE_MIN_FILTER, GLES20.GL_LINEAR_MIPMAP_LINEAR);
        }
        GLES20.glUniform1i(u("emblema"), 0); GLES20.glUniform1i(u("tecido"), 1);
    }
    @Override public void onDrawFrame(GL10 g) {
        float[] l = lugar; float carga = Math.max(0, Math.min(1, l[3])); long t = SystemClock.uptimeMillis(); float d = visto == 0 ? 0 : Math.min(.1f, (t - visto) / 1000f); visto = t;
        // com som, é ele que conta as batidas; sem som, conta-as o relógio
        float s = Som.relogio(CENA); boolean soa = s >= 0; float bpm = porMinuto(soa ? Som.parte() : ritmo(carga)), cada = 60 / bpm, segundo = entre(bpm);
        float antes = fase % 1 * cada; fase = (fase + d / cada) % 3600;
        // o som diz onde vai só de vez em quando e aos saltos: acerta-se por ele devagar, para o movimento sair liso
        boolean salto = false; if (soa) { float erro = s / cada - fase; erro -= Math.round(erro); salto = Math.abs(erro) > .15f; fase = (fase + 3600 + (salto ? erro : erro * Math.min(1, d * 5))) % 3600; }
        float ha = fase % 1 * cada, tamanho = .55f + .45f * carga;
        float a = (aperto(ha) + aperto(ha + cada) + .5f * aperto(ha - segundo) + .5f * aperto(ha + cada - segundo)) * tamanho;
        if (soa && !salto) { if (antes - ha > cada / 2 && t - tocou > cada * 500) { tocou = t; bate(.95f * tamanho); } else if (passou(antes, ha, segundo)) bate(.5f * tamanho); }
        poeTela(); GLES20.glUniform1f(u("forte"), forte); GLES20.glUniform1f(u("palavras"), l[4]);
        GLES20.glUniform4f(u("lugar"), l[0], l[1], l[2], carga); GLES20.glUniform4f(u("bate"), a, ha, ha + cada, tamanho);
        GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4); if (visivel) requestRender();
    }
}
