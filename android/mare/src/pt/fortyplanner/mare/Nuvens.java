package pt.fortyplanner.mare;

import android.content.Context;
import android.opengl.GLES20;
import android.os.SystemClock;

import javax.microedition.khronos.egl.EGLConfig;
import javax.microedition.khronos.opengles.GL10;

/** Um mar de nuvens em La Palma. A carga é a hora: a 100% há sol, e à medida que a bateria desce o dia acaba. */
final class Nuvens extends Filme {
    /** Segundos de uma volta do som, e as rajadas dele: pico, duração e força (as mesmas de som.py). */
    private static final float VOLTA = 96;
    private static final float[][] RAJADAS = {{9, 3.2f, .7f}, {24, 4, 1}, {37, 2.6f, .5f}, {52, 4.5f, .9f}, {66, 3, .65f}, {82, 4, 1}};
    /** As horas filmadas, c0 a c7; com o telemóvel deitado, a que altura de cada uma se olha. */
    private static final float[] OLHA = {.215f, .22f, .22f, .22f, .24f, .27f, .31f, .35f};
    private static final float L = 1600, A = 3048;
    private final int[] tex = new int[2];
    private volatile float[] lugar = {1, 1755, 1}; // carga, onde começam as palavras, luz
    private int hora = -1, naFoto = -1; private volatile String nome = "c0.mp4";
    private float olha = -1, foto; private boolean espera; private long antes; // quanto se vê a fotografia em vez do filme, para mudar de hora sem um corte

    Nuvens(Context c) { super(c, 8); lugar[0] = bateria(c); }

    @Override float[] alvo(float alto, float repouso, float topo, float carga, boolean aberta) { return new float[]{carga, Math.min(repouso, topo), 1}; }
    @Override float[] deitado(float largo, float carga) { return new float[]{carga, largo - 1272, 1}; }
    @Override float[] fechadura(float alto, float carga) { return new float[]{carga, 9999, 1}; }
    @Override void estado(float[] e) { lugar = e.clone(); requestRender(); }
    /** Ao acender o ecrã, a luz chega às nuvens. */
    @Override float[] chega(float[] a) { return new float[]{a[0], a[1], .35f}; }
    @Override boolean lento() { return true; }
    @Override float fundo() { return lugar[1]; }
    @Override String[] frases() { return new String[]{"das nuvens", "Ouvir o vento", "Calar o vento", "Toca nas nuvens para ouvires o vento"}; }
    @Override protected String nomeFilme() { return nome; }

    @Override public void onSurfaceCreated(GL10 g, EGLConfig cfg) {
        compila(programa(R.raw.nuvens_luz)); GLES20.glGenTextures(tex.length, tex, 0);
        hora = Math.round((1 - Math.max(0, Math.min(1, lugar[0]))) * 7); nome = "c" + hora + ".mp4"; foto = 0; espera = false; fotografa();
        GLES20.glUniform1i(u("filme"), 0); GLES20.glUniform1i(u("primeiro"), 1);
        preparaFilme(tex[0]);
    }
    private void fotografa() { textura(1, GLES20.GL_TEXTURE_2D, tex[1], ficheiro("c" + hora + ".webp")); naFoto = hora; }
    /** A força do vento agora, de 0 a 1: a rajada que se ouve ou, sem som, a mesma mas mais mansa. A Neve usa as mesmas. */
    static float rajada(int cena) {
        float s = Som.relogio(cena), t = s < 0 ? SystemClock.uptimeMillis() % 96000 / 1000f : s % VOLTA, quer = 0;
        for (float[] r : RAJADAS) { float x = Math.abs(t - r[0]); x = Math.min(x, VOLTA - x) / r[1]; quer += r[2] * (float) Math.exp(-x * x); }
        return s < 0 ? quer * .5f : quer;
    }
    /** As rajadas que se ouvem levam as nuvens mais depressa. */
    @Override protected float pressa() { return .85f + .75f * rajada(8); }
    @Override protected void novoFilme() { espera = false; }

    /** Quando a carga passa para outra hora: a imagem assenta na fotografia, o filme troca por trás e a hora nova aparece devagar. */
    private void horas(float carga) {
        long t = SystemClock.uptimeMillis(); float d = antes == 0 ? 0 : Math.min(.1f, (t - antes) / 1000f); antes = t;
        int quer = Math.round((1 - Math.max(0, Math.min(1, carga))) * 7);
        if (quer != hora) { foto = Math.min(1, foto + d / 1.2f); if (foto == 1 && !espera) { hora = quer; nome = "c" + hora + ".mp4"; espera = true; troca(); } requestRender(); }
        else if (!espera && foto > 0) { foto = Math.max(0, foto - d / 2.5f); requestRender(); }
        else if (!espera && naFoto != hora) fotografa();
    }
    /** Deitado, cada hora olha a uma altura; vai de uma para a outra sem dar um salto. */
    private float olhar() { olha = olha < 0 ? OLHA[hora] : olha + (OLHA[hora] - olha) * .02f; return olha; }
    @Override public void onDrawFrame(GL10 g) {
        imagem(); float[] l = lugar; horas(l[0]); poeTela();
        float k = LARGO / Math.min(largura, altura), w = largura * k, h = altura * k, z = Math.max(w / L, h / A), x = (w - L * z) * .42f, y = w > h ? -olhar() * A * z : 0;
        GLES20.glUniform4f(u("lugar"), x, y, z, l[1]); GLES20.glUniform1f(u("luz"), l[2]); GLES20.glUniform1f(u("foto"), foto * foto * (3 - 2 * foto));
        GLES20.glUniform1f(u("forte"), forte); GLES20.glUniform1f(u("tempo"), SystemClock.uptimeMillis() % 3600000 / 1000f);
        GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4);
    }
}
