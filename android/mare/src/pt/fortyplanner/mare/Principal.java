package pt.fortyplanner.mare;

import android.animation.ValueAnimator;
import android.app.Activity;
import android.app.AlertDialog;
import android.app.role.RoleManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.content.pm.LauncherApps;
import android.graphics.Typeface;
import android.graphics.Rect;
import android.media.MediaPlayer;
import android.os.BatteryManager;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.Process;
import android.os.UserHandle;
import android.provider.Settings;
import android.text.Editable;
import android.text.InputType;
import android.text.TextWatcher;
import android.text.format.DateFormat;
import android.view.Gravity;
import android.view.HapticFeedbackConstants;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.animation.DecelerateInterpolator;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputMethodManager;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;

/** O ecrã inicial: mar em cima, palavras na areia. */
public class Principal extends Activity {
    private static final int SOMBRA = 0xF0081440;
    private Mar mar;
    private FrameLayout tudo, folha;
    private TextView hora, data;
    private LinearLayout grelha, recados, lista;
    private EditText procura;
    private int aberta = -1, topoBarra, fundoBarra, teclado;
    private float u = 1, sobe = .1f, alvo = -1, carga = 1;
    private Luz luz;
    private List<Palavras.App> apps = new ArrayList<>();
    private MediaPlayer ondas;
    private boolean som;
    private ValueAnimator mare;
    private final List<TextView> tintas = new ArrayList<>();
    private final Handler h = new Handler(Looper.getMainLooper());
    private SharedPreferences p;
    private Typeface normal, media, forte;

