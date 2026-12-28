package pt.fortyplanner.mare;

import android.content.Context;
import android.opengl.GLES20;

import javax.microedition.khronos.egl.EGLConfig;
import javax.microedition.khronos.opengles.GL10;
import java.util.Calendar;

/** O mar filmado de cima. «sobe» diz quanto a água recuou; a luz é a da hora. */
final class Mar extends Filme {
    /** Medidas do vídeo; a espuma nunca passa de ESPUMA (em pontos de um ecrã com 1272 de largura). */
    private static final float ESPUMA = 1945;

    private final int[] tex = new int[5];
    private volatile float sobe, topo = 9999; // recuo da água e onde começam as palavras
    private volatile float[] luz = Luz.DIA;

    Mar(Context c) { super(c, 0, R.raw.mar, R.raw.mar_deitado); }

    // ---------- Maré ----------
    private static final float VAZIA = .36f;
    /** Com a bateria cheia a água chega às palavras; vazia, fica só um fio de espuma em cima. Recua mais quando a lista precisa de areia. */
    @Override float[] alvo(float alto, float repouso, float topo, float carga, boolean aberta) {
        float cheia = Math.max(0, (ESPUMA + 30 - repouso) / ECRA), bateria = cheia + (VAZIA - cheia) * (1 - carga);
        return new float[]{Math.max(bateria, Math.min(.62f, (ESPUMA + 30 - topo) / ECRA)), Math.min(repouso, topo)};
    }
    /** Deitado, uma filmagem mais larga: cheia vê-se o mar a rebentar em baixo; vazia, a espuma em cima e a areia. */
    @Override float[] deitado(float largo, float carga) { return new float[]{VAZIA * (1 - carga), largo - 1272}; }
    @Override float[] fechadura(float alto, float carga) { return new float[]{alvo(alto, alto - 420, alto - 420, carga, false)[0], 9999}; }
    @Override void estado(float[] e) { sobe = e[0]; topo = e[1]; requestRender(); }
    /** Ao acender, a água chega: vem de mais longe e assenta onde a bateria manda. */
    @Override float[] chega(float[] a) { return new float[]{Math.min(.62f, a[0] + .10f), a[1]}; }
    @Override float fundo() { return 1700 - sobe * ECRA; }
    @Override boolean claro(float[] a) { return a[0] > .33f && luz[0] > .5f; }
    @Override void luz(Calendar c) { luz = Luz.agora(c).v; requestRender(); }
    @Override String[] frases() { return new String[]{"da espuma", "Ouvir o mar", "Calar o mar", "Toca no mar para o ouvires"}; }

    @Override public void onSurfaceCreated(GL10 g, EGLConfig cfg) {
        compila(programa(R.raw.mar_luz)); GLES20.glGenTextures(5, tex, 0);
        textura(1, GLES20.GL_TEXTURE_2D, tex[1], R.raw.areia); textura(2, GLES20.GL_TEXTURE_2D, tex[2], R.raw.primeiro); textura(3, GLES20.GL_TEXTURE_2D, tex[3], R.raw.mar_primeiro_deitado); textura(4, GLES20.GL_TEXTURE_2D, tex[4], R.raw.areia_base); baseDeitada = false;
        String[] n = {"filme", "areia", "primeiro", "primeiro_deitado", "base"};
        for (int i = 0; i < 5; i++) GLES20.glUniform1i(GLES20.glGetUniformLocation(prog, n[i]), i);
        preparaFilme(tex[0]);
    }

    private boolean baseDeitada; // a areia que está na textura é a da filmagem larga
    private float antes = -1;
    /** As ondas que caem em cada volta do filme (mar() em som.py) sentem-se na mão. */
    private void ondas() {
        float s = Som.relogio(0), t = s < 0 ? -1 : s % VOLTAS[0]; if (t >= 0 && antes >= 0) { if (passou(antes, t, .45f)) rola(.55f); else if (passou(antes, t, 7)) rola(1); } antes = t;
    }
    @Override boolean vibra() { return true; }
    @Override public void onDrawFrame(GL10 g) {
        if (baseDeitada != largura > altura) { baseDeitada = !baseDeitada; textura(4, GLES20.GL_TEXTURE_2D, tex[4], baseDeitada ? R.raw.areia_base_deitada : R.raw.areia_base); }
        imagem(); ondas();
        float[] l = luz;
        GLES20.glUniform1f(u("sobe"), largura > altura ? Math.min(1340, 50 + sobe * 3050) : sobe * ECRA); GLES20.glUniform1f(u("topo"), topo); poeTela();
        GLES20.glUniform3f(u("ca"), l[0], l[1], l[2]); GLES20.glUniform3f(u("cm"), l[3], l[4], l[5]); GLES20.glUniform3f(u("cf"), l[6], l[7], l[8]); GLES20.glUniform1f(u("k"), l[9]); GLES20.glUniform1f(u("vivo"), hdr ? 1 : 0); GLES20.glUniform1f(u("forte"), forte);
        GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4);
    }
}
