package pt.fortyplanner.mare;

import android.content.Context;
import android.opengl.GLES20;
import android.os.SystemClock;

import javax.microedition.khronos.egl.EGLConfig;
import javax.microedition.khronos.opengles.GL10;

/** Lisboa vista da Graça. As luzes da cidade apagam-se uma a uma com a carga; a última é a do castelo. */
final class Lisboa extends Cena {
    static final int CENA = 5;
    /** Segundos de uma volta do som e os momentos que também estão em som.py: o elétrico passa, o navio apita, os sinos tocam. */
    static final float VOLTA = 96;
    private static final float ELETRICO = 22, NAVIO = 45, AVIAO = 74;
    private static final float[] SINOS = {63, 66.2f, 69.4f};
    private static final String[] IMAGENS = {"noite", "luz", "mapa", "halo"};
    /** Por onde se vê passar a luz do elétrico, entre as casas da fotografia. */
    private static final float[] RUA = {-60, 1165, 330, 1120, 640, 1135, 880, 1085, 1130, 1040, 1420, 1010};
    private final int[] tex = new int[IMAGENS.length + 1];
    // o céu é desenhado fora da linha da imagem e trocado de seis em seis segundos: as estrelas andam como as verdadeiras
    private int[] pontos; private java.nio.ByteBuffer faixas; private int ceuL, ceuA, feitoL, faixa; private volatile boolean pronto, aFazer; private long feito;
    private volatile float[] lugar = {-20, 480, 1, 1, 1700}; // canto da fotografia, escala, carga, onde começam as palavras
    private long nasceu;

    Lisboa(Context c) { super(c); }

    @Override float[] alvo(float alto, float repouso, float topo, float carga, boolean aberta) {
        float p = Math.min(repouso, topo); // com uma lista aberta, a cidade sobe
        return new float[]{-20, Math.max(-420, p - 1230), 1, carga, p};
    }
    @Override float[] deitado(float largo, float carga) { return new float[]{-34, -330, Math.max(.9688f, (largo + 34) / 2880), carga, largo - 1272}; }
    @Override float[] fechadura(float alto, float carga) { return new float[]{-20, alto - 1880, 1, carga, 9999}; }
    @Override void estado(float[] e) { lugar = e.clone(); requestRender(); }
    /** Ao acender o ecrã, a cidade acende-se até à carga que há. */
    @Override float[] chega(float[] a) { return new float[]{a[0], a[1], a[2], a[3] * .1f, a[4]}; }
    @Override float fundo() { return lugar[4]; }
    @Override String[] frases() { return new String[]{"das luzes", "Ouvir Lisboa", "Calar Lisboa", "Toca na cidade para a ouvires"}; }
    @Override float momento() { return SystemClock.uptimeMillis() % (long) (VOLTA * 1000) / 1000f; }

    private final Runnable pulsa = new Runnable() { @Override public void run() { if (!visivel) return; requestRender(); mao.postDelayed(this, 33); } };
    @Override boolean fino() { return true; }
    @Override protected void toca() { mao.removeCallbacks(pulsa); mao.post(pulsa); }
    @Override protected void pausa() { mao.removeCallbacks(pulsa); }