    /** O Maré escolhe a grossura das letras: a opção de texto a negrito do telemóvel fazia-as tocar umas nas outras. */
    @Override protected void attachBaseContext(Context c) {
        super.attachBaseContext(c);
        android.content.res.Configuration k = new android.content.res.Configuration(); k.fontScale = 0; k.fontWeightAdjustment = 0; applyOverrideConfiguration(k);
    }

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        p = getSharedPreferences("mare", 0);
        normal = letra(400); media = letra(500); forte = letra(560);
        getWindow().setDecorFitsSystemWindows(false);
        tudo = new FrameLayout(this); mar = new Mar(this); mar.querForte(brilho()); folha = new FrameLayout(this);
        tudo.addView(mar); tudo.addView(folha); setContentView(tudo);
        tudo.setOnApplyWindowInsetsListener((v, i) -> {
            topoBarra = i.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout()).top;
            fundoBarra = i.getInsets(WindowInsets.Type.systemBars()).bottom; teclado = i.getInsets(WindowInsets.Type.ime()).bottom;
            v.post(this::arruma); return WindowInsets.CONSUMED;
        });
        folha.setOnTouchListener(new View.OnTouchListener() {
            float x0, y0; boolean longo; final Runnable segura = () -> { longo = true; folha.performHapticFeedback(HapticFeedbackConstants.LONG_PRESS); menu(); };
            @Override public boolean onTouch(View v, MotionEvent e) {
                switch (e.getActionMasked()) {
                    case MotionEvent.ACTION_DOWN: x0 = e.getX(); y0 = e.getY(); longo = false; h.postDelayed(segura, 500); return true;
                    case MotionEvent.ACTION_MOVE: if (Math.hypot(e.getX() - x0, e.getY() - y0) > 40 * u) h.removeCallbacks(segura); return true;
                    case MotionEvent.ACTION_CANCEL: h.removeCallbacks(segura); return true;
                    case MotionEvent.ACTION_UP:
                        h.removeCallbacks(segura); if (longo) return true;
                        if (y0 - e.getY() > 160 * u) { if (aberta < 0) abre(Palavras.TUDO); return true; }
                        if (Math.hypot(e.getX() - x0, e.getY() - y0) > 40 * u) return true;
                        if (aberta >= 0) fecha(); else if (e.getY() < agua()) ouve(!som);
                        return true;
                    default: return true;
                }
            }
        });
        getSystemService(LauncherApps.class).registerCallback(mudaram, h);
        getOnBackInvokedDispatcherSeguro();
        carrega();
    }

    private void getOnBackInvokedDispatcherSeguro() {
        if (android.os.Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(0, this::volta);
    }
    @SuppressWarnings("deprecation") @Override public void onBackPressed() { volta(); }
    /** «Voltar» fecha a palavra aberta. Sem nada aberto, só sai se o Maré não for o ecrã inicial. */
    private void volta() { if (aberta >= 0) fecha(); else if (!eInicial()) finish(); }

    private Typeface letra(int peso) { return new Typeface.Builder(getAssets(), "letra.ttf").setFontVariationSettings("'wght' " + peso).build(); }

    private final LauncherApps.Callback mudaram = new LauncherApps.Callback() {
        @Override public void onPackageRemoved(String s, UserHandle x) { carrega(); }
        @Override public void onPackageAdded(String s, UserHandle x) { carrega(); }
        @Override public void onPackageChanged(String s, UserHandle x) { carrega(); }
        @Override public void onPackagesAvailable(String[] s, UserHandle x, boolean r) { carrega(); }
        @Override public void onPackagesUnavailable(String[] s, UserHandle x, boolean r) { carrega(); }
    };
    private void carrega() {
        new Thread(() -> { List<Palavras.App> n = Palavras.todas(getApplicationContext()); h.post(() -> { apps = n; if (aberta >= 0) enche(); }); }).start();
    }

    // ---------- Texto ----------
    private TextView texto(String s, float tam, Typeface t) {
        TextView v = new TextView(this); v.setText(s); v.setTypeface(t); v.setTextSize(0, tam * u); v.setIncludeFontPadding(false); v.setGravity(Gravity.CENTER_VERTICAL); v.setSingleLine(true); v.setLetterSpacing(.008f);
        v.setEllipsize(android.text.TextUtils.TruncateAt.END); return v;
    }
    private TextView botao(String s, float tam, Typeface t, Runnable toque) {
        TextView v = texto(s, tam, t); tintas.add(v); if (luz != null) v.setTextColor(luz.tinta);
        v.setOnClickListener(x -> toque.run()); v.setDefaultFocusHighlightEnabled(false);
        v.setOnTouchListener((x, e) -> { int a = e.getActionMasked(); if (a == MotionEvent.ACTION_DOWN) { x.performHapticFeedback(HapticFeedbackConstants.CONTEXT_CLICK); x.animate().alpha(.45f).setDuration(60); } else if (a == MotionEvent.ACTION_UP || a == MotionEvent.ACTION_CANCEL) x.animate().alpha(1).setDuration(160); return false; });
        return v;
    }
    private int e(float v) { return Math.round(v * u); }
    private FrameLayout.LayoutParams em(int w, int a, int g, int x, int topo, int fundo) { FrameLayout.LayoutParams l = new FrameLayout.LayoutParams(w, a, g); l.setMargins(x, topo, 0, fundo); return l; }

    /** Desenha tudo outra vez, à medida do ecrã. */
    private int larguraAnt, topoAnt, fundoAnt;
    private void arruma() {
        int w = tudo.getWidth(); if (w == 0) return;
        if (w != larguraAnt || topoBarra != topoAnt || fundoBarra != fundoAnt || grelha == null) {
            larguraAnt = w; topoAnt = topoBarra; fundoAnt = fundoBarra; u = w / 1272f;
            folha.removeAllViews(); tintas.clear(); lista = null; procura = null;
            hora = texto("", 330, normal); hora.setTextColor(-1); hora.setShadowLayer(e(34), 0, 0, SOMBRA); hora.setPadding(e(40), e(40), e(40), 0); hora.setGravity(Gravity.TOP);
            data = texto("", 58, forte); data.setTextColor(-1); data.setShadowLayer(e(20), 0, 0, SOMBRA); data.setPadding(e(40), e(24), e(40), e(24));
            int y = Math.max(e(110), topoBarra - e(10));
            folha.addView(hora, em(-2, -2, Gravity.TOP, e(56), y, 0)); folha.addView(data, em(-2, -2, Gravity.TOP, e(60), y + e(374), 0));
            grelha = new LinearLayout(this);
            for (int c = 0; c < 2; c++) {
                LinearLayout col = new LinearLayout(this); col.setOrientation(LinearLayout.VERTICAL);
                for (int l = 0; l < 5; l++) {
                    int qual = c * 5 + l; TextView v = botao(Palavras.NOMES[qual], 104, media, () -> abre(qual));
                    v.setOnLongClickListener(x -> { List<Palavras.App> d = Palavras.de(apps, qual); if (qual != Palavras.TUDO && !d.isEmpty()) lanca(d.get(0), x); return true; });
                    col.addView(v, new LinearLayout.LayoutParams(e(540), e(150)));
                }
                grelha.addView(col, new LinearLayout.LayoutParams(e(560), -2));
            }
            folha.addView(grelha, em(-2, -2, Gravity.BOTTOM, e(96), 0, fundoBarra + e(80)));
            recados = new LinearLayout(this); recados.setOrientation(LinearLayout.VERTICAL);
            folha.addView(recados, em(-2, -2, Gravity.BOTTOM, e(100), 0, fundoBarra + e(80 + 750 + 24)));
            relogio(); poeRecados(); for (View v : new View[]{grelha, recados, hora, data}) depressa(v);
            if (aberta >= 0) { int a = aberta; aberta = -1; abre(a); }
        }
        if (procura != null) { FrameLayout.LayoutParams l = (FrameLayout.LayoutParams) procura.getLayoutParams(); l.bottomMargin = Math.max(teclado, fundoBarra) + e(24); procura.setLayoutParams(l); View r = (View) lista.getParent(); FrameLayout.LayoutParams k = (FrameLayout.LayoutParams) r.getLayoutParams(); k.bottomMargin = l.bottomMargin + e(170); r.setLayoutParams(k); }
        vaiPara(false);
    }

    private void relogio() {
        if (hora == null) return;
        Calendar c = Calendar.getInstance(); luz = Luz.agora(c); mar.luz(luz.v);
        hora.setText(new SimpleDateFormat(DateFormat.is24HourFormat(this) ? "HH:mm" : "h:mm", Palavras.PT).format(c.getTime()));
        if (!som) data.setText(new SimpleDateFormat("EEEE, d 'de' MMMM", Palavras.PT).format(c.getTime()));
        for (TextView v : tintas) v.setTextColor(luz.tinta);
        if (procura != null) pintaProcura();
        pintaHora();
    }
    /** Ícones do sistema escuros sobre a areia de dia, claros sobre o mar e à noite. */
    private void barras() {
        int a = WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS, b = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS;
        getWindow().getInsetsController().setSystemBarsAppearance(luz.escuro ? 0 : a | (naAreia ? b : 0), a | b);
    }

    // ---------- O que fica na areia ----------
    private void poeRecados() {
        if (recados == null) return;
        for (int i = 0; i < recados.getChildCount(); i++) tintas.remove(recados.getChildAt(i));
        recados.removeAllViews();
        if (!eInicial()) recado("Usar como ecrã inicial", this::pedeInicial);
        else if (!p.getBoolean("ouviu", false)) recado("Toca no mar para o ouvires", () -> ouve(true));
        vaiPara(false);
    }
    private void recado(String s, Runnable r) { recados.addView(botao(s, 56, media, r), new LinearLayout.LayoutParams(-2, e(118))); }

    // ---------- A maré ----------
    private static final float VAZIA = .36f;
    private boolean naAreia;
    /** Quando a água desce muito, a hora fica sobre a areia e passa à cor das palavras. */
    private void pintaHora() {
        if (hora == null || luz == null) return;
        boolean t = naAreia && !luz.escuro; int c = t ? luz.tinta : -1;
        hora.setTextColor(c); data.setTextColor(c); int s = t ? 0xFFE6DACA : SOMBRA; hora.setShadowLayer(e(34), 0, 0, s); data.setShadowLayer(e(20), 0, 0, s); barras();
    }
    private float linha() { return tudo.getHeight() / u; }
    private float agua() { return (1700 - sobe * Mar.ECRA) * u; }
    /** Com a bateria cheia a água chega às palavras; vazia, fica só um fio de espuma em cima. Recua mais quando a lista precisa de areia. */
    private void vaiPara(boolean devagar) {
        if (grelha == null || tudo.getHeight() == 0) return;
        float topo = aberta >= 0 ? topoLista : linha() - (fundoBarra / u + 80 + 750 + (recados.getChildCount() > 0 ? 24 + 118 * recados.getChildCount() : 0));
        float cheia = Math.max(0, (Mar.ESPUMA + 30 - (linha() - (fundoBarra / u + 80 + 750))) / Mar.ECRA), bateria = cheia + (VAZIA - cheia) * (1 - carga);
        float novo = Math.max(bateria, Math.min(.62f, (Mar.ESPUMA + 30 - topo) / Mar.ECRA));
        naAreia = novo > .27f; pintaHora();
        if (Math.abs(novo - alvo) < .002f && !devagar) return;
        alvo = novo; if (mare != null) mare.cancel();
        mare = ValueAnimator.ofFloat(sobe, novo); mare.setDuration(devagar ? 1500 : 650); mare.setInterpolator(new DecelerateInterpolator(devagar ? 2.2f : 1.6f));
        mare.addUpdateListener(a -> { sobe = (float) a.getAnimatedValue(); mar.sobe(sobe); }); 
        mare.addListener(new android.animation.AnimatorListenerAdapter() { @Override public void onAnimationStart(android.animation.Animator x) { mar.ritmo(true); } @Override public void onAnimationEnd(android.animation.Animator x) { if (x == mare) mar.ritmo(false); } }); mare.start();
    }

    // ---------- Uma palavra aberta ----------
    private float topoLista;
    private View folhaLista;
    private void abre(int qual) {
        if (grelha == null || aberta >= 0) return;
        aberta = qual; FrameLayout f = new FrameLayout(this); folhaLista = f;
        lista = new LinearLayout(this); lista.setOrientation(LinearLayout.VERTICAL);
        ScrollView r = new ScrollView(this); r.setVerticalScrollBarEnabled(false); r.setOverScrollMode(View.OVER_SCROLL_NEVER); r.setVerticalFadingEdgeEnabled(true); r.setFadingEdgeLength(e(90)); r.addView(lista); depressa(r); depressa(lista);
        boolean t = qual == Palavras.TUDO; float cabe = linha() - fundoBarra / u - 80 - 620;
        float alto = t ? cabe : Math.min(cabe, Math.max(150, linhas(Palavras.de(apps, qual), null)));
        topoLista = t ? 330 + topoBarra / u : linha() - fundoBarra / u - 80 - alto - 220;
        TextView titulo = botao(Palavras.NOMES[qual], 164, forte, this::fecha); titulo.setContentDescription("Fechar " + Palavras.NOMES[qual]);
        f.addView(titulo, em(-2, e(230), Gravity.TOP, e(94), e(topoLista), 0));
        if (t) {
            TextView v = botao("Voltar ao ecrã da OPPO", 50, media, this::escolheInicial); v.setGravity(Gravity.CENTER_VERTICAL | Gravity.END);
            FrameLayout.LayoutParams l = em(-2, e(130), Gravity.TOP | Gravity.END, 0, e(topoLista + 62), 0); l.rightMargin = e(80); f.addView(v, l);
            procura = new EditText(this); procura.setTypeface(media); procura.setTextSize(0, 60 * u); procura.setHint("Procurar"); procura.setSingleLine(true); procura.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS); procura.setImeOptions(EditorInfo.IME_ACTION_GO | EditorInfo.IME_FLAG_NO_EXTRACT_UI); procura.setPadding(e(50), 0, e(50), 0); pintaProcura();
            procura.addTextChangedListener(new TextWatcher() { public void beforeTextChanged(CharSequence s, int a, int b, int c) { } public void onTextChanged(CharSequence s, int a, int b, int c) { enche(); } public void afterTextChanged(Editable s) { } });
            procura.setOnEditorActionListener((v2, a, k) -> { List<Palavras.App> d = achadas(); if (!d.isEmpty()) lanca(d.get(0), v2); return true; });
            int fundo = Math.max(teclado, fundoBarra) + e(24);
            f.addView(procura, em(w() - e(160), e(140), Gravity.BOTTOM, e(80), 0, fundo));
            f.addView(r, em(-1, -1, Gravity.TOP, 0, e(topoLista + 240), fundo + e(170)));
        } else f.addView(r, em(-1, e(alto), Gravity.TOP, 0, e(topoLista + 220), 0));
        lista.setPadding(e(98), 0, 0, e(20)); folha.addView(f); depressa(f); enche();
        f.setAlpha(0); f.setTranslationY(e(90)); f.animate().alpha(1).translationY(0).setDuration(320).setInterpolator(new DecelerateInterpolator(1.8f));
        some(grelha, true); some(recados, true); boolean tapa = topoLista < 1400; some(hora, tapa); some(data, tapa); barras();
        vaiPara(false);
    }
    /** Pede ao ecrã a fluidez máxima enquanto esta vista se move. */
    private static void depressa(View v) { if (android.os.Build.VERSION.SDK_INT >= 35) v.setRequestedFrameRate(View.REQUESTED_FRAME_RATE_CATEGORY_HIGH); }
    private int w() { return tudo.getWidth(); }
    private void some(View v, boolean sai) {
        v.animate().cancel();
        if (sai) v.animate().alpha(0).setDuration(140).withEndAction(() -> v.setVisibility(View.INVISIBLE)); else { v.setVisibility(View.VISIBLE); v.animate().alpha(1).setDuration(260).withEndAction(null); }
    }
    private void fecha() {
        if (aberta < 0) return;
        aberta = -1; View f = folhaLista; folhaLista = null;
        if (procura != null) getSystemService(InputMethodManager.class).hideSoftInputFromWindow(procura.getWindowToken(), 0);
        procura = null; lista = null; limpaTintas((ViewGroup) f);
        f.animate().alpha(0).translationY(e(60)).setDuration(150).withEndAction(() -> folha.removeView(f));
        for (View v : new View[]{grelha, recados, hora, data}) some(v, false);
        barras(); vaiPara(false);
    }
    private void limpaTintas(ViewGroup g) { for (int i = 0; i < g.getChildCount(); i++) { View v = g.getChildAt(i); if (v instanceof ViewGroup) limpaTintas((ViewGroup) v); else tintas.remove(v); } }
    private void pintaProcura() {
        procura.setTextColor(luz.tinta); procura.setHintTextColor((luz.tinta & 0xFFFFFF) | 0xB0000000);
        android.graphics.drawable.GradientDrawable d = new android.graphics.drawable.GradientDrawable(); d.setCornerRadius(e(70)); d.setColor((luz.tinta & 0xFFFFFF) | 0x1C000000); procura.setBackground(d);
    }
    private List<Palavras.App> achadas() {
        String q = procura == null ? "" : Palavras.limpa(procura.getText().toString()); List<Palavras.App> comeca = new ArrayList<>(), tem = new ArrayList<>();
        for (Palavras.App a : Palavras.de(apps, aberta)) if (q.isEmpty() || a.limpo.startsWith(q)) comeca.add(a); else if (a.limpo.contains(q)) tem.add(a);
        comeca.addAll(tem); return comeca;
    }
    private void enche() {
        if (lista == null) return;
        limpaTintas(lista); lista.removeAllViews(); List<Palavras.App> d = achadas();
        if (aberta != Palavras.TUDO) linhas(d, lista);
        else for (Palavras.App a : d) lista.addView(nome(a, 88), new LinearLayout.LayoutParams(-1, e(146)));
        if (d.isEmpty()) lista.addView(botao(aberta == Palavras.TUDO ? "Não encontro essa aplicação" : "Ainda não há nada aqui. Em Tudo, segura numa aplicação para a trazeres.", 56, media, () -> { }), new LinearLayout.LayoutParams(-1, e(150)));
        for (int i = 0; i < lista.getChildCount() && d.isEmpty(); i++) { ((TextView) lista.getChildAt(i)).setSingleLine(false); }
    }
    private TextView nome(Palavras.App a, float tam) {
        TextView v = botao(a.nome, tam, normal, () -> { }); v.setOnClickListener(x -> lanca(a, x)); v.setOnLongClickListener(x -> { opcoes(a); return true; }); return v;
    }
    /** Nomes lado a lado, como escritos na areia: as linhas de cima, com os que mais usas, são maiores. Devolve a altura; sem «onde», só mede. */
    private float linhas(List<Palavras.App> d, LinearLayout onde) {
        android.text.TextPaint t = new android.text.TextPaint(); t.setTypeface(normal); t.setLetterSpacing(.008f);
        float[] tam = {116, 98, 84}, alt = {176, 156, 146}; float x = 0, total = 0, cabe = 1272 - 98 - 82; int l = -1; LinearLayout fila = null;
        for (Palavras.App a : d) {
            int k = Math.min(2, Math.max(0, l)); t.setTextSize(tam[k]); float larg = t.measureText(a.nome);
            if (l < 0 || x + larg > cabe) {
                l++; k = Math.min(2, l); x = 0; total += alt[k]; t.setTextSize(tam[k]); larg = t.measureText(a.nome);
                if (onde != null) { fila = new LinearLayout(this); onde.addView(fila, new LinearLayout.LayoutParams(-1, e(alt[k]))); }
            }
            if (onde != null) { TextView v = nome(a, tam[k]); v.setPadding(0, 0, e(70), 0); fila.addView(v, new LinearLayout.LayoutParams(-2, -1)); }
            x += larg + 70;
        }
        return total + 20;
    }
    private void lanca(Palavras.App a, View v) {
        Palavras.usou(p, a);
        Rect r = new Rect(); v.getGlobalVisibleRect(r);
        try { getSystemService(LauncherApps.class).startMainActivity(a.info.getComponentName(), Process.myUserHandle(), r, android.app.ActivityOptions.makeScaleUpAnimation(v, 0, 0, v.getWidth(), v.getHeight()).toBundle()); }
        catch (RuntimeException x) { carrega(); aviso("Não consegui abrir " + a.nome + "."); }
    }
    private void opcoes(Palavras.App a) {
        boolean pri = p.contains("primeira:" + a.id);
        new AlertDialog.Builder(this).setTitle(a.nome).setItems(new String[]{"Mudar de palavra", pri ? "Tirar do primeiro lugar" : "Pôr em primeiro lugar", "Informações da aplicação"}, (d, i) -> {
            if (i == 0) new AlertDialog.Builder(this).setTitle(a.nome + " fica em").setItems(java.util.Arrays.copyOf(Palavras.NOMES, Palavras.TUDO), (d2, k) -> { p.edit().putInt("palavra:" + a.id, k).apply(); carrega(); }).show();
            else if (i == 1) { SharedPreferences.Editor ed = p.edit(); if (pri) ed.remove("primeira:" + a.id); else ed.putBoolean("primeira:" + a.id, true); ed.apply(); carrega(); }
            else getSystemService(LauncherApps.class).startAppDetailsActivity(a.info.getComponentName(), Process.myUserHandle(), null, null);
        }).show();
    }

    // ---------- Ecrã inicial ----------
    private boolean eInicial() { return getSystemService(RoleManager.class).isRoleHeld(RoleManager.ROLE_HOME); }
    private void pedeInicial() {
        RoleManager r = getSystemService(RoleManager.class);
        try { if (r.isRoleAvailable(RoleManager.ROLE_HOME)) { startActivityForResult(r.createRequestRoleIntent(RoleManager.ROLE_HOME), 1); return; } } catch (RuntimeException e) { /* segue para as definições */ }
        escolheInicial();
    }
    @Override protected void onActivityResult(int q, int r, Intent i) { if (q == 1 && !eInicial()) escolheInicial(); }
    private void escolheInicial() {
        for (String s : new String[]{Settings.ACTION_HOME_SETTINGS, Settings.ACTION_MANAGE_DEFAULT_APPS_SETTINGS, Settings.ACTION_SETTINGS}) try { startActivity(new Intent(s).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); return; } catch (RuntimeException e) { /* tenta a seguinte */ }
    }
    private void menu() {
        List<String> linhas = new ArrayList<>(java.util.Arrays.asList(som ? "Calar o mar" : "Ouvir o mar", "Voltar ao ecrã da OPPO", "Definições do telemóvel"));
        if (mar.temForte()) linhas.add(brilho() ? "Desligar o brilho forte da espuma" : "Ligar o brilho forte da espuma");
        new AlertDialog.Builder(this).setTitle("Maré").setItems(linhas.toArray(new String[0]), (d, i) -> {
            if (i == 0) ouve(!som); else if (i == 1) escolheInicial(); else if (i == 3) { p.edit().putBoolean("brilho", !brilho()).apply(); mar.querForte(brilho()); } else startActivity(new Intent(Settings.ACTION_SETTINGS));
        }).show();
    }
    private boolean brilho() { return p.getBoolean("brilho", true); }
    private void aviso(String s) { android.widget.Toast.makeText(this, s, android.widget.Toast.LENGTH_LONG).show(); }

    // ---------- Som do mar ----------
    private void ouve(boolean liga) {
        if (liga == som) return;
        som = liga;
        if (liga) {
            if (!p.getBoolean("ouviu", false)) { p.edit().putBoolean("ouviu", true).apply(); poeRecados(); }
            try { ondas = MediaPlayer.create(this, R.raw.ondas, new android.media.AudioAttributes.Builder().setUsage(android.media.AudioAttributes.USAGE_MEDIA).setContentType(android.media.AudioAttributes.CONTENT_TYPE_MUSIC).build(), 0); ondas.setLooping(true); ondas.setVolume(0, 0); ondas.start(); volume(0, 1); data.setText("a ouvir o mar"); } catch (RuntimeException e) { som = false; }
        } else { volume(1, 0); }
        relogio();
    }
    private void volume(float de, float ate) {
        MediaPlayer m = ondas; if (m == null) return;
        if (ate == 0) ondas = null;
        ValueAnimator a = ValueAnimator.ofFloat(de, ate); a.setDuration(ate == 0 ? 500 : 1400);
        a.addUpdateListener(x -> { try { float v = (float) x.getAnimatedValue(); m.setVolume(v, v); } catch (IllegalStateException e) { /* já parou */ } });
        if (ate == 0) a.addListener(new android.animation.AnimatorListenerAdapter() { @Override public void onAnimationEnd(android.animation.Animator y) { m.release(); } });
        a.start();
    }

    // ---------- Vida ----------
    private final BroadcastReceiver tempo = new BroadcastReceiver() {
        @Override public void onReceive(Context c, Intent i) {
            if (Intent.ACTION_BATTERY_CHANGED.equals(i.getAction())) { int n = i.getIntExtra(BatteryManager.EXTRA_LEVEL, 100), d = i.getIntExtra(BatteryManager.EXTRA_SCALE, 100); carga = d > 0 ? n / (float) d : 1; vaiPara(false); }
            else relogio();
        }
    };
    @Override protected void onStart() {
        super.onStart();
        IntentFilter f = new IntentFilter(Intent.ACTION_BATTERY_CHANGED); f.addAction(Intent.ACTION_TIME_TICK); f.addAction(Intent.ACTION_TIME_CHANGED); f.addAction(Intent.ACTION_TIMEZONE_CHANGED);
        registerReceiver(tempo, f);
        relogio(); poeRecados(); mar.garante(); mar.mostra();
        // Ao acender, a água chega: vem de mais longe e assenta onde a bateria manda.
        if (aberta < 0 && alvo >= 0) { sobe = Math.min(.62f, alvo + .10f); mar.sobe(sobe); vaiPara(true); }
    }
    @Override protected void onStop() { super.onStop(); unregisterReceiver(tempo); ouve(false); mar.esconde(); if (aberta >= 0) fecha(); }
    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); fecha(); }
    @Override public void onTrimMemory(int n) { super.onTrimMemory(n); if (n >= TRIM_MEMORY_BACKGROUND) mar.solta(); }
    @Override protected void onDestroy() { getSystemService(LauncherApps.class).unregisterCallback(mudaram); mar.solta(); super.onDestroy(); }
}
