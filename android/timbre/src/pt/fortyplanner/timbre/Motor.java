package pt.fortyplanner.timbre;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.media.AudioDeviceCallback;
import android.media.AudioDeviceInfo;
import android.media.AudioManager;
import android.media.AudioPlaybackConfiguration;
import android.media.audiofx.AudioEffect;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.IBinder;
import android.os.Looper;
import android.util.Log;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Fica ligado em segundo plano: sabe quem está a tocar e por onde, e põe a afinação certa. */
public final class Motor extends Service {
    static final String LIGA = "liga", DESLIGA = "desliga", PLATEIA = "pt.fortyplanner.plateia";
    /** O que o ecrã mostra. */
    static final class Estado { Saida saida; String quem; boolean ligado, atua, toca, porReabrir; Afina afina; int sessao; }
    static volatile Estado estado; static Motor eu; static final List<Runnable> ouvem = new ArrayList<>(); private static final Handler ecra = new Handler(Looper.getMainLooper());

    private Gosto g; private AudioManager am; private HandlerThread fio; private Handler h; private final Map<Integer, String> sessoes = new LinkedHashMap<>(); private final Map<Integer, Efeito> efeitos = new LinkedHashMap<>(); private boolean compara, prova; private int tenta; private String aviso = "";

    static void acorda(Context c) { if (new Gosto(c).ligado()) try { c.startForegroundService(new Intent(c, Motor.class)); } catch (RuntimeException x) { Log.w("Timbre", "não arrancou", x); } }
    static void liga(Context c, boolean s) { new Gosto(c).p.edit().putBoolean("ligado", s).apply(); if (s) acorda(c); else if (eu != null) eu.stopSelf(); else mostra(null); }
    static void mudou() { Motor m = eu; if (m != null) m.h.post(m::acerta); }
    static void compara(boolean s) { Motor m = eu; if (m != null) m.h.post(() -> { m.compara = s; m.acerta(); }); }
    /** Durante o teste, sai da frente. */
    static void prova(boolean s) { Motor m = eu; if (m != null) m.h.post(() -> { m.prova = s; m.acerta(); }); }
    private static void mostra(Estado e) { estado = e; ecra.post(() -> { for (Runnable r : new ArrayList<>(ouvem)) r.run(); }); }

    private final Runnable outra = this::acerta; // o aviso chega às vezes antes de a música contar como a tocar
    private final BroadcastReceiver ouve = new BroadcastReceiver() {
        @Override public void onReceive(Context c, Intent i) {
            int s = i.getIntExtra(AudioEffect.EXTRA_AUDIO_SESSION, AudioEffect.ERROR); String p = i.getStringExtra(AudioEffect.EXTRA_PACKAGE_NAME); if (s <= 0) return; boolean abre = AudioEffect.ACTION_OPEN_AUDIO_EFFECT_CONTROL_SESSION.equals(i.getAction());
            h.post(() -> { tenta = 0; if (abre) { sessoes.remove(s); sessoes.put(s, p == null ? "" : p); } else sessoes.remove(s); guarda(); acerta(); });
        }
    };
    private final AudioDeviceCallback aparelhos = new AudioDeviceCallback() {
        @Override public void onAudioDevicesAdded(AudioDeviceInfo[] d) { depois(); }
        @Override public void onAudioDevicesRemoved(AudioDeviceInfo[] d) { depois(); }
        private void depois() { acerta(); h.postDelayed(Motor.this::acerta, 900); } // o caminho do som muda um instante depois do aviso
    };
    private final AudioManager.AudioPlaybackCallback tocam = new AudioManager.AudioPlaybackCallback() { @Override public void onPlaybackConfigChanged(List<AudioPlaybackConfiguration> l) { acerta(); h.removeCallbacks(outra); h.postDelayed(outra, 800); } };

