package pt.fortyplanner.mare;

import android.content.Context;
import android.opengl.GLES20;
import android.os.SystemClock;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;

import javax.microedition.khronos.egl.EGLConfig;
import javax.microedition.khronos.opengles.GL10;

/** O emblema do Sporting bate como um coração: tantas vezes por minuto quanta é a percentagem da bateria. 100 com ela cheia, 50 a meio. */
final class Sporting extends Cena {
    static final int CENA = 14;
    /** Batidas por minuto com esta carga. Abaixo dos 5% fica em 5, para ainda se ver que está vivo. */
    static int ritmo(float carga) { return Math.max(5, Math.min(100, Math.round(carga * 100))); }
    /** Segundos do primeiro ao segundo som de cada batida: num coração, quase não muda quando ele abranda. */
    private static float entre(float porMinuto) { return Math.min(.36f, .19f + .15f * 60 / porMinuto); }

    private static final int TAXA = 48000;
    private static short[] som(Context c, int qual) throws IOException {
        try (InputStream i = c.getResources().openRawResource(qual)) { byte[] b = i.readAllBytes(); short[] s = new short[b.length / 2]; ByteBuffer.wrap(b).order(ByteOrder.LITTLE_ENDIAN).asShortBuffer().get(s); return s; }
    }
    /** Cerca de vinte segundos de coração a este ritmo, com um número certo de batidas para a volta não ter emenda: a imagem conta-as pela posição do som. */
    static File gravacao(Context c, int porMinuto) throws IOException {
        File f = new File(c.getCacheDir(), "coracao.wav"), novo = new File(c.getCacheDir(), "coracao-novo.wav"); short[] um = som(c, R.raw.scp_um), dois = som(c, R.raw.scp_dois);
        int n = Math.max(2, Math.round(porMinuto / 3f)), total = (int) Math.round(n * 60.0 / porMinuto * TAXA); float[] o = new float[total * 2];
        for (int k = 0; k < n; k++) for (int j = 0; j < 2; j++) {
            short[] s = j == 0 ? um : dois; int de = (int) Math.round((k * 60.0 / porMinuto + j * entre(porMinuto)) * TAXA) * 2; float q = 1 + .05f * (float) Math.sin(2 * Math.PI * k / n * Math.max(1, n / 4) + j * 2); // nenhum coração bate sempre igual
            for (int i = 0; i < s.length; i++) o[(de + i) % o.length] += s[i] * q;
        }
        ByteBuffer b = ByteBuffer.allocate(44 + o.length * 2).order(ByteOrder.LITTLE_ENDIAN);
        b.put("RIFF".getBytes()).putInt(36 + o.length * 2).put("WAVEfmt ".getBytes()).putInt(16).putShort((short) 1).putShort((short) 2).putInt(TAXA).putInt(TAXA * 4).putShort((short) 4).putShort((short) 16).put("data".getBytes()).putInt(o.length * 2);
        for (float x : o) b.putShort((short) Math.max(-32767, Math.min(32767, x)));
        try (FileOutputStream w = new FileOutputStream(novo)) { w.write(b.array()); }
        if (!novo.renameTo(f)) throw new IOException("sem espaço"); return f;
    }
    /** Um aperto: sobe em 70 milésimos e solta-se devagar. */
    static float aperto(float s) { return s <= 0 ? 0 : s / .07f * (float) Math.exp(1 - s / .07f); }

    private final int[] tex = new int[2];
    private volatile float[] lugar = {636, 760, 560, 1, 9999}; // centro, meia altura, carga e onde começam as palavras
    private float fase; private long visto, tocou; // fase: batidas dadas, contando as partes; tocou: quando se sentiu a última na mão

    Sporting(Context c) { super(c); }

    @Override float[] alvo(float alto, float repouso, float topo, float carga, boolean aberta) {
        // o mais largo que cabe entre as horas e as palavras, com folga para crescer em cada batida; o desenho ocupa 93% da altura da textura
        if (!aberta) { float fim = Math.min(repouso, topo), h = Math.min(870, (fim - 116) / 2 / .95f); return new float[]{636, 104 + (fim - 116) / 2, h, carga, fim}; }
        float livre = topo - 150, h = Math.max(330, Math.min(560, livre / 2 - 20)); // com uma lista aberta, sobe para o espaço livre
        return new float[]{636, Math.min(150 + livre / 2, topo - 40 - h), h, carga, topo};
    }
    @Override float[] deitado(float largo, float carga) { return new float[]{largo / 2 - 640, 632, 610, carga, 9999}; }
    @Override float[] fechadura(float alto, float carga) { return new float[]{636, alto * .5f, 800, carga, 9999}; }
    @Override void estado(float[] e) { lugar = e.clone(); requestRender(); }
    @Override float[] chega(float[] a) { return new float[]{a[0], a[1] + 30, a[2] * .9f, a[3] * .3f, a[4]}; }
    @Override float fundo() { return lugar[1] + lugar[2]; }
    @Override boolean fino() { return true; }
    @Override boolean vibra() { return true; }
    @Override String[] frases() { return new String[]{"do emblema", "Ouvir o coração", "Calar o coração", "Toca no emblema para o ouvires bater"}; }

    /** Sem os 120, e sempre no ecrã bloqueado, desenha-se a passo certo. Desenhar sem parar deixava o ecrã bloqueado a disputar o telemóvel com o ecrã inicial no momento de desbloquear. */
    private final Runnable pulsa = new Runnable() { @Override public void run() { if (!visivel) return; if (!fina) requestRender(); mao.postDelayed(this, 16); } };
    @Override protected void toca() { mao.removeCallbacks(pulsa); mao.post(pulsa); }
    @Override protected void pausa() { mao.removeCallbacks(pulsa); }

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
        float s = Som.relogio(CENA); boolean soa = s >= 0; float bpm = soa ? Som.parte() : ritmo(carga), cada = 60 / bpm, segundo = entre(bpm);
        float antes = fase % 1 * cada; fase = (fase + d / cada) % 3600;
        // o som diz onde vai só de vez em quando e aos saltos: acerta-se por ele devagar, para o movimento sair liso
        boolean salto = false; if (soa) { float erro = s / cada - fase; erro -= Math.round(erro); salto = Math.abs(erro) > .15f; fase = (fase + 3600 + (salto ? erro : erro * Math.min(1, d * 5))) % 3600; }
        float ha = fase % 1 * cada, tamanho = .55f + .45f * carga;
        float a = (aperto(ha) + aperto(ha + cada) + .5f * aperto(ha - segundo) + .5f * aperto(ha + cada - segundo)) * tamanho;
        if (soa && !salto) { if (antes - ha > cada / 2 && t - tocou > cada * 500) { tocou = t; bate(.95f * tamanho); } else if (passou(antes, ha, segundo)) bate(.5f * tamanho); }
        poeTela(); GLES20.glUniform1f(u("forte"), forte); GLES20.glUniform1f(u("palavras"), l[4]);
        GLES20.glUniform4f(u("lugar"), l[0], l[1], l[2], carga); GLES20.glUniform4f(u("bate"), a, ha, ha + cada, tamanho);
        GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4); if (fina) requestRender();
    }
}
