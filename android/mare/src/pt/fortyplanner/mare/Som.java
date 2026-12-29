package pt.fortyplanner.mare;

import android.animation.ValueAnimator;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.MediaMetadata;
import android.media.MediaPlayer;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.os.BatteryManager;
import android.os.IBinder;
import android.os.PowerManager;

/** O som do cenário. Continua noutras aplicações e com o ecrã bloqueado; cala-se com um toque no cenário ou no comando do ecrã bloqueado. */
public final class Som extends Service {
    private static boolean ligado;
    private static final AudioAttributes TIPO = new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build();
    private MediaPlayer toca, junta; // junta: a trovoada, que segue a bateria
    private Coluna coluna;
    private float carga = 1;
    private boolean escuta; private static int festa; // festa: a gravação que está a tocar, nos cenários que a escolhem pela carga
    private static MediaPlayer mestre; private static int deQuem = -1;
    private static long lido; private static float em = -1;
    private final BroadcastReceiver bateria = new BroadcastReceiver() { @Override public void onReceive(Context c, Intent i) {
        int n = i.getIntExtra(BatteryManager.EXTRA_LEVEL, 100), d = i.getIntExtra(BatteryManager.EXTRA_SCALE, 100); carga = d > 0 ? n / (float) d : 1; poeVolume();
        if (escolhe(qual) && ligado && toca != null && escolhida(qual, carga) != festa) { festa = escolhida(qual, carga); vai(0, qual == Fogo.CENA ? 1200 : 400, () -> comeca(qual, em(), android.os.SystemClock.uptimeMillis())); }
    } };
    /** O Fogo e o Sporting têm várias gravações e tocam a que corresponde à carga. */
    private static boolean escolhe(int cena) { return cena == Fogo.CENA || cena == Sporting.CENA; }
    private static int escolhida(int cena, float carga) { return cena == Sporting.CENA ? Sporting.ritmo(carga) : Fogo.festa(carga); }
    /** Qual delas está a tocar. */
    static int parte() { return festa; }
    private MediaSession sessao;
    private AudioFocusRequest vez;
    private ValueAnimator anda;
    private float volume;
    private int qual = -1;

    static boolean ligado() { return ligado; }

    // ---------- Para acordar ----------
    private static final AudioAttributes ALARME = new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build();
    private boolean acorda; private long acordou; private float leva; private int volumeAntes = -1; // volumeAntes: o do despertador, para o devolver no fim
    /** Segundos que o som e a luz levam a subir. */
    static float subida(boolean ensaio) { return ensaio ? 20 : 300; }
    static void acorda(Context c, int cena, boolean ensaio) { ligado = true; c.startForegroundService(new Intent(c, Som.class).putExtra("cena", cena).putExtra("acorda", subida(ensaio))); }
    /** Ouve-se logo, muito baixinho, e sobe sempre; depois de estar todo, junta-se um toque na mão de quatro em quatro segundos. Ao fim de meia hora desiste. */
    private final Runnable sobe = new Runnable() { @Override public void run() {
        if (!acorda) return; float s = (android.os.SystemClock.elapsedRealtime() - acordou) / 1000f, x = Math.min(1, s / leva);
        if (s > leva + 1500) { cala(); return; }
        sono = .04f + .96f * x * x; poeVolume();
        if (x == 1) getSystemService(android.os.VibratorManager.class).getDefaultVibrator().vibrate(android.os.VibrationEffect.createWaveform(new long[]{0, 500, 250, 500}, -1), new android.os.VibrationAttributes.Builder().setUsage(android.os.VibrationAttributes.USAGE_ALARM).build());
        h.postDelayed(this, x < 1 ? 250 : 4000);
    } };
    /** Um despertador que ficou quase sem volume não acordava ninguém: enquanto toca, fica pelo menos a três quartos. */
    private void volumeDeAcordar() {
        AudioManager a = getSystemService(AudioManager.class); int v = a.getStreamVolume(AudioManager.STREAM_ALARM), quer = Math.round(a.getStreamMaxVolume(AudioManager.STREAM_ALARM) * .75f);
        if (v < quer) try { a.setStreamVolume(AudioManager.STREAM_ALARM, quer, 0); volumeAntes = v; } catch (RuntimeException e) { /* fica como está */ }
    }
    private void acordado() {
        if (!acorda) return; acorda = false; h.removeCallbacks(sobe); sono = 1;
        if (volumeAntes >= 0) try { getSystemService(AudioManager.class).setStreamVolume(AudioManager.STREAM_ALARM, volumeAntes, 0); } catch (RuntimeException e) { /* fica como está */ }
        volumeAntes = -1;
    }