    @Override public void onSurfaceCreated(GL10 g, EGLConfig cfg) {
        compila(programa(R.raw.lisboa_luz)); GLES20.glGenTextures(tex.length, tex, 0);
        for (int i = 0; i < IMAGENS.length; i++) { if (i == 0) textura(i, GLES20.GL_TEXTURE_2D, tex[i], R.raw.lisboa_noite); else textura(i, GLES20.GL_TEXTURE_2D, tex[i], PACOTES[5].em(getContext(), IMAGENS[i] + ".webp")); GLES20.glUniform1i(u(IMAGENS[i]), i); }
        int n = IMAGENS.length; textura(n, GLES20.GL_TEXTURE_2D, tex[n], 0); GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, GLES20.GL_TEXTURE_MIN_FILTER, GLES20.GL_NEAREST); GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, GLES20.GL_TEXTURE_MAG_FILTER, GLES20.GL_NEAREST);
        GLES20.glUniform1i(u("estrelas"), n); GLES20.glUniform2f(u("ceu"), 1, 1); feitoL = 0; faixa = 0; nasceu = SystemClock.uptimeMillis();
    }
    /** Troca o céu às faixas, uma por imagem, para nunca atrasar os 120 quadros. */
    private void ceu(long t) {
        if (pronto) {
            GLES20.glActiveTexture(GLES20.GL_TEXTURE0 + IMAGENS.length); GLES20.glBindTexture(GLES20.GL_TEXTURE_2D, tex[IMAGENS.length]);
            if (feitoL != ceuL) { GLES20.glTexImage2D(GLES20.GL_TEXTURE_2D, 0, GLES20.GL_RGBA, ceuL, ceuA, 0, GLES20.GL_RGBA, GLES20.GL_UNSIGNED_BYTE, faixas.position(0)); GLES20.glUniform2f(u("ceu"), ceuL, ceuA); feitoL = ceuL; faixa = ceuA; }
            else { int n = Math.min(100, ceuA - faixa); GLES20.glTexSubImage2D(GLES20.GL_TEXTURE_2D, 0, 0, faixa, ceuL, n, GLES20.GL_RGBA, GLES20.GL_UNSIGNED_BYTE, faixas.position(faixa * ceuL * 4)); faixa += n; }
            if (faixa >= ceuA) { pronto = false; aFazer = false; }
        }
        boolean d = largura > altura; int l = d ? 2880 : 1300, a = d ? 1150 : 1700;
        if (aFazer || feitoL == l && t - feito < 6000) return;
        aFazer = true; feito = t; faixa = 0; ceuL = l; ceuA = a; if (pontos == null || pontos.length != l * a) { pontos = new int[l * a]; faixas = java.nio.ByteBuffer.allocateDirect(l * a * 4).order(java.nio.ByteOrder.LITTLE_ENDIAN); }
        new Thread(() -> { Ceu.desenha(getContext(), Ceu.hora(System.currentTimeMillis()), pontos, l, a); faixas.position(0); faixas.asIntBuffer().put(pontos); pronto = true; }).start();
    }
    private static float sino(float x, float largo) { return (float) Math.exp(-x * x / (largo * largo)); }
    @Override public void onDrawFrame(GL10 g) {
        float[] l = lugar; long t = SystemClock.uptimeMillis(); float s = Som.relogio(5); s = (s < 0 ? momento() : s) % VOLTA;
        ceu(t); poeTela(); GLES20.glUniform1f(u("forte"), forte); GLES20.glUniform1f(u("tempo"), t % 600000 / 1000f); GLES20.glUniform1f(u("tem"), Math.min(1, (t - nasceu) / 400f));
        GLES20.glUniform4f(u("lugar"), l[0], l[1], l[2], l[3]); GLES20.glUniform1f(u("palavras"), l[4]);
        // elétrico: atravessa o bairro em vinte segundos e está mais perto quando mais se ouve
        float k = Math.max(0, Math.min(.9999f, (s - ELETRICO + 10) / 20)) * (RUA.length / 2 - 1); int i = (int) k; k -= i;
        GLES20.glUniform4f(u("luzinha"), RUA[2 * i] + (RUA[2 * i + 2] - RUA[2 * i]) * k, RUA[2 * i + 1] + (RUA[2 * i + 3] - RUA[2 * i + 1]) * k, sino(s - ELETRICO, 5.5f) * (float) Math.sqrt(Math.max(0, l[3])) * .9f, 62);
        // navio: desce o rio devagar durante a volta toda
        GLES20.glUniform4f(u("navio"), 1262 - 270 * s / VOLTA, 824, Math.min(1, Math.min(s, VOLTA - s) / 5), s < NAVIO ? 0 : Math.min(1, (s - NAVIO) / .3f) * Math.min(1, Math.max(0, (NAVIO + 5.6f - s) / 1.8f)));
        float b = 0; for (float x : SINOS) if (s >= x) b = Math.min(1, (s - x) / .05f) * (float) Math.exp(-(s - x) / 1.7f);
        GLES20.glUniform3f(u("sino"), 1255, 850, b);
        // avião: cruza o céu da direita para a esquerda, com a luz branca a piscar
        float v = (s - AVIAO + 10) / 20, largo = LARGO * largura / Math.min(largura, altura); boolean d = largura > altura;
        GLES20.glUniform4f(u("aviao"), largo * (1.05f - 1.1f * v), d ? 150 + 60 * v : l[1] * .55f + 170 + 150 * v, v > 0 && v < 1 ? .8f : 0, s % 1.25f < .09f ? 1 : 0);
        GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4); if (fina) requestRender();
    }
}
