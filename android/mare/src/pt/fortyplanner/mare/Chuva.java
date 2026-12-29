package pt.fortyplanner.mare;

import android.animation.ValueAnimator;
import android.content.Context;
import android.opengl.GLES20;
import android.os.SystemClock;

import javax.microedition.khronos.egl.EGLConfig;
import javax.microedition.khronos.opengles.GL10;

/** Chuva filmada sobre a água. A 100% é uma trovoada; com menos carga os raios param, a chuva abranda e no fim caem só umas gotas. */
final class Chuva extends Filme {
    /** Da linha do horizonte até às palavras. */
    private static final float AGUA = 745;
    /** Segundos de uma volta da gravação da trovoada (som.py). */
    private static final float VOLTA = 90;
    /** Segundo, raio (-1 é só o clarão nas nuvens), centro, força, espelhado. Cada um tem o seu trovão na gravação, no mesmo segundo (TROVOES em som.py). */
    private static final float[][] CEU = {
            {3, -1, 950, .50f, 1}, {3.75f, -1, 820, .35f, 1}, {9.2f, 1, 560, 1, 1}, {12, -1, 700, .35f, 1}, {16, -1, 300, .32f, 1}, {18.7f, -1, 380, .45f, 1},
            {22.5f, 3, 380, .85f, 1}, {23.35f, 3, 380, .6f, 1}, {24.1f, -1, 420, .45f, 1}, {30, -1, 900, .45f, 1}, {30.8f, -1, 760, .35f, 1},
            {37.7f, 0, 640, 1, 1}, {52, 2, 640, .95f, 1}, {55.3f, -1, 500, .35f, 1}, {61.5f, 1, 760, 1, -1}, {62.65f, 1, 760, .55f, -1}, {66.7f, -1, 350, .40f, 1}, {69.15f, -1, 480, .50f, 1},
            {75, 3, 900, .95f, -1}, {78.4f, -1, 700, .35f, 1}, {84, -1, 400, .32f, 1}, {87, -1, 300, .42f, 1}};
    /** O que a mão sente: o segundo em que cada trovão começa na gravação e a força dele de 80 em 80 ms, de 0 a 9, medida nos graves de chuva_trovoada.ogg. */
    private static final Object[][] MAO = {
            {9.28f, "2999886766655658557642230245423232524335531323100224"},
            {16.16f, "23230432202001132322323344545655754334223344323021222221002"},
            {22.72f, "544653402536303555734231653010032"},
            {37.84f, "12256465552435444433433332553222001"},
            {52.16f, "999988676566535657646664223312445332232061423255303204"},
            {61.60f, "776538845404384346755047730203433"},
            {65.84f, "210032"},
            {67.04f, "2004435433132334232223222056210101"},
            {75.20f, "4528879877565864322344444532003321"},
            {78.96f, "2454332202"},
            {84.16f, "132220431202"},
            {85.36f, "103113233223244434655665322232323434222"}};
    private final int[] tex = new int[4];
    private float relogioSom = -1;
    private Object[] ultimo; private long soou; // o relógio do som às vezes recua um pouco: o mesmo trovão não se sente duas vezes
    private final long nasceu = SystemClock.uptimeMillis();
    private volatile float[] lugar = {1010, 1, 1755, 1}; // horizonte, carga, onde começam as palavras, se as há

    Chuva(Context c) { super(c, 3, R.raw.chuva_agua); }