    // ---------- Para adormecer ----------
    private static long para, desde; // a que horas se cala, e quando começou a baixar (relógio que não para); 0 se não há hora marcada
    private float sono = 1; private final android.os.Handler h = new android.os.Handler(android.os.Looper.getMainLooper());
    static boolean adormece() { return ligado && para > 0; }
    /** Marca daqui a quantos minutos o som se cala; com 0, desmarca. O som tem de estar ligado. */
    static void adormece(Context c, int minutos) { c.startService(new Intent(c, Som.class).setAction("sono").putExtra("minutos", minutos)); }
    /** Fica como está no primeiro quinto do tempo e depois desce sempre, sem degraus, até se deixar de ouvir. */
    static float baixa(float parte) { float x = Math.max(0, Math.min(1, (parte - .2f) / .8f)); return (1 - x) * (1 - x); }
    private final Runnable desce = new Runnable() { @Override public void run() {
        if (para == 0) return; long agora = android.os.SystemClock.elapsedRealtime();
        if (agora >= para) { cala(); return; }
        sono = baixa((agora - desde) / (float) (para - desde)); poeVolume(); h.postDelayed(this, 1000);
    } };
    private void marca(int minutos) {
        h.removeCallbacks(desce); desde = android.os.SystemClock.elapsedRealtime(); para = minutos > 0 ? desde + minutos * 60_000L : 0; sono = 1; poeVolume();
        if (para > 0) h.post(desce); if (sessao != null && qual >= 0) getSystemService(NotificationManager.class).notify(1, aviso(qual));
    }
    /** Em que segundo vai o som deste cenário, para a imagem andar a par; -1 se não se ouve. */
    static synchronized float relogio(int cena) {
        MediaPlayer m = mestre; long agora = android.os.SystemClock.uptimeMillis();
        if (m == null || cena != deQuem) return -1;
        if (lido == 0 || agora - lido > 700) { try { em = m.isPlaying() ? m.getCurrentPosition() / 1000f : -1; } catch (IllegalStateException e) { em = -1; } lido = agora; }
        return em < 0 ? -1 : em + (agora - lido) / 1000f;
    }
    private static synchronized void manda(MediaPlayer m, int cena) { mestre = m; deQuem = cena; lido = 0; em = -1; }
    /** Quanto se ouve e se vê da trovoada: tudo a partir de 90% de carga, nada abaixo de um quarto. */
    static float trovoada(float carga) { float k = Math.max(0, Math.min(1, (carga - .25f) / .65f)); return k * k * (3 - 2 * k); }
    /** «momento» é o segundo em que vai o filme: o som começa aí. */
    static void liga(Context c, int cena, float momento) { ligado = true; c.startForegroundService(new Intent(c, Som.class).putExtra("cena", cena).putExtra("momento", momento)); }
    /** O mesmo cenário ganhou outra gravação: troca-se sem o calar de repente. */
    static void outra(Context c, int cena) { if (ligado) c.startForegroundService(new Intent(c, Som.class).putExtra("cena", cena).putExtra("outra", true)); }
    static void desliga(Context c) { if (ligado) c.startService(new Intent(c, Som.class).setAction("cala")); }

