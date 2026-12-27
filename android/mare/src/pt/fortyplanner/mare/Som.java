package pt.fortyplanner.mare;

import android.animation.ValueAnimator;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.MediaMetadata;
import android.media.MediaPlayer;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.os.IBinder;
import android.os.PowerManager;

/** O som do cenário. Continua noutras aplicações e com o ecrã bloqueado; cala-se com um toque no cenário ou no comando do ecrã bloqueado. */
public final class Som extends Service {
    private static boolean ligado;
    private static final AudioAttributes TIPO = new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build();
    private MediaPlayer toca;
    private MediaSession sessao;
    private AudioFocusRequest vez;
    private ValueAnimator anda;
    private float volume;
    private int qual = -1;

    static boolean ligado() { return ligado; }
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
                try { if (q == AudioManager.AUDIOFOCUS_LOSS) cala(); else if (q == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT) toca.pause(); else if (q == AudioManager.AUDIOFOCUS_GAIN) toca.start(); } catch (IllegalStateException x) { acaba(); }
            }).build();
        }
        if (getSystemService(AudioManager.class).requestAudioFocus(vez) != AudioManager.AUDIOFOCUS_REQUEST_GRANTED) { acaba(); return START_NOT_STICKY; }
        larga(); qual = nova; volume = 0;
        toca = MediaPlayer.create(this, Cena.GRAVACOES[nova], TIPO, 0);
        if (toca == null) { acaba(); return START_NOT_STICKY; }
        toca.setWakeMode(this, PowerManager.PARTIAL_WAKE_LOCK); toca.setLooping(true); toca.setVolume(0, 0); toca.start(); ligado = true; vai(1, 1400, null);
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
        a.addUpdateListener(x -> { volume = (float) x.getAnimatedValue(); if (toca != null) try { toca.setVolume(volume, volume); } catch (IllegalStateException e) { /* já parou */ } });
        if (fim != null) a.addListener(new android.animation.AnimatorListenerAdapter() { @Override public void onAnimationEnd(android.animation.Animator x) { if (anda == a) fim.run(); } });
        a.start();
    }
    private void cala() { ligado = false; vai(0, 500, this::acaba); }
    private void larga() { if (toca != null) { toca.release(); toca = null; } }
    private void acaba() { ligado = false; larga(); stopForeground(STOP_FOREGROUND_REMOVE); stopSelf(); }
    @Override public void onDestroy() {
        ligado = false; if (anda != null) { ValueAnimator a = anda; anda = null; a.cancel(); } larga();
        if (vez != null) getSystemService(AudioManager.class).abandonAudioFocusRequest(vez);
        if (sessao != null) sessao.release();
        super.onDestroy();
    }
}