    /** Com uma lista aberta a câmara baixa-se e o céu sai por cima. */
    @Override float[] alvo(float alto, float repouso, float topo, float carga, boolean aberta) { float p = Math.min(repouso, topo); return new float[]{p - AGUA, carga, p, 1}; }
    @Override float[] deitado(float largo, float carga) { return new float[]{560, carga, 9999, 0}; }
    @Override float[] fechadura(float alto, float carga) { return new float[]{alto * .60f, carga, alto + 300, 0}; }
    @Override void estado(float[] e) { lugar = e.clone(); requestRender(); }
    /** Ao acender, a chuva engrossa até à carga que há. */
    @Override float[] chega(float[] a) { return new float[]{a[0], a[1] * .55f, a[2], a[3]}; }
    @Override boolean vibra() { return true; }
    @Override protected void toca() { super.toca(); mao.removeCallbacks(sente); if (!outra()) mao.post(sente); }
    @Override protected void pausa() { super.pausa(); mao.removeCallbacks(sente); relogioSom = -1; sossega(); }
    /** O trovão na mão segue o relógio do som, e não as imagens do filme: sente-se sempre, mesmo que o desenho se atrase; nesse caso entra a meio, no ponto em que o som vai. */
    private final Runnable sente = new Runnable() { @Override public void run() {
        if (!visivel) return; float som = Som.relogio(3), agora = som >= 0 ? som % VOLTA : -1, salto = agora - relogioSom, perto = Som.trovoada(lugar[1]);
        if (agora >= 0 && relogioSom >= 0 && salto > 0 && salto < 2 && perto > .03f) for (Object[] e : MAO) {
            float q = (float) e[0]; String f = (String) e[1]; int k = Math.round((agora - q) / .08f);
            // na mão não desce tanto como no som: uma vibração muito fraca não se sente
            if (relogioSom < q && q <= agora && k < f.length() && (e != ultimo || SystemClock.uptimeMillis() - soou > 20000)) { ultimo = e; soou = SystemClock.uptimeMillis(); ronca(f.substring(k), .45f + .55f * perto); break; }
        }
        if (agora < 0 && relogioSom >= 0) sossega();
        relogioSom = agora; mao.postDelayed(this, som >= 0 ? 30 : 500);
    } };
    @Override float brilho() { return 3; }
    @Override float fundo() { return lugar[2]; }
    @Override String[] frases() { return new String[]{"dos relâmpagos", "Ouvir a chuva", "Calar a chuva", "Toca na chuva para a ouvires"}; }

    @Override public void onSurfaceCreated(GL10 g, EGLConfig cfg) {
        compila(programa(R.raw.chuva_luz)); GLES20.glGenTextures(4, tex, 0);
        int[] imagens = {0, R.raw.chuva_nuvens, R.raw.chuva_raios, R.raw.chuva_primeiro};
        for (int i = 1; i < 4; i++) textura(i, GLES20.GL_TEXTURE_2D, tex[i], imagens[i]);
        GLES20.glUniform1i(u("filme"), 0); GLES20.glUniform1i(u("nuvens"), 1); GLES20.glUniform1i(u("raios"), 2); GLES20.glUniform1i(u("primeiro"), 3);
        preparaFilme(tex[0]);
    }

    /** Acende depressa, volta a piscar uma vez e apaga-se devagar. */
    private static float pulso(float t, float cauda) {
        if (t < 0) return 0;
        float a = Math.min(1, t / .035f) * (float) Math.exp(-t / cauda), b = t < .16f ? 0 : .7f * Math.min(1, (t - .16f) / .035f) * (float) Math.exp(-(t - .16f) / cauda);
        return Math.max(a, b);
    }

    @Override public void onDrawFrame(GL10 g) {
        imagem();
        float[] l = lugar; float relogio = (SystemClock.uptimeMillis() - nasceu) % 3600000 / 1000f, som = Som.relogio(3), agora = som >= 0 ? som % VOLTA : (relogio + 6) % VOLTA;
        // a trovoada afasta-se com a carga, na imagem e no som: primeiro deixam de se ver os raios, depois os clarões
        float raio = 0, clarao = 0, perto = Som.trovoada(l[1]), nitido = Math.max(0, Math.min(1, (perto - .12f) / .33f)); float[] este = CEU[0];
        if (perto > .01f && ValueAnimator.areAnimatorsEnabled()) for (float[] e : CEU) {
            float t = agora - e[0]; if (t < 0 || t > 2.5f) continue;
            float f = e[3] * (.30f + .70f * perto), c = f * pulso(t, .26f);
            if (c > clarao) { clarao = c; este = e; raio = e[1] < 0 ? 0 : f * nitido * pulso(t, .17f); }
        }
        poeTela(); float x = largura > altura ? 1.3f : 1; GLES20.glUniform1f(u("forte"), forte); GLES20.glUniform1f(u("tempo"), relogio);
        GLES20.glUniform4f(u("lugar"), l[0], l[1], l[2], l[3]); GLES20.glUniform4f(u("raio"), Math.max(0, este[1]), este[2] * x, raio, este[4]); GLES20.glUniform2f(u("clarao"), este[2] * x, clarao);
        GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4);
    }
}