    @Override public IBinder onBind(Intent i) { return null; }
    @Override public int onStartCommand(Intent i, int f, int id) {
        if (i == null || "cala".equals(i.getAction())) { if (toca == null) { ligado = false; stopSelf(); } else cala(); return START_NOT_STICKY; }
        if ("sono".equals(i.getAction())) { if (toca == null && !ligado) stopSelf(); else marca(i.getIntExtra("minutos", 0)); return START_NOT_STICKY; }
        int nova = i.getIntExtra("cena", 0); float acordar = i.getFloatExtra("acorda", 0);
        if (acordar > 0) { // o despertador começa sempre do princípio, mesmo que já se ouvisse o cenário para adormecer
            larga(); qual = -1; para = 0; h.removeCallbacks(desce); h.removeCallbacks(sobe); if (vez != null) { getSystemService(AudioManager.class).abandonAudioFocusRequest(vez); vez = null; }
            if (!acorda) volumeDeAcordar(); acorda = true; acordou = android.os.SystemClock.elapsedRealtime(); leva = acordar; sono = 0; h.post(sobe);
        } else if (para == 0 && !acorda) sono = 1;
        if (sessao == null) {
            sessao = new MediaSession(this, "Maré");
            sessao.setCallback(new MediaSession.Callback() { @Override public void onPause() { cala(); } @Override public void onStop() { cala(); } });
            sessao.setPlaybackState(new PlaybackState.Builder().setActions(PlaybackState.ACTION_PAUSE | PlaybackState.ACTION_STOP).setState(PlaybackState.STATE_PLAYING, PlaybackState.PLAYBACK_POSITION_UNKNOWN, 1).build());
            sessao.setActive(true);
        }
        titulo(nova);
        startForeground(1, aviso(nova), ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
        if (nova == qual && toca != null && !i.getBooleanExtra("outra", false)) { ligado = true; vai(1, 600, null); return START_NOT_STICKY; }
        if (vez == null) {
            // Uma chamada ou um vídeo calam o som; a voz da navegação só o baixa, e isso o sistema já faz.
            vez = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN).setAudioAttributes(acorda ? ALARME : TIPO).setOnAudioFocusChangeListener(q -> {
                if (toca == null) return;
                try { if (q == AudioManager.AUDIOFOCUS_LOSS) cala(); else if (q == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT) { toca.pause(); if (junta != null) junta.pause(); } else if (q == AudioManager.AUDIOFOCUS_GAIN) { toca.start(); if (junta != null) junta.start(); } } catch (IllegalStateException x) { acaba(); }
            }).build();
        }
        if (getSystemService(AudioManager.class).requestAudioFocus(vez) != AudioManager.AUDIOFOCUS_REQUEST_GRANTED && !acorda) { acaba(); return START_NOT_STICKY; }
        ligado = true; float momento = i.getFloatExtra("momento", 0); long pedido = android.os.SystemClock.uptimeMillis();
        // de um cenário para outro, um som sai antes de o outro entrar
        if (toca != null) vai(0, 350, () -> comeca(nova, momento, pedido)); else comeca(nova, momento, pedido);
        return START_NOT_STICKY;
    }
    private float em() { try { return toca == null ? 0 : toca.getCurrentPosition() / 1000f; } catch (IllegalStateException e) { return 0; } }
    private void comeca(int nova, float momento, long pedido) {
        larga(); qual = nova; volume = 0; carga = Cena.bateria(this); festa = escolhida(nova, acorda ? Math.max(.5f, carga) : carga); int sala = getSystemService(AudioManager.class).generateAudioSessionId();
        int n = ordem; // se entretanto se calar ou se pedir outro som, o que se abriu deita-se fora
        Filme.ABRE.execute(() -> {
            int c = nova; MediaPlayer um = leitor(c, 0, sala); if (um == null && acorda && c != 0) um = leitor(c = 0, 0, sala); // para acordar há sempre o mar
            MediaPlayer dois = um == null ? null : leitor(c, 1, sala), primeiro = um; int este = c;
            h.post(() -> { if (n != ordem) { if (primeiro != null) primeiro.release(); if (dois != null) dois.release(); } else entra(este, primeiro, dois, sala, momento, pedido); });
        });
    }
    private int ordem;
    private void entra(int nova, MediaPlayer um, MediaPlayer dois, int sala, float momento, long pedido) {
        qual = nova; toca = um; if (toca == null) { acaba(); return; }
        coluna = new Coluna(sala, toca);
        boolean m = musica(nova);
        toca.setWakeMode(this, PowerManager.PARTIAL_WAKE_LOCK); toca.setLooping(!m); toca.setVolume(0, 0);
        if (Cena.VOLTAS[nova] > 0 && !m) toca.seekTo((long) ((momento + (android.os.SystemClock.uptimeMillis() - pedido) / 1000f + .15f) * 1000), MediaPlayer.SEEK_CLOSEST);
        toca.start();
        if ((junta = dois) != null) { junta.setLooping(true); junta.setVolume(0, 0); if (Cena.VOLTAS[nova] > 0) junta.seekTo(toca.getCurrentPosition(), MediaPlayer.SEEK_CLOSEST); junta.start(); }
        if (junta != null || escolhe(nova)) { registerReceiver(bateria, new IntentFilter(Intent.ACTION_BATTERY_CHANGED)); escuta = true; }
        manda(junta != null && Cena.VOLTAS[nova] == 0 ? junta : toca, nova);
        ligado = true; vai(1, 1400, null);
    }

