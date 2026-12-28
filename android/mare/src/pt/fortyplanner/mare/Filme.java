package pt.fortyplanner.mare;

import android.content.Context;
import android.content.res.AssetFileDescriptor;
import android.graphics.SurfaceTexture;
import android.media.MediaPlayer;
import android.opengl.GLES11Ext;
import android.opengl.GLES20;
import android.view.Surface;

import javax.microedition.khronos.opengles.GL10;

/** Um cenário feito com uma filmagem que se repete sem corte. O vídeo entra na textura 0. */
abstract class Filme extends Cena {
    private final int video, largo, qual; // largo: a mesma cena filmada para o ecrã deitado, se houver
    private volatile boolean deitada; // a filmagem que está aberta é a larga
    private final float volta; // segundos do filme, se tem de andar a par do som; 0 se não
    private final float[] m = new float[16];
    private SurfaceTexture st;
    private volatile boolean chegou, ha;
    private MediaPlayer filme;
    private boolean pronto;

    /** A filmagem de um cenário descarregado chama-se sempre filme.mp4. */
    Filme(Context c, int qual) { this(c, qual, 0); }
    protected String ficheiro(String nome) { return PACOTES[qual].em(getContext(), nome); }
    Filme(Context c, int qual, int video) { this(c, qual, video, 0); }
    Filme(Context c, int qual, int video, int largo) { super(c); this.qual = qual; this.video = video; this.largo = largo; volta = VOLTAS[qual]; }

    @Override protected void pausa() { mao.removeCallbacks(acerta); if (pronto) try { filme.pause(); } catch (IllegalStateException e) { solta(); } }
    @Override protected void toca() { if (pronto && visivel) try { filme.start(); vel = 1; saltou = 0; saltos = certos = 0; mao.removeCallbacks(acerta); if (volta > 0) mao.post(acerta); } catch (IllegalStateException e) { solta(); } }

    // ---------- As ondas a par do som ----------
    private float vel = 1; private long saltou; private int saltos, certos;
    /** O som manda. Um desacerto grande resolve-se com um salto; um pequeno, com o filme um nada mais depressa ou mais devagar, que não se nota. */
    private final Runnable acerta = new Runnable() { @Override public void run() {
        if (!visivel || !pronto) return;
        try {
            float s = Som.relogio(qual), v = 1;
            if (s >= 0) {
                float falta = (s - filme.getCurrentPosition() / 1000f) % volta; if (falta > volta / 2) falta -= volta; else if (falta < -volta / 2) falta += volta;
                long agora = android.os.SystemClock.uptimeMillis();
                certos = Math.abs(falta) < .3f ? certos + 1 : 0; if (certos > 8) saltos = 0;
                // se o som anda aos soluços, ao fim de quatro saltos deixa-se o filme em paz
                if (Math.abs(falta) > .7f) { if (saltos < 4 && (saltou == 0 || agora - saltou > 6000)) { saltos++; saltou = agora; filme.seekTo((long) (((s + .12f) % volta) * 1000), MediaPlayer.SEEK_CLOSEST); } }
                else if (Math.abs(falta) > .04f) v = 1 + Math.max(-.08f, Math.min(.08f, falta * .4f));
                if (android.util.Log.isLoggable("Mare", android.util.Log.DEBUG)) android.util.Log.d("Mare", "som " + s + " filme " + filme.getCurrentPosition() + " falta " + falta + " vel " + v);
            }
            if (Math.abs(v - vel) > .004f && filme.isPlaying()) { filme.setPlaybackParams(filme.getPlaybackParams().setSpeed(v)); vel = v; }
        } catch (RuntimeException e) { /* o filme segue no seu passo */ }
        mao.postDelayed(this, 800);
    } };
    @Override float momento() { try { return pronto && volta > 0 ? filme.getCurrentPosition() / 1000f : 0; } catch (IllegalStateException e) { return 0; } }

    /** Larga o leitor de vídeo quando o sistema precisa de memória; volta a abri-lo sozinho. */
    @Override void solta() { mao.removeCallbacks(acerta); if (filme != null) { filme.release(); filme = null; pronto = false; } }
    @Override void garante() { if (filme == null && st != null) abre(st); }

    private void abre(SurfaceTexture s) {
        solta();
        try {
            filme = new MediaPlayer();
            if (video == 0) filme.setDataSource(ficheiro("filme.mp4"));
            else { AssetFileDescriptor f = getResources().openRawResourceFd(deitada ? largo : video);
            filme.setDataSource(f.getFileDescriptor(), f.getStartOffset(), f.getLength()); f.close(); }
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
        st = nova; deitada = largo != 0 && largura > altura; mao.post(() -> abre(nova));
    }

    /** Ao virar o telemóvel troca de filmagem, se houver uma para cada lado; o som diz em que ponto ela continua. */
    @Override public void onSurfaceChanged(GL10 g, int w, int h) {
        super.onSurfaceChanged(g, w, h);
        if (largo != 0 && deitada != w > h) { deitada = w > h; ha = chegou = false; mao.post(() -> { solta(); chegou = false; garante(); }); }
    }

    /** Traz a imagem mais recente; enquanto não há nenhuma, «ha» fica a 0 e vê-se a fotografia. */
    protected void imagem() {
        GLES20.glActiveTexture(GLES20.GL_TEXTURE0); // o vídeo entra na unidade que estiver ativa
        if (chegou) { chegou = false; try { st.updateTexImage(); st.getTransformMatrix(m); ha = true; } catch (RuntimeException e) { ha = false; } }
        GLES20.glUniform1f(u("ha"), ha ? 1 : 0); GLES20.glUniformMatrix4fv(u("m"), 1, false, m, 0);
    }
}