    @Override public void onCreate() {
        super.onCreate(); g = new Gosto(this); am = getSystemService(AudioManager.class); fio = new HandlerThread("motor"); fio.start(); h = new Handler(fio.getLooper()); eu = this; h.post(this::lembra);
        getSystemService(NotificationManager.class).createNotificationChannel(new NotificationChannel("motor", "Som melhorado", NotificationManager.IMPORTANCE_LOW));
        IntentFilter f = new IntentFilter(AudioEffect.ACTION_OPEN_AUDIO_EFFECT_CONTROL_SESSION); f.addAction(AudioEffect.ACTION_CLOSE_AUDIO_EFFECT_CONTROL_SESSION); registerReceiver(ouve, f, Context.RECEIVER_EXPORTED);
        am.registerAudioDeviceCallback(aparelhos, h); am.registerAudioPlaybackCallback(tocam, h);
    }
    @Override public int onStartCommand(Intent i, int m, int n) {
        startForeground(1, aviso("Pronto para a próxima música"), ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
        if (i != null && DESLIGA.equals(i.getAction())) { liga(this, false); Botao.acerta(this); return START_NOT_STICKY; }
        h.post(this::acerta); return START_STICKY;
    }
    @Override public IBinder onBind(Intent i) { return null; }
    @Override public void onDestroy() {
        eu = null; unregisterReceiver(ouve); am.unregisterAudioDeviceCallback(aparelhos); am.unregisterAudioPlaybackCallback(tocam);
        h.post(() -> { for (Efeito e : efeitos.values()) e.fecha(); efeitos.clear(); mostra(null); }); fio.quitSafely(); super.onDestroy();
    }

    /** Põe tudo de acordo com o que está a acontecer agora. Corre sempre no mesmo fio. */
    private void acerta() {
        if (eu != this) return; Saida s = Saida.agora(this, g); Afina a = compara ? Afina.original() : g.afina(s.qual); boolean tudo = g.alcance() == Gosto.TUDO, plateia = sessoes.containsValue(PLATEIA);
        List<Integer> quero = new ArrayList<>(); if (!prova) { if (tudo) { if (!plateia) quero.add(0); } else for (Map.Entry<Integer, String> e : sessoes.entrySet()) if (!PLATEIA.equals(e.getValue())) quero.add(e.getKey()); } // a Plateia já traz a sua própria afinação
        efeitos.entrySet().removeIf(e -> { if (quero.contains(e.getKey())) return false; e.getValue().fecha(); return true; });
        for (int q : quero) {
            Efeito e = efeitos.get(q);
            try { if (e == null) { e = new Efeito(q, a); efeitos.put(q, e); } else e.afina(a); if (!e.d.getEnabled()) e.d.setEnabled(true); }
            catch (RuntimeException x) { Log.w("Timbre", "sessão " + q, x); if (e != null) { e.fecha(); efeitos.remove(q); } if (tenta++ < 6) { h.removeCallbacks(outra); h.postDelayed(outra, 700L * tenta); } }
        }
        Estado n = new Estado(); n.saida = s; n.ligado = true; n.toca = am.isMusicActive(); n.afina = a; for (Efeito e : efeitos.values()) if (e.atua()) { n.atua = true; n.sessao = e.sessao; }
        for (String p : sessoes.values()) n.quem = nome(p); n.porReabrir = n.toca && !n.atua && !tudo && sessoes.isEmpty(); mostra(n);
        String t = plateia ? "A Plateia usa a sua própria afinação" : n.atua && n.toca ? "A melhorar " + (n.quem == null || tudo ? "o som do telemóvel" : n.quem) + ", " + s.nome : "Pronto, " + s.nome;
        if (!t.equals(aviso)) { aviso = t; getSystemService(NotificationManager.class).notify(1, aviso(t)); }
    }
    // As sessões só são anunciadas uma vez. Guardam-se para o caso de o Android reiniciar o Timbre a meio da música; depois de reiniciar o telemóvel já não valem.
    private int arranque() { return android.provider.Settings.Global.getInt(getContentResolver(), android.provider.Settings.Global.BOOT_COUNT, -1); }
    private void guarda() { while (sessoes.size() > 12) sessoes.remove(sessoes.keySet().iterator().next()); StringBuilder b = new StringBuilder().append(arranque()); for (Map.Entry<Integer, String> e : sessoes.entrySet()) b.append(' ').append(e.getKey()).append('|').append(e.getValue()); g.p.edit().putString("sessoes", b.toString()).apply(); }
    private void lembra() { String[] q = g.p.getString("sessoes", "").split(" "); if (!q[0].equals(String.valueOf(arranque()))) return; for (int i = 1; i < q.length; i++) { int k = q[i].indexOf('|'); if (k > 0) try { sessoes.put(Integer.parseInt(q[i].substring(0, k)), q[i].substring(k + 1)); } catch (NumberFormatException x) { /* guardado a meio */ } } }
    private String nome(String p) { if (p.isEmpty()) return null; try { return getPackageManager().getApplicationLabel(getPackageManager().getApplicationInfo(p, 0)).toString(); } catch (PackageManager.NameNotFoundException x) { return null; } }
    private Notification aviso(String t) {
        PendingIntent abre = PendingIntent.getActivity(this, 0, new Intent(this, Principal.class), PendingIntent.FLAG_IMMUTABLE), para = PendingIntent.getService(this, 1, new Intent(this, Motor.class).setAction(DESLIGA), PendingIntent.FLAG_IMMUTABLE);
        return new Notification.Builder(this, "motor").setSmallIcon(R.drawable.i_grao).setContentTitle(t).setContentIntent(abre).setOngoing(true).setShowWhen(false).setColor(0xFF5FA8FF).addAction(new Notification.Action.Builder(null, "Desligar", para).build()).build();
    }
}