    /** A primeira gravação do cenário, ou a segunda, que cresce com a carga; null se não a tem. */
    private MediaPlayer leitor(int cena, int n, int sala) {
        // gravações mais novas do que as do cenário descarregado: vêm dentro da aplicação, para ele não ter de o trazer outra vez
        int nova = cena == LAREIRA ? (n == 0 ? R.raw.lareira_estalos : R.raw.lareira_brasas) : cena == Fogo.CENA && n == 0 ? FESTAS[festa] : 0;
        if (nova != 0) return MediaPlayer.create(this, nova, acorda ? ALARME : TIPO, sala);
        if (musica(cena)) return n == 0 ? guitarra(sala) : null;
        String[] f = Cena.SONS_DO_PACOTE[cena];
        if (f == null) { if (cena == Sporting.CENA) return n == 0 ? coracao(sala) : null; int g = (n == 0 ? Cena.GRAVACOES : Cena.CARREGADAS)[cena]; return g == 0 ? null : MediaPlayer.create(this, g, acorda ? ALARME : TIPO, sala); }
        if (n >= f.length || !Cena.ha(this, cena)) return null;
        MediaPlayer m = new MediaPlayer();
        try { m.setAudioAttributes(acorda ? ALARME : TIPO); m.setAudioSessionId(sala); m.setDataSource(Cena.PACOTES[cena].em(this, cena == Fogo.CENA ? "s" + festa + ".ogg" : f[n])); m.prepare(); return m; } catch (java.io.IOException | RuntimeException e) { m.release(); return null; }
    }

    private static final int LAREIRA = 4; private static final int[] FESTAS = {R.raw.fogo_s0, R.raw.fogo_s1, R.raw.fogo_s2, R.raw.fogo_s3};

    // ---------- Guitarra portuguesa ----------
    /** Lisboa toca músicas inteiras de «Canções da Lua Nova», de Alexandre Bateiras (CC BY-NC-ND 3.0): tal como foram gravadas, sem cortes nem nada por cima. */
    static final String[][] MUSICAS = {{"08.mp3", "Variações Sobre um Tema Melancólico"}, {"01.mp3", "Porto Largo"}, {"10.mp3", "O Regresso"}, {"02.mp3", "Canção de Alvito"}, {"11.mp3", "Valsa em Fá# Menor"}, {"06.mp3", "Moinho da Azinheira"}};
    private static int faixa; private int daSala;
    private boolean musica(int cena) { return cena == Lisboa.CENA && Cena.ALTAS[cena].ha(this); }
    private MediaPlayer guitarra(int sala) {
        MediaPlayer m = new MediaPlayer(); daSala = sala;
        try {
            m.setAudioAttributes(acorda ? ALARME : TIPO); m.setAudioSessionId(sala); m.setDataSource(Cena.ALTAS[Lisboa.CENA].em(this, MUSICAS[faixa][0])); m.prepare();
            m.setOnCompletionListener(x -> { if (toca == x) seguinte(); }); return m;
        } catch (java.io.IOException | RuntimeException e) { m.release(); return null; }
    }
    /** Acabou uma música: começa a que vem a seguir, e depois da última volta à primeira. */
    private void seguinte() {
        faixa = (faixa + 1) % MUSICAS.length; MediaPlayer velho = toca; if (coluna != null) { coluna.solta(); coluna = null; } manda(null, -1);
        toca = null; int n = ++ordem, sala = daSala; velho.release();
        Filme.ABRE.execute(() -> { MediaPlayer nova = guitarra(sala); h.post(() -> {
            if (n != ordem) { if (nova != null) nova.release(); return; } toca = nova; if (toca == null) { acaba(); return; }
            coluna = new Coluna(daSala, toca); toca.setWakeMode(this, PowerManager.PARTIAL_WAKE_LOCK); poeVolume(); toca.start(); manda(toca, qual); titulo(qual); getSystemService(NotificationManager.class).notify(1, aviso(qual));
        }); });
    }
    private void titulo(int cena) {
        boolean g = musica(cena); sessao.setMetadata(new MediaMetadata.Builder().putString(MediaMetadata.METADATA_KEY_TITLE, g ? MUSICAS[faixa][1] : Cena.SONS[cena]).putString(MediaMetadata.METADATA_KEY_ARTIST, g ? "Alexandre Bateiras" : "Maré").build());
    }

