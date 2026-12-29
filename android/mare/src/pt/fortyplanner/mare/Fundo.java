package pt.fortyplanner.mare;

import android.animation.ValueAnimator;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.hardware.display.DisplayManager;
import android.os.BatteryManager;
import android.service.wallpaper.WallpaperService;
import android.view.Display;
import android.view.SurfaceHolder;
import android.view.animation.DecelerateInterpolator;

import java.util.Calendar;

/** O mesmo cenário como fundo animado, para o ecrã bloqueado. Só trabalha enquanto se vê. */
public final class Fundo extends WallpaperService {
    @Override public Engine onCreateEngine() { return new Motor(); }

    private final class Motor extends Engine {
        private Cena cena;
        private int qual = -1, formato, w, a;
        private boolean vesse, ouve; // vesse: o sistema diz que está à vista; ouve: está à vista e com o ecrã aceso
        private final DisplayManager.DisplayListener ecra = new DisplayManager.DisplayListener() { @Override public void onDisplayAdded(int d) { } @Override public void onDisplayRemoved(int d) { } @Override public void onDisplayChanged(int d) { if (d == Display.DEFAULT_DISPLAY) acerta(); } };
        private boolean aceso() { Display d = getSystemService(DisplayManager.class).getDisplay(Display.DEFAULT_DISPLAY); return d == null || d.getState() == Display.STATE_ON || d.getState() == Display.STATE_UNKNOWN; }
        private final android.os.Handler mao = new android.os.Handler(android.os.Looper.getMainLooper());
        private final Runnable reve = this::acerta;
        /** Há telemóveis que, depois de desbloquear, continuam a dizer que o fundo está à vista por trás do ecrã inicial da Maré. Ficavam dois cenários a desenhar ao mesmo tempo, um deles sem ninguém o ver. */
        private boolean tapado() {
            if (isPreview() || getSystemService(android.app.KeyguardManager.class).isKeyguardLocked()) return false;
            android.content.pm.ResolveInfo r = getPackageManager().resolveActivity(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME), android.content.pm.PackageManager.MATCH_DEFAULT_ONLY);
            return r != null && r.activityInfo != null && getPackageName().equals(r.activityInfo.packageName);
        }
        private final BroadcastReceiver chave = new BroadcastReceiver() { @Override public void onReceive(Context c, Intent i) {
            if (!Intent.ACTION_USER_PRESENT.equals(i.getAction())) acerta(); mao.postDelayed(reve, 700); mao.postDelayed(reve, 2500); // ao desbloquear, espera que o ecrã bloqueado acabe de sair
        } };
        private float carga = 1;
        private float[] agora, alvo;
        private ValueAnimator anda;
        private final BroadcastReceiver tempo = new BroadcastReceiver() { @Override public void onReceive(Context c, Intent i) {
            if (Intent.ACTION_BATTERY_CHANGED.equals(i.getAction())) { int n = i.getIntExtra(BatteryManager.EXTRA_LEVEL, 100), d = i.getIntExtra(BatteryManager.EXTRA_SCALE, 100); carga = d > 0 ? n / (float) d : 1; vai(false); }
            else { if (qual != escolhida()) { renova(); if (cena != null && ouve) { cena.garante(); cena.mostra(); vai(true); } } if (cena != null) cena.luz(Calendar.getInstance()); } // à meia-noite de ano novo, o fogo de artifício
        } };

        @Override public void onCreate(SurfaceHolder s) { super.onCreate(s); Falhas.atento(getApplicationContext()); setTouchEventsEnabled(false); carga = Cena.bateria(Fundo.this); poe(); getSystemService(DisplayManager.class).registerDisplayListener(ecra, mao); IntentFilter f = new IntentFilter(Intent.ACTION_USER_PRESENT); f.addAction(Intent.ACTION_SCREEN_ON); f.addAction(Intent.ACTION_SCREEN_OFF); registerReceiver(chave, f); }
        private int escolhida() { return Cena.escolhida(Fundo.this); }
        private void poe() { qual = escolhida(); cena = Cena.fora(getDisplayContext() == null ? Fundo.this : getDisplayContext(), qual, getSurfaceHolder()); agora = alvo = null; }
        private void tira() { if (anda != null) anda.cancel(); if (cena == null) return; getSurfaceHolder().removeCallback(cena); cena.esconde(); cena.acaba(); cena = null; }
        @Override public void onSurfaceChanged(SurfaceHolder s, int f, int l, int h) { super.onSurfaceChanged(s, f, l, h); formato = f; w = l; a = h; alvo = null; vai(false); }

        private void renova() { tira(); poe(); if (w > 0) { cena.surfaceCreated(getSurfaceHolder()); cena.surfaceChanged(getSurfaceHolder(), formato, w, a); } }
        @Override public void onVisibilityChanged(boolean v) { vesse = v; acerta(); }
        /** Com o ecrã apagado, ou só com as horas acesas, não se desenha nada, mesmo que o sistema diga que está à vista. O mesmo por trás do ecrã inicial da Maré. */
        private void acerta() {
            if (cena == null) return; boolean v = vesse && aceso() && !tapado();
            if (v && qual != escolhida()) renova(); // o cenário mudou desde a última vez
            if (v == ouve) return;
            ouve = v;
            if (v) {
                IntentFilter f = new IntentFilter(Intent.ACTION_BATTERY_CHANGED); f.addAction(Intent.ACTION_TIME_TICK); f.addAction(Intent.ACTION_TIME_CHANGED); registerReceiver(tempo, f);
                cena.luz(Calendar.getInstance()); cena.garante(); cena.mostra(); if (alvo != null) agora = cena.chega(alvo); vai(true);
            } else { unregisterReceiver(tempo); if (anda != null) anda.cancel(); cena.esconde(); }
        }
        private void vai(boolean devagar) {
            if (cena == null || w == 0) return;
            float[] n = w > a ? cena.deitado(Cena.LARGO * w / a, carga) : cena.fechadura(Cena.LARGO * a / w, carga); if (agora == null) agora = cena.chega(n);
            alvo = n; if (anda != null) anda.cancel(); float[] de = agora.clone();
            anda = ValueAnimator.ofFloat(0, 1); anda.setDuration(devagar ? 1500 : 650); anda.setInterpolator(new DecelerateInterpolator(2));
            anda.addUpdateListener(x -> { float f = (float) x.getAnimatedValue(); for (int i = 0; i < de.length; i++) agora[i] = de[i] + (n[i] - de[i]) * f; if (cena != null) cena.estado(agora); }); anda.start();
        }
        @Override public void onDestroy() { getSystemService(DisplayManager.class).unregisterDisplayListener(ecra); unregisterReceiver(chave); mao.removeCallbacks(reve); if (ouve) { unregisterReceiver(tempo); ouve = false; } tira(); super.onDestroy(); }
    }
}
