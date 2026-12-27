package pt.fortyplanner.mare;

import android.content.Context;
import android.content.res.AssetFileDescriptor;
import android.graphics.SurfaceTexture;
import android.media.MediaPlayer;
import android.opengl.GLES11Ext;
import android.opengl.GLES20;
import android.view.Surface;

/** Um cenário feito com uma filmagem que se repete sem corte. O vídeo entra na textura 0. */
abstract class Filme extends Cena {
    private final int video;
    private final float[] m = new float[16];
    private SurfaceTexture st;
    private volatile boolean chegou, ha;
    private MediaPlayer filme;
    private boolean pronto;

    Filme(Context c, int video) { super(c); this.video = video; }

    @Override protected void pausa() { if (pronto) try { filme.pause(); } catch (IllegalStateException e) { solta(); } }
    @Override protected void toca() { if (pronto && visivel) try { filme.start(); } catch (IllegalStateException e) { solta(); } }

    /** Larga o leitor de vídeo quando o sistema precisa de memória; volta a abri-lo sozinho. */
    @Override void solta() { if (filme != null) { filme.release(); filme = null; pronto = false; } }
    @Override void garante() { if (filme == null && st != null) abre(st); }

    private void abre(SurfaceTexture s) {
        solta();
        try {
            filme = new MediaPlayer();
            AssetFileDescriptor f = getResources().openRawResourceFd(video);
            filme.setDataSource(f.getFileDescriptor(), f.getStartOffset(), f.getLength()); f.close();
            Surface sup = new Surface(s); filme.setSurface(sup); sup.release();
            filme.setLooping(true); filme.setVolume(0, 0);
            filme.setOnPreparedListener(p -> { if (p == filme) { pronto = true; toca(); } });
            filme.setOnErrorListener((p, a, b) -> { if (p == filme) solta(); return true; }); // fica a primeira imagem
            filme.prepareAsync();
        } catch (Exception e) { solta(); }
    }

    /** Prepara a textura do vídeo e começa a passá-lo. */
    protected void preparaFilme(int textura) {
        textura(0, GLES11Ext.GL_TEXTURE_EXTERNAL_OES, textura, 0);
        ha = chegou = false;
        SurfaceTexture nova = new SurfaceTexture(textura);
        nova.setOnFrameAvailableListener(x -> { chegou = true; requestRender(); });
        st = nova; mao.post(() -> abre(nova));
    }

    /** Traz a imagem mais recente; enquanto não há nenhuma, «ha» fica a 0 e vê-se a fotografia. */
    protected void imagem() {
        GLES20.glActiveTexture(GLES20.GL_TEXTURE0); // o vídeo entra na unidade que estiver ativa
        if (chegou) { chegou = false; try { st.updateTexImage(); st.getTransformMatrix(m); ha = true; } catch (RuntimeException e) { ha = false; } }
        GLES20.glUniform1f(u("ha"), ha ? 1 : 0); GLES20.glUniformMatrix4fv(u("m"), 1, false, m, 0);
    }
}
