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
    private float carga = 1;
    private static volatile MediaPlayer trovoes;
    private static long lido; private static float em = -1;
    private final BroadcastReceiver bateria = new BroadcastReceiver() { @Override public void onReceive(Context c, Intent i) {
        int n = i.getIntExtra(BatteryManager.EXTRA_LEVEL, 100), d = i.getIntExtra(BatteryManager.EXTRA_SCALE, 100); carga = d > 0 ? n / (float) d : 1; poeVolume();
    } };
    private MediaSession sessao;
    private AudioFocusRequest vez;
    private ValueAnimator anda;
    private float volume;
    private int qual = -1;

    static boolean ligado() { return ligado; }
    /** Em que segundo vai a gravação da trovoada, para o relâmpago vir antes do trovão; -1 se não se ouve. Só a linha que desenha pergunta. */
    static float trovoada() {
        MediaPlayer m = trovoes; long agora = android.os.SystemClock.uptimeMillis();
        if (m == null) { em = -1; lido = 0; return -1; }
        if (lido == 0 || agora - lido > 1000) { try { em = m.isPlaying() ? m.getCurrentPosition() / 1000f : -1; } catch (IllegalStateException e) { em = -1; } lido = agora; }
        return em < 0 ? -1 : em + (agora - lido) / 1000f;
    }
    static void liga(Context c, int cena) { ligado = true; c.startForegroundService(new Intent(c, Som.class).putExtra("cena", cena)); }
    static void desliga(Context c) { if (ligado) c.startService(new Intent(c, Som.class).setAction("cala")); }

    @Override public IBinder onBind(Intent i) { return null; }
    @Override public int onStartCommand(Intent i, int f, int id) {
        if (i == null || "cala".equals(i.getAction())) { if (toca == null) { ligado = false; stopSelf(); } else cala(); return START_NOT_STICKY; }
        int nova = i.getIntExtra("cena", 0);
        if (sessao == null) {
            sessao = new MediaSession(this, "Maré");
            sessao.setCallback(new MediaSession.Callback() { @Override public void onPause() { cala(); } @Override public void onStop() { cala(); } });
            sessao.setPlaybackState(new PlaybackState.Builder().setActions(PlaybackState.ACTION_PAUSE | PlaybackState.ACTION_STOP).setState(PlaybackState.STATE_PLAYING, PlaybackState.PLAYBACK_POSITION_UNKNOWN, 1).build());
            sessao.setActive(true);
        }
        sessao.setMetadata(new MediaMetadata.Builder().putString(MediaMetadata.METADATA_KEY_TITLE, Cena.SONS[nova]).putString(MediaMetadata.METADATA_KEY_ARTIST, "Maré").build());
        startForeground(1, aviso(nova), ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
        if (nova == qual && toca != null) { ligado = true; vai(1, 600, null); return START_NOT_STICKY; }
        if (vez == null) {
            // Uma chamada ou um vídeo calam o som; a voz da navegação só o baixa, e isso o sistema já faz.
            vez = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN).setAudioAttributes(TIPO).setOnAudioFocusChangeListener(q -> {
                if (toca == null) return;
                try { if (q == AudioManager.AUDIOFOCUS_LOSS) cala(); else if (q == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT) { toca.pause(); if (junta != null) junta.pause(); } else if (q == AudioManager.AUDIOFOCUS_GAIN) { toca.start(); if (junta != null) junta.start(); } } catch (IllegalStateException x) { acaba(); }
            }).build();
        }
        if (getSystemService(AudioManager.class).requestAudioFocus(vez) != AudioManager.AUDIOFOCUS_REQUEST_GRANTED) { acaba(); return START_NOT_STICKY; }
        larga(); qual = nova; volume = 0;
        toca = MediaPlayer.create(this, Cena.GRAVACOES[nova], TIPO, 0);
        if (toca == null) { acaba(); return START_NOT_STICKY; }
        toca.setWakeMode(this, PowerManager.PARTIAL_WAKE_LOCK); toca.setLooping(true); toca.setVolume(0, 0); toca.start();
        if (Cena.CARREGADAS[nova] != 0 && (junta = MediaPlayer.create(this, Cena.CARREGADAS[nova], TIPO, 0)) != null) { junta.setLooping(true); junta.setVolume(0, 0); junta.start(); trovoes = junta; registerReceiver(bateria, new IntentFilter(Intent.ACTION_BATTERY_CHANGED)); }
        ligado = true; vai(1, 1400, null);
        return START_NOT_STICKY;
    }

    private Notification aviso(int cena) {
        NotificationManager n = getSystemService(NotificationManager.class);
        NotificationChannel c = new NotificationChannel("som", "Som do cenário", NotificationManager.IMPORTANCE_LOW); c.setShowBadge(false); n.createNotificationChannel(c);
        PendingIntent abre = PendingIntent.getActivity(this, 0, new Intent(this, Principal.class), PendingIntent.FLAG_IMMUTABLE);
        PendingIntent para = PendingIntent.getService(this, 1, new Intent(this, Som.class).setAction("cala"), PendingIntent.FLAG_IMMUTABLE);
        return new Notification.Builder(this, "som").setSmallIcon(R.drawable.onda).setContentTitle(Cena.SONS[cena]).setContentIntent(abre).setVisibility(Notification.VISIBILITY_PUBLIC).setOngoing(true)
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
        float k = Math.max(0, Math.min(1, (carga - .25f) / .65f)), t = volume * k * k * (3 - 2 * k), c = junta == null ? volume : volume * (.45f + .55f * Math.min(1, carga / .6f));
        try { if (toca != null) toca.setVolume(c, c); if (junta != null) junta.setVolume(t, t); } catch (IllegalStateException e) { /* já parou */ }
    }
    private void cala() { ligado = false; vai(0, 500, this::acaba); }
    private void larga() { if (toca != null) { toca.release(); toca = null; } if (junta != null) { trovoes = null; unregisterReceiver(bateria); junta.release(); junta = null; } }
    private void acaba() { ligado = false; larga(); stopForeground(STOP_FOREGROUND_REMOVE); stopSelf(); }
    @Override public void onDestroy() {
        ligado = false; if (anda != null) { ValueAnimator a = anda; anda = null; a.cancel(); } larga();
        if (vez != null) getSystemService(AudioManager.class).abandonAudioFocusRequest(vez);
        if (sessao != null) sessao.release();
        super.onDestroy();
    }
}
