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
    private volatile SurfaceTexture st; private int texturaFilme;
    private volatile boolean chegou, ha;
    private volatile long ultima; private volatile int tentativas; private int seguidas; // quando chegou a última imagem do filme, e quantas vezes já se teve de recomeçar
    private MediaPlayer filme;
    private boolean pronto;

    /** A filmagem de um cenário descarregado chama-se sempre filme.mp4. */
    Filme(Context c, int qual) { this(c, qual, 0); }
    protected String ficheiro(String nome) { return PACOTES[qual].em(getContext(), nome); }
    Filme(Context c, int qual, int video) { this(c, qual, video, 0); }
    Filme(Context c, int qual, int video, int largo) { super(c); this.qual = qual; this.video = video; this.largo = largo; volta = VOLTAS[qual]; }

    @Override protected void pausa() { mao.removeCallbacks(acerta); mao.removeCallbacks(guarda); if (pronto) try { filme.pause(); } catch (IllegalStateException e) { solta(); } }
    @Override protected void toca() { if (visivel) vigia(); if (pronto && visivel) try { filme.start(); vel = 1; saltou = 0; saltos = certos = 0; mao.removeCallbacks(acerta); if (volta > 0) mao.post(acerta); } catch (IllegalStateException e) { solta(); } }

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

    private float lidoEm; private long lido;
    /** O mesmo, para perguntar em cada desenho: só vai ao leitor duas vezes por segundo e conta o resto. */
    protected float segundo() {
        long t = android.os.SystemClock.uptimeMillis();
        if (lido == 0 || t - lido > 500) { try { MediaPlayer f = filme; lidoEm = pronto && f != null ? f.getCurrentPosition() / 1000f : 0; } catch (RuntimeException e) { lidoEm = 0; } lido = t; }
        return volta > 0 ? (lidoEm + (t - lido) / 1000f) % volta : lidoEm;
    }

    // ---------- O filme nunca fica parado ----------
    /** Se o filme devia estar a andar e não chega nenhuma imagem, recomeça com uma superfície nova. */
    private final Runnable guarda = new Runnable() { @Override public void run() {
        if (!visivel) return;
        long parado = android.os.SystemClock.uptimeMillis() - ultima; int n = chegadas; chegadas = 0;
        // a 120 têm de chegar umas 60 em cada meio segundo; se durante quatro segundos vierem menos de 18, mais vale o de 60, liso
        fracas = rapido && n < 18 ? fracas + 1 : 0; if (fracas >= 8) { fracas = 0; cansado[qual] = true; ultima = android.os.SystemClock.uptimeMillis(); android.util.Log.w("Mare", "120 a mais, volta ao de 60"); troca(); mao.postDelayed(this, 500); return; }
        seguidas = parado < 1000 ? seguidas + 1 : 0; if (seguidas > 10) tentativas = 0; // só conta como resolvido depois de andar 5 segundos seguidos
        if (parado > 4000 + 4000L * Math.min(tentativas, 10)) { tentativas++; ultima = android.os.SystemClock.uptimeMillis(); android.util.Log.w("Mare", "filme parado, recomeça"); troca(); }
        // nos cenários com vento, o filme anda à pressa dele
        if (volta == 0 && pronto) { float v = Math.round(pressa() * 20) / 20f; if (v != vel) try { if (filme.isPlaying()) { filme.setPlaybackParams(filme.getPlaybackParams().setSpeed(v)); vel = v; } } catch (RuntimeException e) { /* segue no seu passo */ } }
        mao.postDelayed(this, 500);
    } };
    /** A que velocidade o filme deve andar agora. */
    protected float pressa() { return 1; }
    private void vigia() { ultima = android.os.SystemClock.uptimeMillis(); mao.removeCallbacks(guarda); mao.postDelayed(guarda, 500); }
    /** Fecha o filme e abre-o de novo; enquanto não chega a primeira imagem, fica a última que se viu. */
    protected void troca() { queueEvent(this::superficie); }

    /** Larga o leitor de vídeo quando o sistema precisa de memória; volta a abri-lo sozinho. */
    @Override void solta() { mao.removeCallbacks(acerta); if (filme != null) { filme.release(); filme = null; pronto = false; } }
    @Override void garante() { if (filme == null && st != null) abre(st); }

    protected String nomeFilme() { return "filme.mp4"; }
    /** O filme a 120, se já cá está e o telemóvel o vai mostrar; null para passar o de 60. */
    private String alto() {
        if (cansado[qual] || outra() || ALTAS[qual] == null || !ALTAS[qual].ha(getContext()) || bateria(getContext()) <= .2f || getContext().getSystemService(android.os.PowerManager.class).isPowerSaveMode()) return null;
        String f = ALTAS[qual].em(getContext(), video == 0 ? nomeFilme() : new String[]{"mar", "", "sol", "chuva"}[qual] + (deitada ? "-d" : "") + ".mp4"); return new java.io.File(f).isFile() ? f : null;
    }
    private static final boolean[] cansado = new boolean[NOMES.length]; // o telemóvel não aguentou o de 120 neste cenário: até a aplicação reabrir, passa o de 60
    private volatile int chegadas; private int fracas;
    private volatile boolean rapido; // está a passar o filme de 120
    @Override boolean fino() { return rapido; }
    private void abre(SurfaceTexture s) {
        if (s != st) return; // entretanto já há outra mais nova
        solta();
        String alto = alto(); rapido = alto != null; fracas = 0; ritmo(false);
        String caminho = alto != null ? alto : video == 0 ? ficheiro(nomeFilme()) : null; int dentro = deitada ? largo : video;
        MediaPlayer novo = filme = new MediaPlayer();
        novo.setOnPreparedListener(p -> { if (p == filme) { pronto = true; toca(); } });
        novo.setOnErrorListener((p, a, b) -> { if (p == filme) solta(); return true; }); // fica a imagem que lá está, e «guarda» volta a tentar
        ABRE.execute(() -> {
            try {
                if (caminho != null) novo.setDataSource(caminho);
                else { AssetFileDescriptor f = getResources().openRawResourceFd(dentro); novo.setDataSource(f.getFileDescriptor(), f.getStartOffset(), f.getLength()); f.close(); }
                Surface sup = new Surface(s); novo.setSurface(sup); sup.release();
                novo.setLooping(true); novo.setVolume(0, 0); novo.prepareAsync();
            } catch (Exception e) { mao.post(() -> { if (novo == filme) solta(); }); } // também acontece se entretanto se largou este leitor
        });
    }
    /** Abrir um filme ou um som obriga a falar com o serviço de ficheiros do Android, que às vezes está a dormir e demora muitos segundos. Fora do fio principal, o telemóvel continua a responder. */
    static final java.util.concurrent.ExecutorService ABRE = java.util.concurrent.Executors.newSingleThreadExecutor();

    /** Prepara a textura do vídeo e começa a passá-lo. */
    protected void preparaFilme(int textura) {
        textura(0, GLES11Ext.GL_TEXTURE_EXTERNAL_OES, textura, 0);
        texturaFilme = textura; st = vista = null; ha = chegou = mudou = false; superficie();
    }
    /** Cada filme aberto tem a sua superfície: se o leitor antigo ainda não largou a dele, o novo não fica à espera. Corre no fio do desenho. */
    private void superficie() {
        deitada = largo != 0 && largura > altura; SurfaceTexture posta = null;
        if (mudou) { posta = st; GLES20.glDeleteTextures(1, new int[]{proxima}, 0); } // a anterior nem chegou a mostrar nada
        mudou = vista != null; proxima = texturaFilme;
        if (mudou) { int[] id = new int[1]; GLES20.glGenTextures(1, id, 0); proxima = id[0]; }
        else if (st != null) posta = st;
        SurfaceTexture nova = new SurfaceTexture(proxima), fora = posta; nova.setOnFrameAvailableListener(x -> { if (x == st) { chegadas++; chegou = true; pinta(); } });
        chegou = false; estreia = true; st = nova;
        mao.post(() -> { solta(); if (fora != null) fora.release(); abre(nova); });
    }
    private volatile long pintou; private volatile boolean marcado;
    /** Desenha a imagem que chegou; em calma, espera para desenhar uma em cada duas. */
    private void pinta() {
        long agora = android.os.SystemClock.uptimeMillis(), falta = calma ? pintou + 30 - agora : 0;
        if (falta <= 3) { pintou = agora; requestRender(); } else if (!marcado) { marcado = true; mao.postDelayed(() -> { marcado = false; pintou = android.os.SystemClock.uptimeMillis(); requestRender(); }, falta); }
    }
    private long carimbo; protected float passou; // segundos de filme desde o último desenho
    private SurfaceTexture vista; // a que está à vista
    private int proxima; private boolean mudou; // a superfície nova só toma o lugar da antiga quando tiver uma imagem

    /** Ao virar o telemóvel troca de filmagem, se houver uma para cada lado; o som diz em que ponto ela continua. */
    @Override public void onSurfaceChanged(GL10 g, int w, int h) {
        super.onSurfaceChanged(g, w, h);
        if (largo != 0 && deitada != w > h) { ha = false; superficie(); }
    }

    // Esvazia-se sempre a fila toda. Se chegarem duas imagens antes de um desenho e só se tirar uma, a outra fica lá,
    // as seguintes vão-na substituindo e o Android não volta a avisar: o filme corre, mas a imagem fica parada para sempre.
    /** Traz a imagem mais recente; enquanto não há nenhuma, «ha» fica a 0 e vê-se a fotografia. */
    protected void imagem() {
        passou = 0; GLES20.glActiveTexture(GLES20.GL_TEXTURE0); // o vídeo entra na unidade que estiver ativa
        if (chegou) {
            chegou = false; SurfaceTexture s = st;
            if (mudou) { mudou = false; vista.release(); GLES20.glBindTexture(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, 0); GLES20.glDeleteTextures(1, new int[]{texturaFilme}, 0); texturaFilme = proxima; textura(0, GLES11Ext.GL_TEXTURE_EXTERNAL_OES, texturaFilme, 0); }
            if (estreia) { estreia = false; novoFilme(); }
            vista = s; try { for (int i = 0; i < 6; i++) { long antes = s.getTimestamp(); s.updateTexImage(); if (s.getTimestamp() == antes) break; } s.getTransformMatrix(m); ha = true; long c = s.getTimestamp(), d = c - carimbo; carimbo = c; passou = d > 0 && d < 100_000_000L ? d / 1e9f : 1 / 60f; ultima = android.os.SystemClock.uptimeMillis(); } catch (RuntimeException e) { android.util.Log.w("Mare", "imagem do filme", e); }
        }
        GLES20.glUniform1f(u("ha"), ha ? 1 : 0); GLES20.glUniformMatrix4fv(u("m"), 1, false, m, 0);
    }
    private boolean estreia; // a superfície nova ainda não mostrou nada
    protected boolean ha() { return ha; }
    /** Chegou a primeira imagem do filme que se abriu, mesmo que o anterior nunca tenha chegado a mostrar nenhuma. */
    protected void novoFilme() { }
}
