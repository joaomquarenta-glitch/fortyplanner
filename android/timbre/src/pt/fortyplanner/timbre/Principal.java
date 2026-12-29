package pt.fortyplanner.timbre;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.PowerManager;
import android.provider.Settings;
import android.view.Display;
import android.view.Gravity;
import android.view.HapticFeedbackConstants;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

/** O ecrã principal: a placa de som, as quatro cordas, o botão de comparar e o de ligar. */
public final class Principal extends Activity {
    private Gosto g; private Placa placa; private TextView titulo, sub, compara; private LinearLayout cartao, cordas, preparo; private FrameLayout raiz; private LinearLayout papel; private View vaga; private TextView vivo; private boolean claro; private final float[] forca = new float[4]; private ImageView liga; private final Corda[] c = new Corda[4]; private int saida = -1; private boolean segura; private final Runnable muda = this::acerta, vigia = this::vigia; private boolean toca; private final int[] onde = new int[2]; private java.util.function.Consumer<Display> brilho;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b); g = new Gosto(this); claro = g.claro(); getWindow().setDecorFitsSystemWindows(false); Ui.tema(this, claro); if (!claro && Build.VERSION.SDK_INT >= 34) getWindow().setColorMode(ActivityInfo.COLOR_MODE_HDR); depressa();
        raiz = new FrameLayout(this); placa = new Placa(this); placa.setContentDescription("Figura feita pelo som que está a tocar"); raiz.addView(placa, new FrameLayout.LayoutParams(-1, -1));
        LinearLayout cima = Ui.coluna(this); LinearLayout l = Ui.fila(this); l.setGravity(Gravity.TOP); titulo = Ui.texto(this, "", claro ? 30 : 34, claro ? 500 : 600, Ui.BRANCO); titulo.setTypeface(Ui.estreita(this, 600)); titulo.setLetterSpacing(-.005f); l.addView(titulo, new LinearLayout.LayoutParams(0, -2, 1));
        ImageView def = Ui.botaoRedondo(this, R.drawable.i_ajusta, "Definições", 48, 12, v -> startActivity(new Intent(this, Definicoes.class))); LinearLayout.LayoutParams dp = Ui.lp(px(48), px(48)); dp.leftMargin = px(12); dp.topMargin = px(-4); dp.rightMargin = px(-10); l.addView(def, dp);
        if (claro) { LinearLayout e = Ui.fila(this); e.addView(Ui.etiqueta(this, "Saída do som"), new LinearLayout.LayoutParams(0, -2, 1)); vivo = Ui.etiqueta(this, ""); e.addView(vivo); l.removeView(def); def.setColorFilter(0xFF4A4F5B); LinearLayout.LayoutParams ep = Ui.lp(px(44), px(44)); ep.leftMargin = px(6); ep.rightMargin = px(-12); e.addView(def, ep); cima.addView(e); }
        cima.addView(l); sub = Ui.texto(this, "", 16, 400, Ui.SUAVE); cima.addView(sub, Ui.todo(this, 8)); if (claro) { papel = cima; vaga = new View(this); cima.addView(vaga, new LinearLayout.LayoutParams(-1, 0, 1)); cima.setPadding(px(20), px(8), px(20), px(18)); } else raiz.addView(cima, new FrameLayout.LayoutParams(-1, -2, Gravity.TOP));

        LinearLayout baixo = Ui.coluna(this); LinearLayout f = Ui.fila(this);
        compara = Ui.texto(this, "Segura para ouvir o original", 16, 600, Ui.BRANCO); compara.setGravity(Gravity.CENTER); compara.setMinHeight(px(60)); compara.setBackground(Ui.toque(this, 0, 30)); compara.setClickable(true); compara.setOnTouchListener(this::compara);
        compara.setOnClickListener(v -> { if (!toca && !segura) { Intent i = spotify(); if (i != null) startActivity(i); return; } segura = !segura; Motor.compara(segura); acerta(); }); f.addView(compara, new LinearLayout.LayoutParams(0, px(60), 1));
        liga = Ui.botaoRedondo(this, R.drawable.i_liga, "Som melhorado", 60, 17, v -> { v.performHapticFeedback(HapticFeedbackConstants.CONFIRM); Motor.liga(this, !g.ligado()); Botao.acerta(this); acerta(); }); LinearLayout.LayoutParams lp = Ui.lp(px(60), px(60)); lp.leftMargin = px(12); f.addView(liga, lp); baixo.addView(f);
        cartao = Ui.coluna(this); cordas = claro ? Ui.coluna(this) : Ui.fila(this); String[] n = {"Graves", "Voz", "Brilho", "Noite"}; int[] z = {0, 2, 3, 1};
        for (int i = 0; i < 4; i++) { int q = i; c[i] = new Corda(this, n[i], z[i], i == 0 || i == 2, 0, v -> { if (saida >= 0) { g.ajuste(saida, q, v); Motor.mudou(); } }); if (claro) { LinearLayout.LayoutParams k = Ui.lp(-1, px(50)); if (i > 0) k.topMargin = px(12); cordas.addView(c[i], k); } else cordas.addView(c[i], new LinearLayout.LayoutParams(0, px(212), 1)); }
        if (!claro) cordas.setPadding(px(6), px(16), px(6), px(12)); cartao.addView(cordas, new LinearLayout.LayoutParams(-1, -2)); preparo = Ui.coluna(this); preparo.setPadding(px(24), px(24), px(24), px(24)); cartao.addView(preparo, new LinearLayout.LayoutParams(-1, -2)); baixo.addView(cartao, Ui.todo(this, claro ? 16 : 12)); if (claro) { baixo.addView(papel, 0, new LinearLayout.LayoutParams(-1, 0, 1)); ((LinearLayout.LayoutParams) f.getLayoutParams()).topMargin = px(16); compara.setGravity(Gravity.CENTER_VERTICAL); compara.setPadding(px(20), 0, px(18), 0); compara.setTextSize(15); compara.setCompoundDrawablePadding(px(10)); } raiz.addView(baixo, new FrameLayout.LayoutParams(-1, claro ? -1 : -2, Gravity.BOTTOM));
        raiz.setOnApplyWindowInsetsListener((v, w) -> { android.graphics.Insets i = w.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout()); if (claro) baixo.setPadding(px(18), i.top + px(12), px(18), i.bottom + px(18)); else { cima.setPadding(px(24), i.top + px(20), px(24), 0); baixo.setPadding(px(16), 0, px(16), i.bottom + px(16)); } return w; });
        // os vidros são desenhados pela placa gráfica, por baixo das letras: dobram e desfocam a cena a sério
        raiz.getViewTreeObserver().addOnPreDrawListener(() -> { if (claro) relevos(); else { vidro(0, compara, 30); vidro(1, liga, 30); vidro(2, cartao, 34); } return true; });
        setContentView(raiz); preparo(g.p.getBoolean("comecou", false) ? -1 : 0);
    }
    private int px(float x) { return Ui.dp(this, x); }
    private void vidro(int i, View v, float raio) { v.getLocationInWindow(onde); float[] z = placa.vidros[i]; z[0] = onde[0]; z[1] = onde[1]; z[2] = v.getWidth(); z[3] = v.getHeight(); z[4] = Math.min(px(raio), v.getHeight() / 2f); z[5] = v.isShown() ? 1 : 0; }

    /** No tema claro os botões afundam-se de verdade: a força vai de 1, saído, a -1, premido. */
    private void relevos() {
        boolean on = g.ligado(); float[] quer = {segura ? -1 : 1, on ? -1 : 1}; for (int i = 0; i < 2; i++) forca[i] = forca[i] == 0 ? quer[i] : forca[i] + (quer[i] - forca[i]) * .24f;
        vidro(0, compara, 22); vidro(1, liga, 30); vidro(2, cartao, 28); vidro(3, papel, 30); placa.vidros[0][5] *= forca[0]; placa.vidros[1][5] *= forca[1]; if (cordas.isShown()) placa.vidros[2][5] = 0; placa.vidros[3][5] *= -1; for (int i = 0; i < 4; i++) { vidro(4 + i, c[i], 25); placa.vidros[4 + i][5] *= -1; }
        vaga.getLocationInWindow(onde); placa.figura[0] = onde[0] + vaga.getWidth() / 2f; placa.figura[1] = onde[1] + vaga.getHeight() / 2f + px(6); placa.figura[2] = Math.max(1, Math.min(vaga.getWidth(), vaga.getHeight() - px(16)) / 2f);
    }
    private android.graphics.drawable.Drawable bola(boolean cheia, int cor) { android.graphics.drawable.GradientDrawable b = new android.graphics.drawable.GradientDrawable(); b.setShape(android.graphics.drawable.GradientDrawable.OVAL); if (cheia) b.setColor(cor); else b.setStroke(px(1.5f), 0xFF8A8F9B); b.setBounds(0, 0, px(10), px(10)); return b; }

    /** Pede o ritmo mais alto que o ecrã oferece: 120 ou 144, conforme o telemóvel deixar. */
    private void depressa() {
        Display d = getDisplay(); if (d == null) return; Display.Mode m = d.getMode(), alto = m; for (Display.Mode x : d.getSupportedModes()) if (x.getPhysicalWidth() == m.getPhysicalWidth() && x.getPhysicalHeight() == m.getPhysicalHeight() && x.getRefreshRate() > alto.getRefreshRate() + .5f) alto = x;
        WindowManager.LayoutParams p = getWindow().getAttributes(); p.preferredDisplayModeId = alto.getModeId(); getWindow().setAttributes(p); if (placa != null) placa.ritmo(alto.getRefreshRate());
    }
    @SuppressLint("ClickableViewAccessibility") private boolean compara(View v, MotionEvent e) {
        int a = e.getActionMasked(); if (!toca && !segura) { if (a == MotionEvent.ACTION_DOWN) v.setPressed(true); else if (a == MotionEvent.ACTION_UP || a == MotionEvent.ACTION_CANCEL) { v.setPressed(false); if (a == MotionEvent.ACTION_UP) v.performClick(); } return true; } if (a == MotionEvent.ACTION_DOWN || a == MotionEvent.ACTION_UP || a == MotionEvent.ACTION_CANCEL) { boolean s = a == MotionEvent.ACTION_DOWN; v.setPressed(s); if (s != segura) { segura = s; v.performHapticFeedback(s ? HapticFeedbackConstants.GESTURE_START : HapticFeedbackConstants.GESTURE_END); Motor.compara(s); acerta(); } } return true;
    }

    /** Com o ecrã aberto, confirma a cada segundo se há música. */
    private void vigia() { Motor.mudou(); raiz.postDelayed(vigia, 1000); }
    private Intent spotify() { return getPackageManager().getLaunchIntentForPackage("com.spotify.music"); }

    private void acerta() {
        boolean ligado = g.ligado(); Motor.Estado e = ligado ? Motor.estado : null; Saida s = e != null ? e.saida : Saida.agora(this, g); int al = g.alcance(); titulo.setText(s.nome); toca = e != null && e.toca;
        String q = e == null || e.quem == null ? "A música" : "O " + e.quem; if (al == Gosto.TUDO) q = "Tudo o que toca";
        sub.setText(!g.p.getBoolean("comecou", false) ? "Primeiro, um teste rápido" : !ligado ? "O som está como vem de origem" : segura ? "A ouvir o original" : e == null ? "A ligar…" : e.porReabrir ? "Fecha e volta a abrir a aplicação que está a tocar, para a afinação entrar" : e.atua && e.toca ? q + " está com a afinação " + (s.qual == Afina.XM5 ? "dos teus Sony" : s.qual == Afina.ALTIFALANTES ? "dos altifalantes" : "que escolheste") : e.toca ? "Esta aplicação não deixa melhorar o som" : "Pronto. Põe música a tocar no Spotify e volta aqui para comparar");
        if (s.qual != saida) { saida = s.qual; for (int i = 0; i < 4; i++) c[i].poe(g.ajuste(saida, i)); }
        int cor = !ligado || segura ? 3 : s.qual; placa.cor = cor; placa.solta = segura; placa.calma = !ligado; int k = new int[]{0xFF6FF0C0, 0xFF7DB8FF, 0xFFC0A6FF, 0xFF9AA6B8}[cor]; if (claro) { k = cor == 3 ? 0xFF6B707C : Ui.LARANJA; compara.setCompoundDrawables(null, null, toca || segura ? bola(segura, Ui.LARANJA) : null, null); boolean soa = ligado && toca; vivo.setText(!ligado ? "Desligado" : segura ? "Original" : soa ? "A tocar" : "Sem música"); vivo.setCompoundDrawablePadding(px(7)); vivo.setCompoundDrawables(bola(soa && !segura, Ui.LARANJA), null, null, null); }
        for (Corda x : c) { x.cor = k; x.setEnabled(ligado); x.setAlpha(ligado ? 1 : .45f); x.invalidate(); } liga.setColorFilter(ligado ? claro ? Ui.LARANJA : k : claro ? 0xFF6B707C : 0xFF9AA6B8); liga.setStateDescription(ligado ? "Ligado" : "Desligado"); boolean pode = ligado && (toca || segura || spotify() != null); compara.setEnabled(pode); compara.setAlpha(pode ? 1 : .45f); compara.setText(segura ? "Larga para voltar" : !ligado || toca ? "Segura para ouvir o original" : spotify() != null ? "Abrir o Spotify" : "À espera de música");
    }

    // ---------- da primeira vez ----------
    private void preparo(int passo) {
        cordas.setVisibility(passo < 0 ? View.VISIBLE : View.GONE); preparo.setVisibility(passo < 0 ? View.GONE : View.VISIBLE); ((View) compara.getParent()).setVisibility(passo < 0 ? View.VISIBLE : View.GONE); preparo.removeAllViews(); if (passo < 0) return; int al = g.alcance();
        switch (passo) {
            case 0: cartao("Vamos ver o que o teu telemóvel deixa", "Vais ouvir um sopro baixinho durante uns segundos. O Timbre mede se consegue mudar esse som.\n\nO Android vai pedir autorização para o áudio e chama-lhe microfone. O microfone não é usado e nada é gravado.", "Começar", () -> requestPermissions(new String[]{android.Manifest.permission.RECORD_AUDIO, android.Manifest.permission.POST_NOTIFICATIONS}, 1)); break;
            case 1: cartao("A medir…", "Deixa o telemóvel tocar o sopro até ao fim.", null, null); break;
            case 2: cartao(al == Gosto.TUDO ? "Funciona em todo o telemóvel" : al == Gosto.ALGUMAS ? "Funciona nas aplicações que o permitem" : "Não consegui confirmar", al == Gosto.TUDO ? "O teu OPPO deixou mudar o som geral. A afinação entra em tudo o que tocar." : al == Gosto.ALGUMAS ? "O teu OPPO deixa mudar o som de cada aplicação que o anuncia. O Spotify costuma fazê-lo; o YouTube não. Nas definições podes tentar em todo o telemóvel." : "A medida não mostrou diferença. O Timbre vai tentar na mesma quando puseres música: segura o botão de comparar e ouve se muda.", "Continuar", () -> preparo(3)); break;
            default: cartao("Falta deixar o Timbre ligado", "Para a afinação não se desligar com o ecrã apagado, o Android tem de deixar o Timbre trabalhar em segundo plano. Gasta mais bateria.", "Permitir", () -> { fim(); bateria(this); });
        }
    }
    private void cartao(String t, String x, String b, Runnable o) { TextView a = Ui.texto(this, t, 23, 600, Ui.BRANCO); a.setTypeface(Ui.estreita(this, 600)); preparo.addView(a); preparo.addView(Ui.texto(this, x, 16, 400, claro ? Ui.SUAVE : 0xFFD2DBE8), Ui.todo(this, 12)); if (b != null) preparo.addView(Ui.botao(this, b, true, o), Ui.todo(this, 24)); }
    private void fim() { g.p.edit().putBoolean("comecou", true).apply(); preparo(-1); Motor.acorda(this); Ouve.comeca(this); acerta(); }
    @SuppressLint("BatteryLife") static void bateria(Activity a) { if (!a.getSystemService(PowerManager.class).isIgnoringBatteryOptimizations(a.getPackageName())) try { a.startActivity(new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + a.getPackageName()))); } catch (RuntimeException x) { /* faz-se nas definições do telemóvel */ } }
    @Override public void onRequestPermissionsResult(int q, String[] p, int[] r) {
        if (checkSelfPermission(android.Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) { preparo(3); return; }
        preparo(1); new Thread(() -> { int a = Prova.corre(); g.p.edit().putInt("alcance", a).apply(); runOnUiThread(() -> { if (!isDestroyed()) preparo(2); }); }).start();
    }

    @Override protected void onResume() { super.onResume(); if (g.claro() != claro) { recreate(); return; } Motor.ouvem.add(muda); if (g.p.getBoolean("comecou", false)) { Motor.acorda(this); Ouve.comeca(this); } Versao.espreita(this); raiz.removeCallbacks(vigia); raiz.postDelayed(vigia, 1000); depressa(); acerta(); if (Build.VERSION.SDK_INT >= 34 && getDisplay().isHdrSdrRatioAvailable()) { brilho = d -> placa.brilho(d.getHdrSdrRatio()); getDisplay().registerHdrSdrRatioChangedListener(getMainExecutor(), brilho); } for (Corda x : c) { x.viva = true; x.invalidate(); } }
    @Override protected void onPause() { super.onPause(); raiz.removeCallbacks(vigia); Motor.ouvem.remove(muda); Ouve.para(); if (segura) { segura = false; Motor.compara(false); } if (brilho != null) { getDisplay().unregisterHdrSdrRatioChangedListener(brilho); brilho = null; } for (Corda x : c) x.viva = false; Definicoes.medido = placa.graos > 0 ? String.format(Ui.PT, "%.0f imagens por segundo e %,d grãos de luz", placa.imagens, placa.graos) + (placa.hdr ? ", com brilho HDR" : "") : ""; }
}