    private MediaPlayer coracao(int sala) {
        MediaPlayer m = new MediaPlayer();
        try { m.setAudioAttributes(acorda ? ALARME : TIPO); m.setAudioSessionId(sala); m.setDataSource(Sporting.gravacao(this, festa).getPath()); m.prepare(); return m; } catch (java.io.IOException | RuntimeException e) { m.release(); return null; }
    }

    private Notification aviso(int cena) {
        NotificationManager n = getSystemService(NotificationManager.class);
        NotificationChannel c = new NotificationChannel("som", "Som do cenário", NotificationManager.IMPORTANCE_LOW); c.setShowBadge(false); n.createNotificationChannel(c);
        PendingIntent abre = PendingIntent.getActivity(this, 0, new Intent(this, Principal.class), PendingIntent.FLAG_IMMUTABLE);
        PendingIntent para = PendingIntent.getService(this, 1, new Intent(this, Som.class).setAction("cala"), PendingIntent.FLAG_IMMUTABLE);
        return new Notification.Builder(this, "som").setSmallIcon(R.drawable.onda).setContentTitle(musica(cena) ? MUSICAS[faixa][1] : Cena.SONS[cena]).setContentText(Som.para > 0 ? "Cala-se às " + new java.text.SimpleDateFormat("HH:mm", Palavras.PT).format(new java.util.Date(System.currentTimeMillis() + Som.para - android.os.SystemClock.elapsedRealtime())) : musica(cena) ? "Alexandre Bateiras, guitarra portuguesa" : "Maré").setContentIntent(abre).setVisibility(Notification.VISIBILITY_PUBLIC).setOngoing(true)
                .addAction(new Notification.Action.Builder(android.graphics.drawable.Icon.createWithResource(this, R.drawable.pausa), "Calar", para).build())
                .setStyle(new Notification.MediaStyle().setMediaSession(sessao.getSessionToken()).setShowActionsInCompactView(0)).build();
    }

    private void vai(float ate, int tempo, Runnable fim) {
        if (anda != null) anda.cancel();
        ValueAnimator a = ValueAnimator.ofFloat(volume, ate); anda = a; a.setDuration(tempo);
        a.addUpdateListener(x -> { volume = (float) x.getAnimatedValue(); poeVolume(); });
        if (fim != null) a.addListener(new android.animation.AnimatorListenerAdapter() { @Override public void onAnimationEnd(android.animation.Animator x) { if (anda == a) fim.run(); } });
        a.start();
    }
    /** A chuva ouve-se sempre; a trovoada cresce a partir de um quarto de carga. */
    private void poeVolume() {
        float carga = acorda ? 1 : this.carga; // a dormir com pouca bateria, o despertador ouve-se na mesma
        float t = volume * (qual == 3 ? trovoada(carga) : (float) Math.sqrt(Math.max(0, Math.min(1, (carga - .08f) / .92f)))), c = junta == null ? volume : volume * (.45f + .55f * Math.min(1, carga / .6f));
        t *= sono; c *= sono;
        try { if (toca != null) toca.setVolume(c, c); if (junta != null) junta.setVolume(t, t); } catch (IllegalStateException e) { /* já parou */ }
    }
    private void cala() { ligado = false; para = 0; h.removeCallbacks(desce); vai(0, 500, this::acaba); }
    private void larga() { ordem++; manda(null, -1); if (coluna != null) { coluna.solta(); coluna = null; } if (toca != null) { toca.release(); toca = null; } if (escuta) { unregisterReceiver(bateria); escuta = false; } if (junta != null) { junta.release(); junta = null; } }
    private void acaba() { ligado = false; acordado(); para = 0; h.removeCallbacks(desce); larga(); stopForeground(STOP_FOREGROUND_REMOVE); stopSelf(); }
    @Override public void onDestroy() {
        ligado = false; acordado(); para = 0; h.removeCallbacks(desce); if (anda != null) { ValueAnimator a = anda; anda = null; a.cancel(); } larga();
        if (vez != null) getSystemService(AudioManager.class).abandonAudioFocusRequest(vez);
        if (sessao != null) sessao.release();
        super.onDestroy();
    }
}
