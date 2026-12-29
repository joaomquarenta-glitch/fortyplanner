package pt.fortyplanner.plateia;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.PictureInPictureParams;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.content.res.Configuration;
import android.database.Cursor;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.media.AudioDeviceCallback;
import android.media.AudioDeviceInfo;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.Parcelable;
import android.provider.OpenableColumns;
import android.util.Rational;
import android.view.GestureDetector;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.ScaleGestureDetector;
import android.view.Surface;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.view.inputmethod.EditorInfo;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.ScrollView;
import android.widget.TextView;
import android.window.OnBackInvokedDispatcher;

import androidx.annotation.OptIn;
import androidx.media3.common.AudioAttributes;
import androidx.media3.common.C;
import androidx.media3.common.ColorInfo;
import androidx.media3.common.Format;
import androidx.media3.common.MediaItem;
import androidx.media3.common.MediaMetadata;
import androidx.media3.common.MimeTypes;
import androidx.media3.common.PlaybackException;
import androidx.media3.common.Player;
import androidx.media3.common.TrackSelectionOverride;
import androidx.media3.common.Tracks;
import androidx.media3.common.VideoSize;
import androidx.media3.common.audio.AudioProcessor;
import androidx.media3.common.text.Cue;
import androidx.media3.common.text.CueGroup;
import androidx.media3.common.util.UnstableApi;
import androidx.media3.datasource.DefaultDataSource;
import androidx.media3.datasource.DefaultHttpDataSource;
import androidx.media3.datasource.HttpDataSource;
import androidx.media3.exoplayer.DecoderCounters;
import androidx.media3.exoplayer.DefaultLoadControl;
import androidx.media3.exoplayer.DefaultRenderersFactory;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.exoplayer.audio.AudioSink;
import androidx.media3.exoplayer.audio.DefaultAudioSink;
import androidx.media3.exoplayer.audio.ForwardingAudioSink;
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory;
import androidx.media3.exoplayer.trackselection.DefaultTrackSelector;
import androidx.media3.exoplayer.upstream.DefaultLoadErrorHandlingPolicy;
import androidx.media3.extractor.DefaultExtractorsFactory;
import androidx.media3.session.MediaSession;
import androidx.media3.ui.CaptionStyleCompat;
import androidx.media3.ui.SubtitleView;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** O leitor: abre o que o Stremio lhe entrega e devolve-lhe o sítio onde se parou. */
@OptIn(markerClass = UnstableApi.class)
public final class Sala extends Activity implements Player.Listener {
    private static final int ABRE_LEGENDA = 7;
    private Gosto g; private ExoPlayer player; private DefaultTrackSelector pistas; private MediaSession sessao; private final Processador mesa = new Processador(); private volatile long atrasoUs;
    private Tela tela; private SubtitleView letras; private Dizer dizer; private LinearLayout meio; private FrameLayout raiz, capa, folha; private LinearLayout pecas; private boolean estreito; private LinearLayout folhaDentro; private TextView titulo, sub, agora, total, aviso, rotOriginal, rotFiltros; private ImageView toca, bCompara; private Ui.Regua barra; private ProgressBar roda; private LinearLayout falhou; private TextView porque, razao, bolha, salto; private Cartaz cartazV; private Cartaz.Medidor medidor;
    private final Handler h = new Handler(Looper.getMainLooper()); private final ExecutorService fora = Executors.newCachedThreadPool();
    private Vigia vigia; private Som som; private Uri uri; private String nome, chave, arquivo; private boolean devolve, tratado, compara, lento, semRede, naoDa, mexeBarra, acabou, aVista = true, janelinha, escolhiLegenda, cartaz; private float corte = .5f, fps; private long mudouEm; private int modo;
    private List<Legendas.Fala> falas; private List<Legendas.Achada> achadas = new ArrayList<>(); private Legendas.Achada posta, reserva, traduzida; private int tradVez; private boolean soReserva; private volatile long aqui; private String tradEstado = ""; private List<Legendas.Achada> doStremio = new ArrayList<>(); private float acerto; private Object mostradas; private String procuraEstado = ""; private int procuraVez; private Runnable refaz; private boolean tocava;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b); g = new Gosto(this); Ui.cores(Ui.emRelevo(g), false); modo = g.modo(); getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); getWindow().setDecorFitsSystemWindows(false);
        monta(); setContentView(raiz); imersa();
        getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::recua);
        vigia = new Vigia(this, this::vigiou); som = Som.agora(this, g); atrasoUs = (long) g.quanto(som.atraso()) * 1000; mesa.poe(som.afina(g));
        faz(); getSystemService(AudioManager.class).registerAudioDeviceCallback(saidas, h); abre(getIntent(), b == null ? -1 : b.getLong("em", -1));
    }
    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); guarda(); setIntent(i); abre(i, -1); }
    @Override protected void onSaveInstanceState(Bundle b) { super.onSaveInstanceState(b); if (player != null) b.putLong("em", player.getCurrentPosition()); }
    @Override protected void onStart() { super.onStart(); Ui.cores(Ui.emRelevo(g), false); vigia.comeca(); if (tocava && player != null) { tocava = false; player.play(); } }
    @Override protected void onStop() { super.onStop(); guarda(); vigia.para(); if (player != null) { tocava = player.isPlaying() && !isFinishing() && !janelinha; player.pause(); } }
    @Override protected void onDestroy() {
        getSystemService(AudioManager.class).unregisterAudioDeviceCallback(saidas); h.removeCallbacksAndMessages(null); fora.shutdownNow();
        if (sessao != null) sessao.release(); if (player != null) { player.removeListener(this); player.release(); player = null; } tela.fecha(); if (modo == Gosto.MAXIMO && isFinishing()) g.poe("modo", Gosto.EQUILIBRIO); super.onDestroy();
    }
    @Override public void onWindowFocusChanged(boolean f) { super.onWindowFocusChanged(f); if (f) imersa(); }
    private void imersa() { WindowInsetsController w = getWindow().getInsetsController(); if (w != null) { w.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE); w.hide(WindowInsets.Type.systemBars()); } }
    private void recua() { if (folha.getVisibility() == View.VISIBLE) fechaFolha(); else if (compara) compara(false); else sai(); }

    // ---- o leitor ----
    private void faz() {
        DefaultRenderersFactory r = new DefaultRenderersFactory(this) {
            @Override protected AudioSink buildAudioSink(Context c, boolean f, boolean v) {
                // Sem contexto, o Android não tenta entregar o som comprimido à saída: passa tudo pela mesa.
                @SuppressWarnings("deprecation") DefaultAudioSink s = new DefaultAudioSink.Builder().setAudioProcessors(new AudioProcessor[]{mesa}).build();
                return new ForwardingAudioSink(s) { @Override public long getCurrentPositionUs(boolean fim) { long p = super.getCurrentPositionUs(fim); return p == AudioSink.CURRENT_POSITION_NOT_SET ? p : p - atrasoUs; } };
            }
        };
        r.setExtensionRendererMode(DefaultRenderersFactory.EXTENSION_RENDERER_MODE_PREFER).setEnableDecoderFallback(true);
        pistas = new DefaultTrackSelector(this); pistas.setParameters(pistas.buildUponParameters().setConstrainAudioChannelCountToDeviceCapabilities(false).setIgnoredTextSelectionFlags(C.SELECTION_FLAG_DEFAULT).setExceedRendererCapabilitiesIfNecessary(true));
        player = new ExoPlayer.Builder(this, r).setTrackSelector(pistas).setSeekBackIncrementMs(10_000).setSeekForwardIncrementMs(10_000).setHandleAudioBecomingNoisy(true).setWakeMode(C.WAKE_MODE_NETWORK)
            .setLoadControl(new DefaultLoadControl.Builder().setBufferDurationsMs(30_000, 120_000, 1_500, 4_000).setTargetBufferBytes(160 << 20).setPrioritizeTimeOverSizeThresholds(false).setBackBuffer(12_000, true).build())
            .setAudioAttributes(new AudioAttributes.Builder().setUsage(C.USAGE_MEDIA).setContentType(C.AUDIO_CONTENT_TYPE_MOVIE).setSpatializationBehavior(C.SPATIALIZATION_BEHAVIOR_NEVER).build(), true).build();
        player.addListener(this); player.setVideoChangeFrameRateStrategy(g.liga("ecra") ? C.VIDEO_CHANGE_FRAME_RATE_STRATEGY_ONLY_IF_SEAMLESS : C.VIDEO_CHANGE_FRAME_RATE_STRATEGY_OFF); // o ecrã só se escolhe em decide(), quando já se sabe que filme é
        sessao = new MediaSession.Builder(this, player).setId("sala" + System.identityHashCode(this)).build(); // é por aqui que os toques nos auscultadores mandam no filme
    }
    /** O filme vem do Stremio, que o serve dentro do próprio telemóvel. */
    private static boolean doTelemovel(Uri u) { String a = u == null ? null : u.getHost(); return a != null && (a.equals("127.0.0.1") || a.equalsIgnoreCase("localhost")); }
    /** O Stremio também se anuncia por https, num nome da internet que aponta para o próprio telemóvel. Vai-se direto, sem depender desse nome. */
    static Uri local(Uri u) { String a = u.getHost(); return a != null && a.startsWith("127-0-0-1.") && u.getPort() == 12470 ? u.buildUpon().scheme("http").encodedAuthority("127.0.0.1:11470").build() : u; }
    /** O servidor do Stremio pode demorar a acordar: insiste de 2 em 2 segundos, durante cerca de 1 minuto. */
    private static final DefaultLoadErrorHandlingPolicy ESPERA = new DefaultLoadErrorHandlingPolicy(30) { @Override public long getRetryDelayMsFor(LoadErrorInfo e) { long d = super.getRetryDelayMsFor(e); return d == C.TIME_UNSET ? d : 2000; } };
    /** O motivo, para se perceber o que falhou. Nunca mostra a morada inteira, que pode trazer chaves. */
    private String motivo(PlaybackException x) {
        Throwable y = x; while (y.getCause() != null && y.getCause() != y) y = y.getCause(); String c = y.getMessage(), m = c == null ? "" : c.toLowerCase(Locale.ROOT), q;
        if (m.contains("refused") || y instanceof java.net.ConnectException) q = "ligação recusada"; else if (y instanceof java.net.SocketTimeoutException) q = "sem resposta a tempo"; else if (y instanceof java.net.UnknownHostException) q = "morada não encontrada"; else if (y instanceof javax.net.ssl.SSLException || y instanceof java.security.GeneralSecurityException) q = "certificado recusado"; else if (y instanceof java.io.FileNotFoundException) q = "ficheiro não encontrado"; else if (y instanceof SecurityException) q = "sem autorização para abrir o ficheiro"; else if (m.contains("reset") || y instanceof java.io.EOFException) q = "ligação cortada"; else q = y.getClass().getSimpleName();
        String a = uri == null ? "" : uri.getHost() == null ? "" + uri.getScheme() : uri.getHost() + (uri.getPort() > 0 ? ":" + uri.getPort() : ""); return "Motivo: " + q + ", " + a + ", código " + x.errorCode;
    }
    private void abre(Intent i, long em) {
        uri = i.getData(); if (uri == null) { finish(); return; } uri = local(uri);
        Bundle x = i.getExtras() == null ? new Bundle() : i.getExtras(); devolve = x.getBoolean("return_result", false); String t = null; Object o = x.get("title"); if (o == null) o = x.get(Intent.EXTRA_TITLE); if (o instanceof CharSequence) t = o.toString().trim();
        nome = t == null || t.isEmpty() ? null : t; arquivo = null; chave = nome != null ? "t:" + Legendas.raso(nome) + (Legendas.soTemporada(nome) ? "." + ("" + uri.getPath()).hashCode() : "") : "u:" + uri.buildUpon().clearQuery().build().toString().hashCode() + "." + uri.toString().length();
        soReserva = acabou = escolhiLegenda = lento = semRede = cartaz = false; falas = null; posta = reserva = traduzida = null; tradVez++; tradEstado = ""; achadas = new ArrayList<>(); doStremio = new ArrayList<>(); acerto = 0; fps = 0; procuraEstado = ""; procuraVez++; mostradas = null; poeCues(Collections.emptyList()); erro(false);
        titulo.setText(nome != null ? nome : "ficheiro".equals(uri.getScheme()) ? uri.getLastPathSegment() : "Filme"); sub.setText(""); sub.setVisibility(View.GONE);
        DefaultHttpDataSource.Factory web = new DefaultHttpDataSource.Factory().setAllowCrossProtocolRedirects(true).setConnectTimeoutMs(20_000).setReadTimeoutMs(60_000); Map<String, String> cab = new HashMap<>(); String[] hs = x.getStringArray("headers"); // aos pares, como no MX Player
        if (hs != null) for (int k = 0; k + 1 < hs.length; k += 2) { if (hs[k].equalsIgnoreCase("User-Agent")) web.setUserAgent(hs[k + 1]); else cab.put(hs[k], hs[k + 1]); } web.setDefaultRequestProperties(cab);
        DefaultMediaSourceFactory f = new DefaultMediaSourceFactory(new DefaultDataSource.Factory(this, web), new DefaultExtractorsFactory().setConstantBitrateSeekingEnabled(true).setTsExtractorTimestampSearchBytes(1500 * 188)).setLoadErrorHandlingPolicy(doTelemovel(uri) ? ESPERA : new DefaultLoadErrorHandlingPolicy(8));
        MediaItem.Builder m = new MediaItem.Builder().setUri(uri).setMediaMetadata(new MediaMetadata.Builder().setTitle(nome == null ? "Plateia" : nome).build()); String tipo = i.getType(); if (tipo != null) { String q = tipo.toLowerCase(Locale.ROOT); if (q.contains("mpegurl")) m.setMimeType(MimeTypes.APPLICATION_M3U8); else if (q.contains("dash")) m.setMimeType(MimeTypes.APPLICATION_MPD); }
        long pedida = 0; Object p = x.get("position"); if (p instanceof Number) pedida = ((Number) p).longValue(); long minha = g.ficou(chave), vai = em >= 0 ? em : pedida > 0 ? pedida : minha > 30_000 ? minha : 0;
        player.setMediaSource(f.createMediaSource(m.build()), vai); player.prepare(); player.play(); cartazV.limpa(titulo.getText().toString()); cartazV.carregar(); some2();
        if (em < 0 && vai > 30_000) diz("Continuas em " + Ui.horas(vai), "Do princípio", () -> player.seekTo(0));
        Parcelable[] subs = x.getParcelableArray("subs"); if (subs != null && subs.length > 0) deFora(subs, x.getStringArray("subs.name"), x.getParcelableArray("subs.enable"));
        dequem();
    }
    /** O nome verdadeiro do ficheiro, quando o Stremio não o diz. */
    private void dequem() {
        int vez = ++vezFilme; Uri u = uri; String t = nome;
        fora.execute(() -> {
            String ficheiro = null; String[] pac = {null};
            try {
                if (ContentResolver.SCHEME_CONTENT.equals(u.getScheme())) try (Cursor c = getContentResolver().query(u, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) { if (c != null && c.moveToFirst()) ficheiro = c.getString(0); }
                else if (u.getPort() == 11470 && u.getPathSegments().size() >= 2) ficheiro = doStremio(u, vez, pac);
            } catch (Exception x) { /* fica o nome que houver */ }
            String l = u.getLastPathSegment(); if ((ficheiro == null || ficheiro.isEmpty()) && l != null && l.matches(".*\\.[A-Za-z0-9]{2,4}$")) ficheiro = l; String f = ficheiro != null && ficheiro.isEmpty() ? null : ficheiro;
            h.post(() -> { if (vez != vezFilme || player == null) return; arquivo = f; String todo = Legendas.junta(t, f, pac[0]); if (todo != null && !todo.equals(t)) { Legendas.Nome n = Legendas.nome(todo); nome = todo; titulo.setText(n.titulo.isEmpty() ? todo : n.eSerie() ? n.titulo + ", temporada " + n.serie + ", episódio " + n.episodio : n.ano > 0 ? n.titulo + " (" + n.ano + ")" : n.titulo); } cartaz = true; talvezProcure(); cartazV.limpa(titulo.getText().toString()); if (cartazV.aCarregar()) cartazV.carregar(); if (nome != null) veste(vez, nome); });
        });
    }
    private static final java.util.regex.Pattern VIDEO = java.util.regex.Pattern.compile("(?i).*\\.(mkv|mp4|avi|m4v|ts|webm|mov)$");
    /** O nome do ficheiro que está a tocar. A morada do Stremio traz um número, o próprio nome do ficheiro, ou -1 («escolhe tu»). Em «pacote» fica o nome da coleção inteira, que diz a temporada mas não o episódio.
     *  O Stremio só sabe isto depois de acordar: pergunta-se até ele responder, durante cerca de meio minuto. */
    private String doStremio(Uri u, int vez, String[] pacote) throws Exception {
        List<String> q = u.getPathSegments(); String base = "http://" + u.getHost() + ":11470/" + q.get(0) + "/", qual = q.get(1), f = VIDEO.matcher(u.getLastPathSegment()).matches() ? u.getLastPathSegment() : null;
        for (int k = 0; k < 20 && vez == vezFilme; k++) {
            if (k > 0) Thread.sleep(1500);
            try {
                JSONObject j = new JSONObject(Legendas.pede(base + Uri.encode(qual) + "/stats.json")); pacote[0] = j.optString("name").isEmpty() ? null : j.optString("name"); org.json.JSONArray l = j.optJSONArray("files"); if (f == null && !j.optString("streamName").isEmpty()) f = j.optString("streamName");
                if (f == null && qual.equals("-1")) f = destino(u);
                if (f == null && l != null) { int so = -1, n = 0; for (int i = 0; i < l.length(); i++) if (VIDEO.matcher(l.getJSONObject(i).optString("name")).matches()) { so = i; n++; } if (n == 1) f = l.getJSONObject(so).optString("name"); }
                if (f == null) { if (l == null || l.length() == 0 || k < 4) continue; return null; }
                if (l != null) for (int i = 0; i < l.length(); i++) { JSONObject x = l.getJSONObject(i); String c = x.optString("path"); int b = c.lastIndexOf('/'); if (f.equals(x.optString("name")) && b > 0) { String pasta = c.substring(c.lastIndexOf('/', b - 1) + 1, b); if (Legendas.temporada(pasta) >= 0 && Legendas.temporada(pacote[0]) < 0) pacote[0] = Legendas.serie(pasta).isEmpty() ? (pacote[0] == null ? "" : Legendas.nome(pacote[0]).titulo) + " " + pasta : pasta; } }
                return f;
            } catch (java.net.ConnectException | java.net.SocketTimeoutException | org.json.JSONException x) { if (f != null && k >= 2) return f; /* ainda não acordou, ou ainda não conhece o conteúdo */ }
        }
        return f;
    }
    /** Com «external», o servidor responde com a morada que leva o nome do ficheiro que ele próprio escolheu. */
    private static String destino(Uri u) {
        java.net.HttpURLConnection c = null;
        try { c = (java.net.HttpURLConnection) new java.net.URL(u.buildUpon().appendQueryParameter("external", "1").build().toString()).openConnection(); c.setInstanceFollowRedirects(false); c.setConnectTimeout(8000); c.setReadTimeout(20_000); if (c.getResponseCode() / 100 != 3) return null; String l = c.getHeaderField("Location"), f = l == null ? null : Uri.parse(l).getLastPathSegment(); return f != null && VIDEO.matcher(f).matches() ? f : null; }
        catch (java.io.IOException x) { return null; } finally { if (c != null) c.disconnect(); }
    }
    private void veste(int vez, String s) {
        fora.execute(() -> { try { Cartaz.Dados d = Cartaz.busca(Legendas.nome(s)); if (d != null) h.post(() -> { if (vez == vezFilme && player != null) cartazV.poe(d); }); } catch (Exception x) { /* fica só o nome */ } });
    }
    private volatile int vezFilme;
    @Override public void onRenderedFirstFrame() { estado(); if (cartazV.aCarregar()) cartazV.sai(); }
    private final Runnable descansa = () -> { if (player == null || player.getPlayWhenReady() || player.getPlaybackState() != Player.STATE_READY || folha.getVisibility() == View.VISIBLE || falhou.getVisibility() == View.VISIBLE || janelinha || mexeBarra || compara) return; long f = player.getDuration() - player.getCurrentPosition(); some(); cartazV.pausa(player.getDuration() <= 0 ? "" : (Math.round(f / 60000.0) <= 1 ? "Falta " : "Faltam ") + falta(f) + ". Acaba às " + new java.text.SimpleDateFormat("HH:mm", Ui.PT).format(new java.util.Date(System.currentTimeMillis() + f))); };
    static String falta(long ms) { long m = Math.max(1, Math.round(ms / 60000.0)); return m < 60 ? m + " min" : m / 60 + " h" + (m % 60 == 0 ? "" : " " + m % 60 + " min"); }
    private void guarda() {
        if (player == null || chave == null) return; long t = player.getCurrentPosition(), d = player.getDuration(); if (acabou || d > 0 && t > d * .95) g.ficou(chave, 0); else if (t > 30_000) g.ficou(chave, t);
        Intent r = new Intent("com.mxtech.intent.result.VIEW", uri); r.putExtra("position", (int) t); if (d > 0) r.putExtra("duration", (int) d); r.putExtra("end_by", acabou ? "playback_completion" : "user"); setResult(RESULT_OK, r);
        DecoderCounters c = player.getVideoDecoderCounters(); if (c != null && c.renderedOutputBufferCount > 200) { c.ensureUpdated(); g.p.edit().putInt("ult:perdidas", c.droppedBufferCount).putInt("ult:imagens", c.renderedOutputBufferCount + c.droppedBufferCount).apply(); }
    }
    private void sai() { guarda(); finish(); }

    @Override public void onPlaybackStateChanged(int e) {
        roda.setVisibility(e == Player.STATE_BUFFERING ? View.VISIBLE : View.GONE); if (e == Player.STATE_READY) erro(false);
        if (e == Player.STATE_ENDED) { acabou = true; sai(); } toca.setVisibility(e == Player.STATE_BUFFERING ? View.INVISIBLE : View.VISIBLE);
    }
    @Override public void onIsPlayingChanged(boolean t) { boolean q = player.getPlayWhenReady(); toca.setImageResource(q ? R.drawable.i_pausa : R.drawable.i_toca); toca.setContentDescription(q ? "Pausa" : "Continuar"); h.removeCallbacks(bate); h.post(bate); janelas(); if (t) esconde(); }
    @Override public void onPlayWhenReadyChanged(boolean t, int r) { onIsPlayingChanged(player.isPlaying()); h.removeCallbacks(descansa); if (t) { if (!cartazV.aCarregar()) cartazV.sai(); } else if (!janelinha) { mostra(false); h.postDelayed(descansa, 9000 * CALMA); } }
    @Override public void onVideoSizeChanged(VideoSize v) {
        if (v.width == 0) return; tela.tamanho(v.width, v.height, v.pixelWidthHeightRatio); int q = v.height > v.width * v.pixelWidthHeightRatio * 1.05f ? ActivityInfo.SCREEN_ORIENTATION_SENSOR_PORTRAIT : ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE; if (getRequestedOrientation() != q) setRequestedOrientation(q); decide(); janelas();
    }
    @Override public void onTracksChanged(Tracks t) { decide(); talvezProcure(); if (refaz != null && folha.getVisibility() == View.VISIBLE) refaz.run(); }
    @Override public void onCues(CueGroup c) { if (falas == null) poeCues(c.cues); }
    private long tentei;
    @Override public void onPlayerError(PlaybackException x) {
        guarda(); // uma falha solta do descodificador ou da saída de som resolve-se começando de novo no mesmo sítio, sem incomodar
        if ((x.errorCode < 2000 || x.errorCode >= 4000 && x.errorCode < 6000) && System.currentTimeMillis() - tentei > 60_000) { tentei = System.currentTimeMillis(); android.util.Log.w("Plateia", "recomeça", x); player.prepare(); return; } Throwable y = x; while (y.getCause() != null && !(y instanceof HttpDataSource.InvalidResponseCodeException)) y = y.getCause(); int n = x.errorCode; String s;
        if (y instanceof HttpDataSource.InvalidResponseCodeException) s = "O sítio de onde vem o filme respondeu com o erro " + ((HttpDataSource.InvalidResponseCodeException) y).responseCode + ". Volta ao Stremio e escolhe outra fonte.";
        else if (n >= 2000 && n < 3000) s = doTelemovel(uri) ? "O Stremio não está a entregar o filme. Volta a ele, espera uns segundos e põe-no a tocar outra vez." : "Não consegui chegar ao sítio de onde vem o filme. Confirma a internet ou escolhe outra fonte no Stremio."; else if (n >= 3000 && n < 4000) s = "Este ficheiro está danificado ou vem num formato que não conheço."; else if (n >= 4000 && n < 5000) s = "O telemóvel não consegue descodificar este vídeo."; else if (n >= 5000 && n < 6000) s = "Não consegui abrir a saída de som."; else s = "O filme parou por um erro inesperado.";
        porque.setText(s); razao.setText(motivo(x)); android.util.Log.w("Plateia", "falhou", x); erro(true); cartazV.sai(); roda.setVisibility(View.GONE); mostra(false);
    }

    // ---- imagem: direto ou tratado ----
    private boolean escolhido;
    private Format filme() { if (player == null) return null; Format f = player.getVideoFormat(); if (f == null) for (Tracks.Group x : player.getCurrentTracks().getGroups()) if (x.getType() == C.TRACK_TYPE_VIDEO) for (int i = 0; i < x.length; i++) if (x.isTrackSelected(i)) return x.getTrackFormat(i); return f; }
    /** O tamanho do filme; antes da primeira imagem, o que o ficheiro anuncia. Assim escolhe-se logo o ecrã certo, sem trocar a meio. */
    private VideoSize medida() { if (player == null) return VideoSize.UNKNOWN; VideoSize v = player.getVideoSize(); if (v.width > 0) return v; Format f = filme(); if (f == null || f.width <= 0 || f.height <= 0) return VideoSize.UNKNOWN; boolean d = f.rotationDegrees % 180 != 0; float a = f.pixelWidthHeightRatio; return new VideoSize(d ? f.height : f.width, d ? f.width : f.height, d ? 1 / a : a); }
    static boolean eHdr(Format f) { if (f == null) return false; if (MimeTypes.VIDEO_DOLBY_VISION.equals(f.sampleMimeType) || f.codecs != null && f.codecs.matches("(?i)dv(h1|he|av|a1).*")) return true; return ColorInfo.isTransferHdr(f.colorInfo); }
    private String porqueDireto() {
        Format f = filme(); VideoSize v = medida(); if (v.width == 0) return "O filme ainda não começou."; if (eHdr(f)) return "Este filme é HDR e segue direto para o ecrã, sem filtros, para não perder brilho nem cor."; if (naoDa) return "A placa gráfica não aceitou os filtros. O filme segue direto."; if (tela.ampliado() < 1.05f) return "Este filme já tem pontos que cheguem para o ecrã. Não precisa de ser ampliado.";
        if (vigia.corte == 2) return vigia.porque(); if (lento) return "Os filtros estavam a atrasar o filme e desliguei-os."; return null;
    }
    /** Muitos ficheiros anunciam 23,75 ou 24,02 por arredondamento: aproxima-se da cadência verdadeira. */
    static float certa(float f) { float m = f; double d = .012; for (double k : new double[]{24000 / 1001d, 24, 25, 30000 / 1001d, 30, 48, 50, 60000 / 1001d, 60}) if (Math.abs(f / k - 1) < d) { d = Math.abs(f / k - 1); m = (float) k; } return m; }
    private void decide() {
        if (player == null) return; VideoSize v = medida(); Format f = filme(); if (f != null && f.frameRate > 0) fps = certa(f.frameRate); if (v.width == 0 || tela.getHeight() == 0) return; tela.tamanho(v.width, v.height, v.pixelWidthHeightRatio);
        boolean quer = porqueDireto() == null && !janelinha && g.liga("video"); int m = vigia.corte == 1 ? Math.min(modo, Gosto.EQUILIBRIO) : modo; if (quer && !compara) quer = m == Gosto.MAXIMO || m == Gosto.EQUILIBRIO && v.height <= 800 && v.width <= 1400;
        if (tela.pintor != null) { afina(); tela.pintor.cadencia(g.liga("ecra") ? fps : 0); }
        if (escolhido && quer == tratado) return;
        if (quer && tela.pintor == null) { tela.pintor = new Pintor(this, new Pintor.Ouve() {
            @Override public void pronto(Surface s) { tela.pintor.filme(medida().width, medida().height); decide(); }
            @Override public void naoDa() { naoDa = true; decide(); }
            @Override public void atrasado() { if (!tratado) return; if (!semRede && comRede()) { semRede = true; afina(); return; } lento = true; if (compara) compara(false); decide(); }
        }); return; }
        if (quer && tela.pintor.entrada == null) return;
        escolhido = true; tratado = quer; mudouEm = System.currentTimeMillis(); // O descodificador muda de sítio antes de o antigo desaparecer; ao contrário, perdia a superfície a meio de uma imagem e parava.
        if (quer) { player.setVideoSurface(tela.pintor.entrada); tela.usa(true); } else { tela.usa(false); player.setVideoSurfaceView(tela.direta); } if (!player.isPlaying() && player.getPlaybackState() == Player.STATE_READY) player.seekTo(player.getCurrentPosition()); afina();
    }
    private void afina() { if (tela.pintor != null) tela.pintor.gosto(g.quanto("nitidez"), g.quanto("limpar"), compara ? corte : 0, comRede()); }
    /** A rede entra até 720p; no Máximo, em tudo o que for ampliado. É a primeira a sair quando o telemóvel aquece ou não dá conta. */
    private boolean comRede() { VideoSize v = medida(); return !semRede && vigia.corte == 0 && (modo == Gosto.MAXIMO || v.height <= 800 && v.width <= 1400); }
    private void compara(boolean sim) {
        if (sim) { String p = !g.liga("video") ? "Os filtros de vídeo estão desligados em «Imagem»." : porqueDireto(); if (p != null) { diz(p, null, null); return; } }
        compara = sim; bCompara.setColorFilter(sim ? Ui.AZUL : Ui.BRANCO); rotOriginal.setVisibility(sim ? View.VISIBLE : View.GONE); rotFiltros.setVisibility(sim ? View.VISIBLE : View.GONE); rotulos(); decide(); afina(); estado(); if (sim) { some2(); diz("Arrasta a linha para os lados. Para sair, toca no ecrã e outra vez em «Comparar».", null, null); }
    }
    private void rotulos() { float x = raiz.getWidth() * corteNoEcra(); rotOriginal.setTranslationX(x - Ui.dp(this, 12) - rotOriginal.getWidth()); rotFiltros.setTranslationX(x + Ui.dp(this, 12)); }
    private float corteNoEcra() { View v = tela.tratada; return raiz.getWidth() == 0 ? corte : (v.getLeft() + v.getWidth() * corte) / raiz.getWidth(); }
    private void vigiou() {
        String p = vigia.porque(); if (p != null && tratado && vigia.corte != avisei) diz(p, null, null); if (vigia.corte == 2 && compara) compara(false); avisei = vigia.corte; decide();
        if (player != null && player.isPlaying() && vigia.watts > 0 && System.currentTimeMillis() - mudouEm > 40_000) { String k = tratado ? "com" : "sem"; float s = g.p.getFloat("w:" + k, 0), n = g.p.getFloat("wn:" + k, 0); if (n >= 360) { s /= 2; n /= 2; } g.p.edit().putFloat("w:" + k, s + vigia.watts).putFloat("wn:" + k, n + 1).apply(); }
        guarda();
    }
    private int avisei;

    // ---- som ----
    private final AudioDeviceCallback saidas = new AudioDeviceCallback() { @Override public void onAudioDevicesAdded(AudioDeviceInfo[] d) { ve(); } @Override public void onAudioDevicesRemoved(AudioDeviceInfo[] d) { ve(); } private void ve() { h.removeCallbacks(saida); h.postDelayed(saida, 700); } };
    private final Runnable saida = () -> { if (player == null) return; Som n = Som.agora(this, g); boolean outra = n.saida != som.saida || !n.nome.equals(som.nome); som = n; soa(); if (outra) { diz(n.nome + ", " + n.afinacao() + ".", null, null); if (refaz != null && folha.getVisibility() == View.VISIBLE) refaz.run(); } };
    private void soa() { mesa.poe(som.afina(g)); atrasoUs = (long) g.quanto(som.atraso()) * 1000; }

    // ---- legendas ----
    /** As falas simples vão para a nossa letra; imagens (Blu-ray) e textos com sítio marcado, para a do Media3. */
    private void poeCues(List<Cue> l) {
        boolean simples = true; android.text.SpannableStringBuilder b = new android.text.SpannableStringBuilder(); for (Cue c : l) { if (c.text == null || c.bitmap != null || c.line != Cue.DIMEN_UNSET) simples = false; else { if (b.length() > 0) b.append('\n'); b.append(c.text); } }
        dizer.poe(simples ? b : ""); letras.setCues(simples ? Collections.emptyList() : l);
    }
    private final Runnable exemplo = () -> { if (dizer.diz("As legendas ficam assim")) dizer.poe(""); };
    private void sobe(boolean s) { dizer.baixo(s ? .25f : .07f); letras.setBottomPaddingFraction(s ? .25f : .07f); }
    private static boolean portugues(Format f) { String l = f.language == null ? "" : f.language.toLowerCase(Locale.ROOT), n = f.label == null ? "" : Legendas.raso(f.label); return (l.equals("pt") || l.equals("pt-pt") || l.equals("por")) && !n.contains("bra") && !n.contains("ptbr"); }
    private static boolean forcada(Format f) { return (f.selectionFlags & C.SELECTION_FLAG_FORCED) != 0 || f.label != null && Legendas.raso(f.label).contains("forc"); }
    /** Primeiro as que vêm no ficheiro; só se não houver é que vai procurar. Se o filme for falado em português, não põe nenhuma. */
    private void talvezProcure() {
        if (player == null || escolhiLegenda || !g.liga("legendas") || player.getCurrentTracks().isEmpty()) return; boolean falado = false;
        for (Tracks.Group t : player.getCurrentTracks().getGroups()) if (t.getType() == C.TRACK_TYPE_AUDIO) for (int i = 0; i < t.length; i++) if (t.isTrackSelected(i) && t.getTrackFormat(i).language != null && t.getTrackFormat(i).language.startsWith("pt")) falado = true;
        for (Tracks.Group t : player.getCurrentTracks().getGroups()) if (t.getType() == C.TRACK_TYPE_TEXT) for (int i = 0; i < t.length; i++) { Format f = t.getTrackFormat(i); if (t.isTrackSupported(i) && portugues(f) && forcada(f) == falado) { escolhiLegenda = true; dentro(t, i); return; } }
        if (falado || !cartaz || falas != null) return; escolhiLegenda = true; if (nome != null) procura(nome, true);
    }
    /** Uma faixa de dentro do filme, ou nenhuma. Só se mexe nas legendas: uma escolha vazia noutro grupo desligava a imagem, que ficava parada. */
    private void dentro(Tracks.Group t, int i) { tradVez++; tradEstado = ""; falas = null; posta = null; mostradas = null; poeCues(Collections.emptyList()); androidx.media3.common.TrackSelectionParameters.Builder p = pistas.buildUponParameters().setTrackTypeDisabled(C.TRACK_TYPE_TEXT, t == null).clearOverridesOfType(C.TRACK_TYPE_TEXT); if (t != null) p.setOverrideForType(new TrackSelectionOverride(t.getMediaTrackGroup(), i)); pistas.setParameters(p.build()); }
    private void procura(String n, boolean sozinho) {
        int vez = ++procuraVez; procuraEstado = "À procura…"; if (refaz != null && !sozinho) refaz.run(); Uri u = uri; String ficheiro = arquivo != null ? arquivo : nome; float cad = fps;
        fora.execute(() -> {
            List<Legendas.Achada> l = null; String e;
            try {
                Legendas.Nome q = Legendas.nome(n); String id = Legendas.imdb(q);
                if (id == null) e = Legendas.soTemporada(n) ? "Falta o número do episódio. Escreve assim: " + String.format(Locale.ROOT, "%s S%02dE01.", Legendas.serie(n), Legendas.temporada(n)) : "Não encontrei nenhum filme com este nome. Escreve-o como está no Stremio."; else { String[] m = "http".equals(u.getScheme()) || "https".equals(u.getScheme()) ? Legendas.marca(u.toString()) : null; l = Legendas.procura(id, q, m == null ? 0 : Long.parseLong(m[0]), m == null ? null : m[1], ficheiro, cad); int br = 0, en = 0; for (Legendas.Achada a : l) if (a.brasil) { if (a.nome.startsWith("Ing")) en++; else br++; } String que = q.eSerie() ? "este episódio" : "este filme";
                    e = l.size() > br + en ? "" : "Ainda não há legendas de Portugal para " + que + (br > 0 && en > 0 ? ". Há do Brasil e em inglês." : br > 0 ? ". Há do Brasil." : en > 0 ? ". Há em inglês." : "."); }
            } catch (Exception x) { e = "Não consegui chegar às legendas. Confirma a internet e tenta outra vez."; }
            List<Legendas.Achada> r = l; String s = e;
            h.post(() -> { if (vez != procuraVez || player == null) return; procuraEstado = s; if (r != null) { achadas = new ArrayList<>(r); achadas.addAll(doStremio); } if (sozinho && r != null && !r.isEmpty() && !r.get(0).brasil) sozinha(r); else if (sozinho) { if (!s.isEmpty()) diz(s, "Ver", () -> abreFolha(this::folhaLegendas)); aReserva(); if (g.liga("traduz")) traduz(true); } if (refaz != null && folha.getVisibility() == View.VISIBLE) refaz.run(); });
        });
    }
    /** Experimenta as melhores de Portugal e fica com a primeira que acaba quando o filme acaba. */
    private void sozinha(List<Legendas.Achada> todas) {
        int vez = procuraVez; long d = player.getDuration();
        fora.execute(() -> {
            List<Legendas.Fala> l = null; Legendas.Achada qual = null; int n = 0;
            for (Legendas.Achada a : todas) { if (a.brasil || n++ == 5) break; try { List<Legendas.Fala> x = Legendas.parte(Legendas.letras(Legendas.traz(a.url))); if (x.isEmpty() || Legendas.brasileira(x)) continue; boolean c = Legendas.cabe(x, d); if (l == null || c) { l = x; qual = a; } if (c) break; } catch (IOException | RuntimeException e) { /* a seguinte */ } }
            List<Legendas.Fala> r = l; Legendas.Achada q = qual; if (r != null) h.post(() -> { if (vez != procuraVez || player == null || falas != null) return; usa(r, q); diz("Encontrei legendas em português. Se não baterem certo, muda-as em «Legendas».", null, null); }); else h.post(() -> { if (vez == procuraVez && player != null && falas == null) { diz("As legendas que encontrei não servem para esta cópia.", "Ver", () -> abreFolha(this::folhaLegendas)); aReserva(); if (g.liga("traduz")) traduz(true); } });
        });
    }
    private void baixa(Legendas.Achada a, boolean sozinho) {
        fora.execute(() -> { List<Legendas.Fala> l; try { l = Legendas.parte(Legendas.letras(Legendas.traz(a.url))); } catch (IOException | RuntimeException x) { l = new ArrayList<>(); } List<Legendas.Fala> r = l; h.post(() -> { if (player == null) return; if (r.isEmpty()) { if (!sozinho) diz("Esta legenda não abriu. Experimenta outra.", null, null); return; } usa(r, a); if (sozinho) diz("Encontrei legendas em português. Se não baterem certo, muda-as em «Legendas».", null, null); }); });
    }
    /** As inglesas de reserva só tapam o buraco enquanto a tradução não chega: nem a cancelam, nem entram por cima dela. */
    private void usa(List<Legendas.Fala> l, Legendas.Achada a) { boolean tapa = soReserva && a == reserva; if (tapa && posta != null && posta == traduzida) return; int k = tradVez; String e = tradEstado; dentro(null, 0); if (a == traduzida || tapa) { tradVez = k; tradEstado = e; } falas = l; posta = a; acerto = 0; escolhiLegenda = true; h.removeCallbacks(bate); h.post(bate); if (refaz != null && folha.getVisibility() == View.VISIBLE) refaz.run(); }
    private static boolean dePortugal(String nome) { String r = Legendas.raso(nome); return (r.startsWith("portugu") || r.equals("por") || r.equals("pt") || r.equals("ptpt")) && !r.contains("bra") && !r.contains("ptbr"); }
    /** As que o Stremio mandou ligadas noutra língua (quase sempre inglês) só servem se não houver portuguesas. */
    private void aReserva() { if (reserva != null && falas == null) { soReserva = true; abreUri(Uri.parse(reserva.url), reserva); } }
    private List<Legendas.Achada> inglesas() { List<Legendas.Achada> l = new ArrayList<>(); for (Legendas.Achada a : achadas) if (a.nome.startsWith("Inglês") || Legendas.raso(a.nome).startsWith("english") || Legendas.raso(a.nome).equals("eng")) l.add(a); return l; }
    /** Sem legendas de Portugal: traduz as inglesas dentro do telemóvel. A primeira vez descarrega o tradutor. */
    private void traduz(boolean sozinho) {
        List<Legendas.Achada> en = inglesas(); if (en.isEmpty() || player == null) return; int vez = ++tradVez; tradEstado = "";
        if (!Tradutor.pronto(this) && sozinho && !Tradutor.livre(this)) { tradEstado = "Falta descarregar o tradutor, 240 MB. Toca para começar."; diz("Posso traduzir do inglês, mas falta descarregar o tradutor: 240 MB.", "Descarregar", () -> traduz(false)); return; }
        if (!Tradutor.pronto(this)) { diz("Vou traduzir do inglês. A descarregar o tradutor, só desta vez.", "Ver", () -> abreFolha(this::folhaLegendas)); Tradutor.ecra = () -> { if (refaz != null && folha.getVisibility() == View.VISIBLE && Tradutor.quanto % 5 == 0) refaz.run(); }; }
        Tradutor.prepara(this, ok -> { if (vez != tradVez || player == null) return; if (!ok) { tradEstado = Tradutor.erro; diz(Tradutor.erro, null, null); if (refaz != null && folha.getVisibility() == View.VISIBLE) refaz.run(); return; } if (sozinho) diz("Não há legendas de Portugal. Estou a traduzir as inglesas, aparecem já a seguir.", null, null); tradEstado = "A começar…"; if (refaz != null) refaz.run(); traduzDe(en, vez); });
    }
    private void traduzDe(List<Legendas.Achada> en, int vez) {
        long d = player.getDuration(); aqui = player.getCurrentPosition(); Legendas.Nome n = nome == null ? null : Legendas.nome(nome); String so = n != null && n.titulo.matches("\\p{Lu}\\p{L}{2,}") ? n.titulo : null; Legendas.Achada nova = new Legendas.Achada("", "Português, traduzido", false); traduzida = nova;
        fora.execute(() -> {
            List<Legendas.Fala> l = null; String u = null; for (Legendas.Achada a : en) try { List<Legendas.Fala> x = Legendas.parte(Legendas.letras(Legendas.traz(a.url))); if (x.isEmpty()) continue; boolean c = Legendas.cabe(x, d); if (l == null || c) { l = x; u = a.url; } if (c) break; } catch (IOException | RuntimeException x) { /* a seguinte */ }
            try {
                if (l == null) throw new IOException("sem inglesas"); int todas = l.size();
                Tradutor.traduz(this, u, l, so, () -> aqui, () -> vez != tradVez || player == null, r -> h.post(() -> {
                    if (vez != tradVez || player == null) return; tradEstado = r.size() < todas * .9f ? "A traduzir, " + Math.min(99, r.size() * 100 / todas) + "%" : "Feito no telemóvel. Pode ter erros.";
                    if (posta == nova) { falas = r; if (refaz != null && folha.getVisibility() == View.VISIBLE) refaz.run(); } else { usa(r, nova); diz("Não há de Portugal, por isso traduzi do inglês. Pode ter erros.", null, null); }
                }));
                h.post(() -> { if (vez == tradVez && player != null) { tradEstado = "Feito no telemóvel. Pode ter erros."; if (refaz != null && folha.getVisibility() == View.VISIBLE) refaz.run(); } });
            } catch (IOException | RuntimeException | UnsatisfiedLinkError x) { android.util.Log.w("Plateia", "tradutor", x); h.post(() -> { if (vez == tradVez && player != null) { tradEstado = "Não consegui traduzir. Toca para tentar outra vez."; diz("Não consegui traduzir estas legendas.", "Ver", () -> abreFolha(this::folhaLegendas)); } }); }
        });
    }
    private void deFora(Parcelable[] u, String[] n, Parcelable[] liga) {
        List<Legendas.Achada> l = new ArrayList<>(); for (int i = 0; i < u.length; i++) if (u[i] instanceof Uri) l.add(new Legendas.Achada(u[i].toString(), n != null && i < n.length && n[i] != null ? n[i] : "Do Stremio " + (i + 1), false)); achadas = l; doStremio = l; if (l.isEmpty()) return;
        Legendas.Achada q = null; if (liga != null && liga.length > 0 && liga[0] != null) for (Legendas.Achada a : l) if (a.url.equals(liga[0].toString())) reserva = a; if (reserva != null && dePortugal(reserva.nome)) q = reserva; for (Legendas.Achada a : l) if (q == null && dePortugal(a.nome)) q = a; if (q != null) { escolhiLegenda = true; abreUri(Uri.parse(q.url), q); }
    }
    private void abreUri(Uri u, Legendas.Achada a) {
        if ("http".equals(u.getScheme()) || "https".equals(u.getScheme())) { baixa(a, false); return; }
        fora.execute(() -> { List<Legendas.Fala> l = new ArrayList<>(); try (InputStream i = getContentResolver().openInputStream(u)) { ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] m = new byte[8192]; for (int k; i != null && (k = i.read(m)) > 0 && o.size() < 4 << 20; ) o.write(m, 0, k); l = Legendas.parte(Legendas.letras(o.toByteArray())); } catch (IOException | RuntimeException x) { /* diz abaixo */ } List<Legendas.Fala> r = l; h.post(() -> { if (player == null) return; if (r.isEmpty()) diz("Este ficheiro não tem legendas que eu saiba ler. Aceito SRT e VTT.", null, null); else usa(r, a); }); });
    }
    @Override protected void onActivityResult(int q, int r, Intent i) { super.onActivityResult(q, r, i); if (q == ABRE_LEGENDA && r == RESULT_OK && i != null && i.getData() != null) { Legendas.Achada a = new Legendas.Achada(i.getData().toString(), "Do teu telemóvel", false); achadas.add(0, a); abreUri(i.getData(), a); } }

    /** O relógio: legendas à parte e a barra do tempo. */
    private final Runnable bate = new Runnable() { @Override public void run() {
        h.removeCallbacks(this); if (player == null) return; long t = player.getCurrentPosition();
        aqui = t; if (falas != null) { List<Legendas.Fala> l = Legendas.agora(falas, t - (long) (acerto * 1000)); if (!l.equals(mostradas)) { mostradas = l; List<Cue> c = new ArrayList<>(); if (!l.isEmpty()) { android.text.SpannableStringBuilder s = new android.text.SpannableStringBuilder(); for (Legendas.Fala f : l) { if (s.length() > 0) s.append('\n'); s.append(f.diz); } c.add(new Cue.Builder().setText(s).build()); } poeCues(c); } }
        if (aVista && !mexeBarra) { long d = player.getDuration(); if (d > 0) { barra.k = (float) t / d; barra.cheio = (float) player.getBufferedPosition() / d; total.setText(Ui.horas(d)); } agora.setText(Ui.horas(t)); barra.setStateDescription(Ui.horas(t)); barra.invalidate(); }
        if (player.isPlaying() || aVista) h.postDelayed(this, falas != null ? 80 : 300);
    } };

    // ---- o ecrã ----
    @SuppressLint("ClickableViewAccessibility") private void monta() {
        raiz = new FrameLayout(this); raiz.setBackgroundColor(0xFF000000); tela = new Tela(this); raiz.addView(tela, -1, -1);
        letras = new SubtitleView(this); letras.setStyle(new CaptionStyleCompat(Ui.BRANCO, 0, 0, CaptionStyleCompat.EDGE_TYPE_OUTLINE, 0xE6000000, Typeface.create(getResources().getFont(R.font.letra), 600, false))); dizer = new Dizer(this); tamanhoLetras(); letras.setBottomPaddingFraction(.07f); raiz.addView(letras, -1, -1);
        rotOriginal = rotulo("Original"); rotFiltros = rotulo("Com filtros"); toques();
        cartazV = new Cartaz(this); raiz.addView(cartazV, -1, -1); capa = new FrameLayout(this); capa.setBackground(new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, new int[]{0xB3000000, 0x40000000, 0x40000000, 0xD9000000})); raiz.addView(capa, -1, -1); raiz.addView(dizer, -1, -1); cartazV.tapa = t -> dizer.animate().alpha(t ? 0 : 1).setDuration(t ? 300 : 200).start(); /* as legendas por cima do escurecido, para ficarem brancas */ int lado = Ui.dp(this, 28);
        capa.setOnApplyWindowInsetsListener((v, w) -> { android.graphics.Insets i = w.getInsets(WindowInsets.Type.displayCutout()); int m = Math.max(lado, Math.max(i.left, i.right) + Ui.dp(this, 8)); v.setPadding(m, Math.max(Ui.dp(this, 14), i.top), m, Ui.dp(this, 12)); return w; });
        LinearLayout cima = Ui.fila(this); cima.addView(Ui.botaoRedondo(this, R.drawable.i_fecha, "Fechar o filme", 48, 11, v -> sai())); LinearLayout n = Ui.coluna(this); n.setPadding(Ui.dp(this, 12), 0, Ui.dp(this, 12), 0); titulo = Ui.texto(this, "", 18, 600, Ui.BRANCO); titulo.setMaxLines(1); titulo.setEllipsize(android.text.TextUtils.TruncateAt.END); sub = Ui.texto(this, "", 13, 500, Ui.SUAVE); sub.setSingleLine(true); sub.setEllipsize(android.text.TextUtils.TruncateAt.END); sub.setMaxLines(1); n.addView(titulo); n.addView(sub, Ui.todo(this, 4)); cima.addView(n, new LinearLayout.LayoutParams(0, -2, 1));
        cima.addView(Ui.botaoRedondo(this, R.drawable.i_enche, "Encher o ecrã", 48, 11, v -> enche(!tela.enche))); cima.addView(Ui.botaoRedondo(this, R.drawable.i_janela, "Ver numa janela pequena", 48, 11, v -> pequena())); capa.addView(cima, new FrameLayout.LayoutParams(-1, -2, Gravity.TOP));
        meio = Ui.fila(this); meio.addView(Ui.botaoRedondo(this, R.drawable.i_recua, "Recuar 10 segundos", 64, 13, v -> { player.seekBack(); esconde(); })); toca = Ui.botaoRedondo(this, R.drawable.i_pausa, "Pausa", 88, 16, v -> pausa()); LinearLayout.LayoutParams tp = (LinearLayout.LayoutParams) toca.getLayoutParams(); tp.leftMargin = tp.rightMargin = Ui.dp(this, 44); meio.addView(toca); meio.addView(Ui.botaoRedondo(this, R.drawable.i_avanca, "Avançar 10 segundos", 64, 13, v -> { player.seekForward(); esconde(); })); capa.addView(meio, new FrameLayout.LayoutParams(-2, -2, Gravity.CENTER));
        LinearLayout baixo = Ui.coluna(this), tempo = Ui.fila(this); agora = Ui.texto(this, "0:00", 14, 600, Ui.BRANCO); total = Ui.texto(this, "", 14, 600, Ui.SUAVE); agora.setMinWidth(Ui.dp(this, 56)); total.setMinWidth(Ui.dp(this, 56)); total.setGravity(Gravity.END); barra = new Ui.Regua(this, 0); barra.setContentDescription("Sítio do filme"); tempo.addView(agora); tempo.addView(barra, new LinearLayout.LayoutParams(0, Ui.dp(this, 44), 1)); tempo.addView(total); bolha = Ui.texto(this, "", 20, 700, Ui.BRANCO); bolha.setGravity(Gravity.CENTER); bolha.setMinWidth(Ui.dp(this, 96)); bolha.setBackground(Ui.forma(this, Ui.relevo ? 0xF526282E : 0xF2182130, 16)); bolha.setPadding(Ui.dp(this, 12), Ui.dp(this, 9), Ui.dp(this, 12), Ui.dp(this, 9)); bolha.setVisibility(View.GONE); FrameLayout sitio = new FrameLayout(this); sitio.addView(bolha, new FrameLayout.LayoutParams(-2, -2, Gravity.BOTTOM | Gravity.START)); baixo.addView(sitio, Ui.lp(-1, Ui.dp(this, 46))); baixo.addView(tempo);
        barra.ouve = (k, fim) -> {
            long d = player.getDuration(), t = (long) (k * d); if (d <= 0) return 0; if (!fim && !mexeBarra) { mexeBarra = true; barra.performHapticFeedback(android.view.HapticFeedbackConstants.GESTURE_START); player.setScrubbingModeEnabled(true); }
            agora.setText(Ui.horas(t)); bolha.setText(Ui.horas(t)); bolha.setVisibility(fim ? View.GONE : View.VISIBLE); float x = barra.getLeft() + Ui.dp(this, 10) + k * (barra.getWidth() - Ui.dp(this, 20)); bolha.setTranslationX(Math.max(0, Math.min(tempo.getWidth() - bolha.getWidth(), x - bolha.getWidth() / 2f)));
            // Enquanto o dedo arrasta vê-se logo o filme, mas só na parte que já cá está: pedir o resto ao Stremio a cada milímetro encravava-o.
            if (fim || !uri.toString().startsWith("http") || t <= player.getBufferedPosition() && t >= player.getCurrentPosition() - 10_000) player.seekTo(t); if (fim) { mexeBarra = false; player.setScrubbingModeEnabled(false); } esconde(); return k; };
        LinearLayout f = Ui.fila(this); f.setGravity(Gravity.CENTER); f.addView(peca(R.drawable.i_legendas, "Legendas", () -> abreFolha(this::folhaLegendas))); f.addView(peca(R.drawable.i_faixas, "Áudio", () -> abreFolha(this::folhaAudio))); f.addView(peca(R.drawable.i_imagem, "Imagem", () -> abreFolha(this::folhaImagem))); f.addView(peca(R.drawable.i_som, "Som", () -> abreFolha(this::folhaSom))); LinearLayout c = peca(R.drawable.i_compara, "Comparar", () -> { esconde(); compara(!compara); }); bCompara = (ImageView) c.getChildAt(0); f.addView(c); pecas = f; baixo.addView(f, Ui.lp(-1, -2)); capa.addView(baixo, new FrameLayout.LayoutParams(-1, -2, Gravity.BOTTOM));
        roda = new ProgressBar(this); roda.setIndeterminateTintList(android.content.res.ColorStateList.valueOf(Ui.AZUL)); raiz.addView(roda, new FrameLayout.LayoutParams(Ui.dp(this, 56), Ui.dp(this, 56), Gravity.CENTER));
        falhou = Ui.coluna(this); falhou.setGravity(Gravity.CENTER_HORIZONTAL); falhou.setBackground(Ui.forma(this, Ui.relevo ? 0xF51D1F23 : 0xF2101722, 24)); int p = Ui.dp(this, 24); falhou.setPadding(p, p, p, p); porque = Ui.texto(this, "", 17, 500, Ui.BRANCO); porque.setGravity(Gravity.CENTER); falhou.addView(porque); razao = Ui.texto(this, "", 13, 400, Ui.SUAVE); razao.setGravity(Gravity.CENTER); falhou.addView(razao, Ui.todo(this, 10)); LinearLayout bs = Ui.fila(this); bs.addView(Ui.botao(this, "Tentar outra vez", true, () -> { falhou.setVisibility(View.GONE); player.prepare(); player.play(); })); LinearLayout.LayoutParams bp = Ui.lp(-2, -2); bp.leftMargin = Ui.dp(this, 12); bs.addView(Ui.botao(this, "Voltar", false, this::sai), bp); LinearLayout.LayoutParams bq = Ui.lp(-2, -2); bq.topMargin = Ui.dp(this, 20); falhou.addView(bs, bq); erro(false); raiz.addView(falhou, new FrameLayout.LayoutParams(Ui.dp(this, 420), -2, Gravity.CENTER));
        aviso = Ui.texto(this, "", 15, 500, Ui.BRANCO); aviso.setBackground(Ui.toque(this, Ui.relevo ? 0xF526282E : 0xF2182130, 22)); aviso.setPadding(Ui.dp(this, 20), Ui.dp(this, 13), Ui.dp(this, 20), Ui.dp(this, 13)); aviso.setMaxWidth(Ui.dp(this, 560)); aviso.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE); aviso.setVisibility(View.GONE); FrameLayout.LayoutParams ap = new FrameLayout.LayoutParams(-2, -2, Gravity.TOP | Gravity.CENTER_HORIZONTAL); ap.topMargin = Ui.dp(this, 76); raiz.addView(aviso, ap);
        salto = Ui.texto(this, "", 22, 700, Ui.BRANCO); salto.setGravity(Gravity.CENTER); salto.setBackground(Ui.forma(this, 0x66000000, 60)); salto.setVisibility(View.GONE); raiz.addView(salto, new FrameLayout.LayoutParams(Ui.dp(this, 120), Ui.dp(this, 120), Gravity.CENTER_VERTICAL | Gravity.START)); medidor = new Cartaz.Medidor(this); raiz.addView(medidor, new FrameLayout.LayoutParams(Ui.dp(this, 52), Ui.dp(this, 220), Gravity.CENTER_VERTICAL | Gravity.START));
        folha = new FrameLayout(this); folha.setOnClickListener(v -> fechaFolha()); folha.setVisibility(View.GONE); ScrollView s = new ScrollView(this); s.setBackground(Ui.forma(this, Ui.FOLHA, 28)); s.setClipToOutline(true); s.setOnTouchListener((v, e) -> { v.onTouchEvent(e); return true; }); s.setVerticalScrollBarEnabled(false); folhaDentro = Ui.coluna(this); int q = Ui.dp(this, 22); folhaDentro.setPadding(q, q, q, q); s.addView(folhaDentro); FrameLayout.LayoutParams fp = new FrameLayout.LayoutParams(Ui.dp(this, 400), -1, Gravity.END); int m = Ui.dp(this, 12); fp.setMargins(m, m, m, m); folha.addView(s, fp); raiz.addView(folha, -1, -1);
        folha.setOnApplyWindowInsetsListener((v, w) -> { android.graphics.Insets i = w.getInsets(WindowInsets.Type.ime() | WindowInsets.Type.displayCutout()); v.setPadding(0, 0, i.right, i.bottom); return w; });
        raiz.addOnLayoutChangeListener((v, a, b, x, d, a1, b1, x1, d1) -> { if (x - a != x1 - a1 || d - b != d1 - b1) h.post(() -> { cabe(); decide(); rotulos(); }); });
    }
    private TextView rotulo(String s) { TextView t = Ui.texto(this, s, 14, 600, Ui.BRANCO); t.setBackground(Ui.forma(this, 0xB3000000, 14)); t.setPadding(Ui.dp(this, 12), Ui.dp(this, 7), Ui.dp(this, 12), Ui.dp(this, 7)); t.setVisibility(View.GONE); FrameLayout.LayoutParams l = new FrameLayout.LayoutParams(-2, -2, Gravity.CENTER_VERTICAL); l.bottomMargin = Ui.dp(this, 90); raiz.addView(t, l); t.addOnLayoutChangeListener((v, a, b, c, d, e, f, g, h) -> { if (c - a != g - e) v.post(this::rotulos); }); return t; }
    /** Num ecrã estreito (vídeo ao alto, meio ecrã) os nomes passam para baixo dos desenhos e as opções abrem em baixo, a toda a largura. */
    private void cabe() {
        boolean e = raiz.getWidth() < Ui.dp(this, 600); if (e == estreito || raiz.getWidth() == 0 || janelinha) return; estreito = e;
        for (int k = 0; k < pecas.getChildCount(); k++) {
            LinearLayout l = (LinearLayout) pecas.getChildAt(k); TextView t = (TextView) l.getChildAt(1); int a = Ui.dp(this, e ? 0 : 16), b = Ui.dp(this, e ? 8 : 11); l.setOrientation(e ? LinearLayout.VERTICAL : LinearLayout.HORIZONTAL); l.setGravity(e ? Gravity.CENTER : Gravity.CENTER_VERTICAL); l.setPadding(a, b, a, b); l.setLayoutParams(e ? new LinearLayout.LayoutParams(0, -2, 1) : Ui.lp(-2, -2));
            t.setTextSize(e ? 12 : 15); t.setSingleLine(true); LinearLayout.LayoutParams p = (LinearLayout.LayoutParams) t.getLayoutParams(); p.leftMargin = Ui.dp(this, e ? 0 : 9); p.topMargin = Ui.dp(this, e ? 5 : 0); t.setLayoutParams(p);
        }
        View s = folha.getChildAt(0); FrameLayout.LayoutParams p = (FrameLayout.LayoutParams) s.getLayoutParams(); p.width = e ? -1 : Ui.dp(this, 400); p.height = e ? raiz.getHeight() * 55 / 100 : -1; p.gravity = e ? Gravity.BOTTOM : Gravity.END; s.setLayoutParams(p); ViewGroup.LayoutParams q = falhou.getLayoutParams(); q.width = Math.min(Ui.dp(this, 420), raiz.getWidth() - Ui.dp(this, 32)); falhou.setLayoutParams(q); dizer.livre(0);
    }
    private LinearLayout peca(int i, String n, Runnable o) { LinearLayout l = Ui.fila(this); int a = Ui.dp(this, 16); l.setPadding(a, Ui.dp(this, 11), a, Ui.dp(this, 11)); l.setBackground(Ui.toque(this, 0, 22)); l.addView(Ui.icone(this, i, Ui.BRANCO, 24)); TextView t = Ui.texto(this, n, 15, 600, Ui.BRANCO); LinearLayout.LayoutParams p = Ui.lp(-2, -2); p.leftMargin = Ui.dp(this, 9); l.addView(t, p); l.setOnClickListener(v -> o.run()); l.setContentDescription(n); return l; }
    private void tamanhoLetras() { letras.setFractionalTextSize(new float[]{.046f, .056f, .070f}[g.p.getInt("letras", 1)]); dizer.tamanho(new float[]{.052f, .062f, .078f}[g.p.getInt("letras", 1)]); }

    @SuppressLint("ClickableViewAccessibility") private void toques() {
        AudioManager am = getSystemService(AudioManager.class);
        ScaleGestureDetector dois = new ScaleGestureDetector(this, new ScaleGestureDetector.SimpleOnScaleGestureListener() { @Override public boolean onScaleBegin(ScaleGestureDetector d) { return true; } @Override public void onScaleEnd(ScaleGestureDetector d) { } @Override public boolean onScale(ScaleGestureDetector d) { if (d.getScaleFactor() > 1.15f) { enche(true); return true; } if (d.getScaleFactor() < .87f) { enche(false); return true; } return false; } });
        GestureDetector um = new GestureDetector(this, new GestureDetector.SimpleOnGestureListener() {
            float valor; int faz;
            @Override public boolean onDown(MotionEvent e) { faz = 0; return true; }
            @Override public boolean onSingleTapConfirmed(MotionEvent e) { if (aVista) some(); else { mostra(true); } return true; }
            @Override public boolean onDoubleTap(MotionEvent e) { float x = e.getX() / raiz.getWidth(); if (x < .35f) { salta(false); } else if (x > .65f) { salta(true); } else pausa(); return true; }
            @Override public boolean onScroll(MotionEvent a, MotionEvent b, float dx, float dy) {
                if (a == null || b.getPointerCount() > 1 || a.getY() < raiz.getHeight() * .08f || a.getY() > raiz.getHeight() * .92f) return false;
                if (faz == 0) { boolean lado = Math.abs(b.getX() - a.getX()) > Math.abs(b.getY() - a.getY()); faz = compara && lado ? 3 : lado ? 4 : a.getX() < raiz.getWidth() / 2f ? 1 : 2; valor = faz == 1 ? brilho() : (float) am.getStreamVolume(AudioManager.STREAM_MUSIC) / am.getStreamMaxVolume(AudioManager.STREAM_MUSIC); }
                if (faz == 3) { View v = tela.tratada; corte = Math.max(.02f, Math.min(.98f, (b.getX() - v.getLeft()) / Math.max(1, v.getWidth()))); rotulos(); afina(); return true; } if (faz == 4) return true;
                valor = Math.max(0, Math.min(1, valor + dy / (raiz.getHeight() * .7f)));
                if (faz == 1) { WindowManager.LayoutParams l = getWindow().getAttributes(); l.screenBrightness = Math.max(.01f, valor); getWindow().setAttributes(l); medidor.setTranslationX(raiz.getWidth() - Ui.dp(Sala.this, 52 + 72)); medidor.poe(R.drawable.i_brilho, valor, "Brilho " + Math.round(valor * 100) + "%"); }
                else { am.setStreamVolume(AudioManager.STREAM_MUSIC, Math.round(valor * am.getStreamMaxVolume(AudioManager.STREAM_MUSIC)), 0); medidor.setTranslationX(Ui.dp(Sala.this, 72)); medidor.poe(R.drawable.i_volume, valor, "Volume " + Math.round(valor * 100) + "%"); } return true;
            }
        });
        tela.setOnTouchListener((v, e) -> { dois.onTouchEvent(e); if (!dois.isInProgress()) um.onTouchEvent(e); if (e.getActionMasked() == MotionEvent.ACTION_UP || e.getActionMasked() == MotionEvent.ACTION_CANCEL) if (medidor.getVisibility() == View.VISIBLE) medidor.vai(); return true; });
    }
    private int saltos; private boolean paraFrente; private long ultimoSalto;
    private void salta(boolean f) {
        long t = System.currentTimeMillis(); saltos = f == paraFrente && t - ultimoSalto < 900 ? saltos + 10 : 10; paraFrente = f; ultimoSalto = t; if (f) player.seekForward(); else player.seekBack(); raiz.performHapticFeedback(android.view.HapticFeedbackConstants.CONFIRM);
        salto.setText((f ? "+" : "−") + saltos + " s"); salto.setTranslationX(raiz.getWidth() * (f ? .8f : .2f) - Ui.dp(this, 60)); salto.animate().cancel(); salto.setVisibility(View.VISIBLE); salto.setAlpha(1); salto.setScaleX(.85f); salto.setScaleY(.85f); salto.animate().scaleX(1).scaleY(1).setDuration(200).setInterpolator(Ui.MOLA).withEndAction(() -> salto.animate().alpha(0).setStartDelay(450).setDuration(250).withEndAction(() -> { salto.setVisibility(View.GONE); salto.animate().setStartDelay(0); }).start()).start();
    }
    private float brilho() { float b = getWindow().getAttributes().screenBrightness; if (b >= 0) return b; try { return (float) Math.pow(android.provider.Settings.System.getInt(getContentResolver(), android.provider.Settings.System.SCREEN_BRIGHTNESS) / 255f, 1 / 2.2); } catch (Exception x) { return .5f; } }
    private void enche(boolean s) { if (tela.enche != s) { tela.enche(s); diz(s ? "A encher o ecrã" : "O filme inteiro", null, null); } esconde(); }
    /** No telemóvel simulado cada fotografia ao ecrã demora 10 segundos: aí os botões esperam mais. */
    private static final int CALMA = Pintor.EMULADOR ? 15 : 1;
    private void erro(boolean s) { falhou.setVisibility(s ? View.VISIBLE : View.GONE); meio.setVisibility(s ? View.INVISIBLE : View.VISIBLE); }
    private void pausa() { if (player.getPlayWhenReady()) player.pause(); else { if (player.getPlaybackState() == Player.STATE_IDLE) player.prepare(); player.play(); } }

    private final Runnable some = () -> { if (player != null && player.isPlaying() && !mexeBarra) some(); };
    private void mostra(boolean some) { if (janelinha) return; if (cartazV.aCarregar()) cartazV.letras(false); else cartazV.sai(); h.removeCallbacks(descansa); if (player != null && !player.getPlayWhenReady()) h.postDelayed(descansa, 9000 * CALMA); aVista = true; estado(); capa.animate().cancel(); capa.setVisibility(View.VISIBLE); capa.animate().alpha(1).setDuration(160).start(); sobe(true); h.removeCallbacks(bate); h.post(bate); h.removeCallbacks(this.some); if (some) esconde(); }
    private void some() { if (folha.getVisibility() == View.VISIBLE) return; aVista = false; cartazV.letras(true); capa.animate().cancel(); capa.animate().alpha(0).setDuration(220).withEndAction(() -> { if (!aVista) capa.setVisibility(View.GONE); }).start(); sobe(false); }
    private void esconde() { h.removeCallbacks(some); h.postDelayed(some, 4000 * CALMA); }
    private void estado() { VideoSize v = player == null ? VideoSize.UNKNOWN : player.getVideoSize(); if (v.width == 0) return; sub.setText(ficha()); sub.setVisibility(View.VISIBLE); }
    private String ficha() {
        VideoSize v = player.getVideoSize(); Format f = filme(); StringBuilder b = new StringBuilder(v.width + " × " + v.height); float q = fps > 0 ? fps : tela.pintor != null ? certa(tela.pintor.medeFps) : 0; if (q > 0) b.append(String.format(Ui.PT, ", %s imagens por segundo", new java.text.DecimalFormat("0.###", java.text.DecimalFormatSymbols.getInstance(Ui.PT)).format(q)));
        if (f != null && MimeTypes.VIDEO_DOLBY_VISION.equals(f.sampleMimeType)) b.append(", Dolby Vision"); else if (f != null && f.colorInfo != null && f.colorInfo.colorTransfer == C.COLOR_TRANSFER_ST2084) b.append(", HDR10"); else if (f != null && f.colorInfo != null && f.colorInfo.colorTransfer == C.COLOR_TRANSFER_HLG) b.append(", HLG"); b.append(tratado ? tela.pintor != null && tela.pintor.comRede() ? ", com detalhe recriado" : ", com filtros" : ", direto"); return b.toString();
    }
    private void diz(String s, String acao, Runnable o) {
        if (janelinha) return; h.removeCallbacksAndMessages(aviso); if (acao == null) aviso.setText(s); else { android.text.SpannableStringBuilder b = new android.text.SpannableStringBuilder(s + "   " + acao); b.setSpan(new android.text.style.ForegroundColorSpan(Ui.AZUL), s.length() + 3, b.length(), 0); aviso.setText(b); }
        aviso.setOnClickListener(o == null ? null : v -> { o.run(); aviso.setVisibility(View.GONE); }); aviso.setClickable(o != null); aviso.animate().cancel(); aviso.setAlpha(1); aviso.setVisibility(View.VISIBLE); h.postDelayed(() -> aviso.animate().alpha(0).setDuration(250).withEndAction(() -> aviso.setVisibility(View.GONE)).start(), aviso, o != null ? 7000 : s.length() > 40 ? 4500 : 1400);
    }

    // ---- as folhas ----
    private void abreFolha(Runnable r) { refaz = () -> { Ui.cores(Ui.emRelevo(g), false); folhaDentro.removeAllViews(); r.run(); }; refaz.run(); folha.setVisibility(View.VISIBLE); folha.post(() -> dizer.livre(folha.getVisibility() == View.VISIBLE && !estreito ? folha.getWidth() - folha.getChildAt(0).getLeft() : 0)); View s = folha.getChildAt(0); ((ScrollView) s).scrollTo(0, 0); s.setTranslationX(Ui.dp(this, 60)); s.setAlpha(0); s.animate().translationX(0).alpha(1).setDuration(280).setInterpolator(Ui.MOLA).start(); if (!compara) some2(); }
    private void some2() { h.removeCallbacks(some); aVista = false; capa.animate().cancel(); capa.setVisibility(View.GONE); capa.setAlpha(0); sobe(false); }
    private void fechaFolha() { folha.setVisibility(View.GONE); dizer.livre(0); refaz = null; getSystemService(android.view.inputmethod.InputMethodManager.class).hideSoftInputFromWindow(raiz.getWindowToken(), 0); imersa(); }
    private void cabeca(String s) { LinearLayout l = Ui.fila(this); l.addView(Ui.texto(this, s, 24, 700, Ui.BRANCO), new LinearLayout.LayoutParams(0, -2, 1)); l.addView(Ui.botaoRedondo(this, R.drawable.i_fecha, "Fechar", 44, 10, v -> fechaFolha())); folhaDentro.addView(l); }
    private void poe(View v, float cima) { folhaDentro.addView(v, Ui.todo(this, cima)); }
    private void nota(String s) { poe(Ui.texto(this, s, 14, 400, Ui.SUAVE), 12); }
    private void opcao(String s, String mais, boolean posta, Runnable o) { LinearLayout l = Ui.linha(this, 0, s, mais, posta ? Ui.icone(this, R.drawable.i_certo, Ui.SOBRE, 24) : null); ((TextView) ((LinearLayout) l.getChildAt(0)).getChildAt(0)).setTextColor(posta ? Ui.SOBRE : Ui.BRANCO); if (mais != null) ((TextView) ((LinearLayout) l.getChildAt(0)).getChildAt(1)).setTextColor(posta ? (Ui.SOBRE & 0xFFFFFF) | 0xCC000000 : Ui.SUAVE); int a = Ui.dp(this, 16), b = Ui.dp(this, 10); l.setPadding(a, b, a, b); l.setBackground(Ui.toque(this, posta ? Ui.AZUL : Ui.CAMPO, 16)); l.setSelected(posta); l.setOnClickListener(v -> o.run()); poe(l, 8); }
    static String lingua(Format f) { String l = f.language; if (l == null || l.equals("und")) return f.label != null ? f.label : "Língua por dizer"; if (l.equalsIgnoreCase("pt-pt") || (l.equals("pt") || l.equals("por")) && f.label != null && Legendas.raso(f.label).matches(".*(portugal|europeu|european|ptpt).*")) return "Português de Portugal"; if (l.equalsIgnoreCase("pt-br") || (l.equals("pt") || l.equals("por")) && !portugues(f)) return "Português do Brasil"; String n = Locale.forLanguageTag(l).getDisplayName(Ui.PT); return n.isEmpty() ? l : n.substring(0, 1).toUpperCase(Ui.PT) + n.substring(1); }
    private static String mais(Format f) { if (f.label == null || f.label.isEmpty() || f.language == null) return null; String r = Legendas.raso(f.label); return lingua(f).startsWith("Português d") && r.matches("(portugues|portuguese)?(de|do)?(ptpt|ptbr|portugal|brasil|brazil|brazilian|brasileiro|europeu|european)") || r.equals(Legendas.raso(lingua(f))) ? null : f.label; }
    private void folhaLegendas() {
        cabeca("Legendas"); Tracks t = player.getCurrentTracks(); boolean alguma = falas != null; for (Tracks.Group x : t.getGroups()) if (x.getType() == C.TRACK_TYPE_TEXT && x.isSelected()) alguma = true;
        opcao("Sem legendas", null, !alguma, () -> { escolhiLegenda = true; dentro(null, 0); h.postDelayed(() -> { if (refaz != null) refaz.run(); }, 150); });
        for (Tracks.Group x : t.getGroups()) if (x.getType() == C.TRACK_TYPE_TEXT) for (int i = 0; i < x.length; i++) if (x.isTrackSupported(i)) { int k = i; Format f = x.getTrackFormat(i); opcao(lingua(f), mais(f), falas == null && x.isTrackSelected(i), () -> { escolhiLegenda = true; dentro(x, k); }); }
        if (!inglesas().isEmpty()) { boolean minha = traduzida != null && posta == traduzida; opcao("Português, traduzido", Tradutor.quanto >= 0 ? "A descarregar o tradutor, " + Tradutor.quanto + "%" : !tradEstado.isEmpty() ? tradEstado : Tradutor.pronto(this) ? "Do inglês, feito no telemóvel. Pode ter erros." : "Do inglês. Descarrega 240 MB, uma só vez.", minha, () -> { if (posta != null && posta == traduzida) return; escolhiLegenda = true; traduz(false); if (refaz != null) refaz.run(); }); }
        for (Legendas.Achada a : achadas) opcao(a.nome, a.mais, posta == a, () -> { soReserva = false; tradVez++; tradEstado = ""; abreUri(Uri.parse(a.url), a); });
        if (falas != null) { poe(Ui.regua(this, "Acertar com as vozes", -10, 10, .5f, acerto, v -> v == 0 ? "Certo" : String.format(Ui.PT, "%.1f s mais %s", Math.abs(v), v > 0 ? "tarde" : "cedo"), v -> { acerto = v; mostradas = null; }), 22); }
        poe(Ui.texto(this, "Tamanho", 15, 500, Ui.BRANCO), 22); poe(Ui.escolha(this, new String[]{"Pequeno", "Médio", "Grande"}, g.p.getInt("letras", 1), q -> { g.poe("letras", q); tamanhoLetras(); if (falas == null && dizer.vazio()) { dizer.poe("As legendas ficam assim"); h.removeCallbacks(exemplo); h.postDelayed(exemplo, 2500); } }), 10);
        poe(Ui.texto(this, "Procurar em português", 15, 500, Ui.BRANCO), 24); EditText e = new EditText(this); e.setSingleLine(); e.setTextColor(Ui.BRANCO); e.setHintTextColor(Ui.SUAVE); e.setHint("Nome do filme e ano"); e.setTextSize(16); e.setTypeface(getResources().getFont(R.font.letra)); e.setBackground(Ui.forma(this, Ui.CAMPO, 16)); int p = Ui.dp(this, 16); e.setPadding(p, p, p, p); e.setImeOptions(EditorInfo.IME_ACTION_SEARCH | EditorInfo.IME_FLAG_NO_EXTRACT_UI); if (nome != null) { Legendas.Nome n = Legendas.nome(nome); e.setText(n.eSerie() ? String.format(Locale.ROOT, "%s S%02dE%02d", n.titulo, n.serie, n.episodio) : Legendas.soTemporada(nome) ? String.format(Locale.ROOT, "%s S%02d", Legendas.serie(nome), Legendas.temporada(nome)) : n.ano > 0 ? n.titulo + " " + n.ano : n.titulo); } poe(e, 10);
        Runnable vai = () -> { String s = e.getText().toString().trim(); if (!s.isEmpty()) { escolhiLegenda = true; procura(s, false); } }; e.setOnEditorActionListener((v, a, k) -> { vai.run(); return true; }); poe(Ui.botao(this, "Procurar", true, vai), 10); if (!procuraEstado.isEmpty()) nota(procuraEstado);
        poe(Ui.botao(this, "Abrir um ficheiro de legendas", false, () -> { try { startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"), ABRE_LEGENDA); } catch (RuntimeException x) { diz("Não encontrei onde escolher ficheiros.", null, null); } }), 10);
        poe(Ui.comInterruptor(this, 0, "Procurar sozinho", "Quando o filme não traz legendas em português", g.liga("legendas"), v -> g.poe("legendas", v)), 18);
    }
    private void folhaAudio() {
        cabeca("Áudio"); int n = 0; for (Tracks.Group x : player.getCurrentTracks().getGroups()) if (x.getType() == C.TRACK_TYPE_AUDIO) for (int i = 0; i < x.length; i++) { int k = i; Format f = x.getTrackFormat(i); n++; boolean da = x.isTrackSupported(i, true); String s = som(f) + (da ? "" : ", não toca neste telemóvel") + (mais(f) == null ? "" : ". " + mais(f)); opcao(lingua(f), s, x.isTrackSelected(i), () -> { if (da) pistas.setParameters(pistas.buildUponParameters().setOverrideForType(new TrackSelectionOverride(x.getMediaTrackGroup(), k))); }); }
        if (n == 0) nota("Este vídeo não tem som."); poe(Ui.regua(this, "Atraso da imagem", -300, 500, 20, g.quanto(som.atraso()), v -> v == 0 ? "Nenhum" : String.format(Ui.PT, "%+d ms", Math.round(v)), v -> { g.poe(som.atraso(), v); soa(); }), 24); nota("Se ouves as vozes depois de veres as bocas mexer, sobe. Fica guardado para " + (som.semFios ? "«" + som.nome + "»" : som.saida == Perfis.ALTIFALANTES ? "os altifalantes" : "esta saída") + ".");
    }
    private static String som(Format f) { String m = f.sampleMimeType == null ? "" : f.sampleMimeType, c = f.channelCount == 1 ? "mono" : f.channelCount == 2 ? "estéreo" : f.channelCount == 6 ? "5.1" : f.channelCount == 8 ? "7.1" : f.channelCount > 0 ? f.channelCount + " canais" : ""; String n = m.contains("true-hd") ? "Dolby TrueHD" : m.contains("eac3") ? "Dolby Digital Plus" : m.contains("ac3") ? "Dolby Digital" : m.contains("ac4") ? "Dolby AC-4" : m.contains("dts") ? "DTS" : m.contains("mp4a") ? "AAC" : m.contains("flac") ? "FLAC" : m.contains("opus") ? "Opus" : m.contains("mpeg") ? "MP3" : m.contains("vorbis") ? "Vorbis" : m.contains("raw") ? "PCM" : "Som"; return c.isEmpty() ? n : n + ", " + c; }
    private void folhaImagem() {
        cabeca("Imagem"); if (player.getVideoSize().width > 0) nota(ficha() + "."); poe(Ui.escolha(this, Principal.MODOS, modo, q -> { modo = q; lento = semRede = false; g.poe("modo", q); decide(); h.postDelayed(() -> { if (refaz != null) refaz.run(); }, 350); }), 16); nota(Principal.DIZ[modo]);
        String p = porqueDireto(); if (p != null) nota(p); poe(Ui.comInterruptor(this, 0, "Filtros de vídeo", "Recria detalhe nos filmes de pouca resolução", g.liga("video"), v -> { g.poe("video", v); if (!v && compara) compara(false); decide(); }), 18);
        poe(Ui.regua(this, "Nitidez", 0, 1, .05f, g.quanto("nitidez"), Ui::por100, v -> { g.poe("nitidez", v); afina(); }), 14); poe(Ui.regua(this, "Limpar ruído e faixas", 0, 1, .05f, g.quanto("limpar"), Ui::por100, v -> { g.poe("limpar", v); afina(); }), 8);
        poe(Ui.comInterruptor(this, 0, "Encher o ecrã", "Corta um pouco em cima e em baixo ou dos lados", tela.enche, v -> tela.enche(v)), 12);
    }
    private void folhaSom() {
        cabeca("Som"); nota(som.nome + ", " + som.afinacao() + "."); poe(Ui.comInterruptor(this, 0, "Melhorar o som", "Desliga para ouvir o original", g.liga("som"), v -> { g.poe("som", v); soa(); }), 16);
        poe(Ui.regua(this, "Vozes mais claras", 0, 1, .05f, g.quanto("vozes"), Ui::por100, v -> { g.poe("vozes", v); soa(); }), 14); poe(Ui.regua(this, som.saida == Perfis.ALTIFALANTES ? "Som mais aberto" : "Sala de cinema", 0, 1, .05f, g.quanto("sala"), Ui::por100, v -> { g.poe("sala", v); soa(); }), 8);
        poe(Ui.comInterruptor(this, 0, "Modo noite", "Junta o alto e o baixo: ouves as vozes sem os tiros acordarem a casa", g.liga("noite"), v -> { g.poe("noite", v); soa(); }), 12);
        if (som.semFios && !Som.xm5(som.nome) && som.saida != Perfis.OUTRA) poe(Ui.comInterruptor(this, 0, "São os meus WH-1000XM5", "Se lhes mudaste o nome, liga aqui", som.saida == Perfis.XM5, v -> { g.poe("xm5:" + som.nome, v); som = Som.agora(this, g); soa(); if (refaz != null) refaz.run(); }), 12);
    }

    // ---- janela pequena ----
    private PictureInPictureParams janelaDe() { VideoSize v = player == null ? VideoSize.UNKNOWN : player.getVideoSize(); float r = v.width == 0 ? 16 / 9f : v.width * v.pixelWidthHeightRatio / v.height; r = Math.max(.42f, Math.min(2.39f, r)); return new PictureInPictureParams.Builder().setAspectRatio(new Rational(Math.round(r * 1000), 1000)).setAutoEnterEnabled(player != null && player.isPlaying()).setSeamlessResizeEnabled(true).build(); }
    private void janelas() { try { setPictureInPictureParams(janelaDe()); } catch (RuntimeException x) { /* há telemóveis sem janela pequena */ } }
    private void pequena() { try { enterPictureInPictureMode(janelaDe()); } catch (RuntimeException x) { diz("O telemóvel não deixou abrir a janela pequena.", null, null); } }
    @Override public void onPictureInPictureModeChanged(boolean s, Configuration c) { super.onPictureInPictureModeChanged(s, c); janelinha = s; if (s) { if (compara) compara(false); fechaFolha(); aviso.setVisibility(View.GONE); some2(); } decide(); if (!s) mostra(true); }
}
