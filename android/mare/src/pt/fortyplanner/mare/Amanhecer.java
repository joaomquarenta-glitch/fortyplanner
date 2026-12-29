package pt.fortyplanner.mare;

import android.app.Activity;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.graphics.Color;
import android.graphics.Typeface;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.view.Gravity;
import android.view.HapticFeedbackConstants;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import java.text.SimpleDateFormat;
import java.util.Date;

/** O ecrã de acordar: aparece por cima do ecrã bloqueado, quase às escuras, e clareia com o som. */
public final class Amanhecer extends Activity {
    private FrameLayout tudo; private Cena cena; private View noite; private TextView hora; private LinearLayout meio;
    private int qual; private long comeca; private float subida; private boolean ouviu, ensaio;
    private final Handler h = new Handler(Looper.getMainLooper());

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b); setShowWhenLocked(true); setTurnScreenOn(true);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); getWindow().setDecorFitsSystemWindows(false);
        if (android.os.Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(0, () -> { });
        monta(getIntent());
    }
    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); if (cena != null) { cena.esconde(); cena.solta(); } monta(i); if (cena != null) { cena.garante(); cena.mostra(); } }
    private void monta(Intent i) {
        qual = i.getIntExtra("cena", 0); ensaio = i.getBooleanExtra("ensaio", false); subida = Som.subida(ensaio); comeca = SystemClock.elapsedRealtime(); ouviu = false;
        tudo = new FrameLayout(this); tudo.setBackgroundColor(Color.BLACK); cena = Cena.nova(this, qual); tudo.addView(cena);
        noite = new View(this); noite.setBackgroundColor(Color.BLACK); tudo.addView(noite);
        meio = new LinearLayout(this); meio.setOrientation(LinearLayout.VERTICAL); meio.setGravity(Gravity.CENTER_HORIZONTAL | Gravity.BOTTOM); tudo.addView(meio);
        tudo.addOnLayoutChangeListener((v, x, y, r, f, ax, ay, ar, af) -> { if (r - x != ar - ax || f - y != af - ay) v.post(this::arruma); });
        setContentView(tudo);
        WindowInsetsController c = getWindow().getInsetsController(); if (c != null) { c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE); c.hide(WindowInsets.Type.systemBars()); }
        h.removeCallbacks(clareia); clareia.run();
    }
    private void arruma() {
        int l = tudo.getWidth(), a = tudo.getHeight(); if (l == 0 || a == 0) return; float u = Math.min(l, a) / 1272f; meio.removeAllViews();
        meio.setPadding(Math.round(90 * u), 0, Math.round(90 * u), Math.round((l > a ? 90 : 210) * u));
        cena.estado(l > a ? cena.deitado(l / u, 1) : cena.fechadura(a / u, 1));
        hora = texto("", 76, 500, u); meio.addView(hora, em(u, 100, 0));
        meio.addView(texto("Bom dia", 190, 560, u), em(u, 250, 40));
        LinearLayout fila = new LinearLayout(this); fila.setGravity(Gravity.CENTER); meio.addView(fila, em(u, 190, 90));
        fila.addView(botao("Mais 10 minutos", u, false, () -> { if (!ensaio) Acorda.mais(this, 10); acaba(); })); View espaco = new View(this); fila.addView(espaco, new LinearLayout.LayoutParams(Math.round(40 * u), 1)); fila.addView(botao("Já acordei", u, true, () -> { if (!ensaio) Acorda.levantou(this); acaba(); }));
        horas();
    }
    private LinearLayout.LayoutParams em(float u, float alto, float topo) { LinearLayout.LayoutParams l = new LinearLayout.LayoutParams(-1, Math.round(alto * u)); l.topMargin = Math.round(topo * u); return l; }
    private TextView texto(String s, float tam, int peso, float u) {
        TextView v = new TextView(this); v.setText(s); v.setTypeface(new Typeface.Builder(getAssets(), "letra.ttf").setFontVariationSettings("'wght' " + peso).build()); v.setTextSize(0, tam * u); v.setIncludeFontPadding(false); v.setGravity(Gravity.CENTER); v.setSingleLine(true);
        v.setTextColor(Luz.TINTA); v.setShadowLayer(24 * u, 0, 2 * u, 0xA0100B20); return v;
    }
    private TextView botao(String s, float u, boolean cheio, Runnable toque) {
        TextView v = texto(s, 60, 500, u); android.graphics.drawable.GradientDrawable d = new android.graphics.drawable.GradientDrawable(); d.setCornerRadius(95 * u); d.setColor(cheio ? 0xB0060A14 : 0x58060A14); v.setBackground(d);
        v.setPadding(Math.round(64 * u), 0, Math.round(64 * u), 0); v.setLayoutParams(new LinearLayout.LayoutParams(-2, Math.round(180 * u))); v.setOnClickListener(x -> { x.performHapticFeedback(HapticFeedbackConstants.CONFIRM); toque.run(); }); return v;
    }
    private void horas() { if (hora != null) hora.setText(new SimpleDateFormat("HH:mm", Palavras.PT).format(new Date())); }

    /** Do quase escuro à luz toda, ao mesmo passo do som. */
    private final Runnable clareia = new Runnable() { @Override public void run() {
        float x = Math.min(1, (SystemClock.elapsedRealtime() - comeca) / (subida * 1000)), s = x * x * (3 - 2 * x);
        noite.setAlpha(.8f * (1 - s)); WindowManager.LayoutParams l = getWindow().getAttributes(); l.screenBrightness = .02f + .98f * s; getWindow().setAttributes(l);
        // o som calou-se noutro lado (no aviso, ou ao fim de meia hora): o ecrã também se vai
        if (Som.ligado()) ouviu = true; else if (ouviu) { finish(); return; }
        h.postDelayed(this, x < 1 ? 100 : 1000);
    } };
    private void acaba() { Som.desliga(this); finish(); }

    private final BroadcastReceiver tempo = new BroadcastReceiver() { @Override public void onReceive(Context c, Intent i) { horas(); } };
    @Override protected void onStart() { super.onStart(); registerReceiver(tempo, new IntentFilter(Intent.ACTION_TIME_TICK)); cena.garante(); cena.mostra(); horas(); }
    @Override protected void onStop() { super.onStop(); unregisterReceiver(tempo); cena.esconde(); }
    @Override protected void onDestroy() { h.removeCallbacksAndMessages(null); cena.solta(); super.onDestroy(); }
    /** Um gesto para trás, a dormir, não pode calar o despertador. */
    @SuppressWarnings("deprecation") @Override public void onBackPressed() { }
}
