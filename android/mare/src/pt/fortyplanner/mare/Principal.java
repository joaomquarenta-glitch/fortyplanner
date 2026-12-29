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

/** O ecrã inicial: um cenário vivo e, por cima, só palavras. */
public class Principal extends Activity {
    private Cena cena;
    private int qual; // o cenário que se vê
    private FrameLayout tudo, folha, painel; // painel: onde ficam as palavras; deitado, só a parte direita
    private boolean deitado;
    private LinearLayout pe; // atualizar, data e passos
    private TextView data, dia, versao, versaoNota, passos, passosNota;
    private LinearLayout grelha, recados, lista;
    private EditText procura;
    private int aberta = -1, topoBarra, fundoBarra, dirBarra, teclado;
    private float u = 1, carga = 1;
    private float[] agora, alvo;
    private List<Palavras.App> apps = new ArrayList<>();
    private ValueAnimator mare;
    private final Handler h = new Handler(Looper.getMainLooper());
    private SharedPreferences p;
    private Typeface normal, media, forte;

    /** O Maré escolhe a grossura das letras: a opção de texto a negrito do telemóvel fazia-as tocar umas nas outras. */
    @Override protected void attachBaseContext(Context c) {
        super.attachBaseContext(c);
        android.content.res.Configuration k = new android.content.res.Configuration(); k.fontScale = 0; k.fontWeightAdjustment = 0; applyOverrideConfiguration(k);
    }

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b); Falhas.atento(getApplicationContext());
        p = getSharedPreferences("mare", 0);
        normal = letra(400); media = letra(500); forte = letra(560);
        getWindow().setDecorFitsSystemWindows(false);
        tudo = new FrameLayout(this); carga = Cena.bateria(this); qual = Cena.escolhida(this); cena = Cena.nova(this, qual); janela(); cena.querForte(brilho()); folha = new Folha(this);
        ((Folha) folha).aoSubir = () -> { if (aberta < 0 && grelha != null && montra == null) { folha.performHapticFeedback(HapticFeedbackConstants.CONTEXT_CLICK); abre(Palavras.TUDO); escreve(); } }; ((Folha) folha).quanto = () -> 90 * u;
        tudo.addView(cena); tudo.addView(folha); setContentView(tudo);
        tudo.setOnApplyWindowInsetsListener((v, i) -> {
            topoBarra = i.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout()).top;
            fundoBarra = i.getInsets(WindowInsets.Type.systemBars()).bottom; dirBarra = i.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout()).right; teclado = i.getInsets(WindowInsets.Type.ime()).bottom;
            v.post(this::arruma); return WindowInsets.CONSUMED;
        });
        tudo.addOnLayoutChangeListener((v, a, b1, c, d, a0, b0, c0, d0) -> { if (c - a != c0 - a0) v.post(this::arruma); });
        folha.setOnTouchListener(new View.OnTouchListener() {
            float x0, y0; boolean longo; final Runnable segura = () -> { longo = true; folha.performHapticFeedback(HapticFeedbackConstants.LONG_PRESS); menu(); };
            @Override public boolean onTouch(View v, MotionEvent e) {
                switch (e.getActionMasked()) {
                    case MotionEvent.ACTION_DOWN: x0 = e.getX(); y0 = e.getY(); longo = false; h.postDelayed(segura, 500); return true;
                    case MotionEvent.ACTION_MOVE: if (!((Folha) v).subiu && ((Folha) v).sobe(e)) { h.removeCallbacks(segura); return true; } if (Math.hypot(e.getX() - x0, e.getY() - y0) > 40 * u) h.removeCallbacks(segura); return true;
                    case MotionEvent.ACTION_CANCEL: h.removeCallbacks(segura); return true;
                    case MotionEvent.ACTION_UP:
                        h.removeCallbacks(segura); if (longo) return true;
                        if (((Folha) v).subiu) return true;
                        if (Math.hypot(e.getX() - x0, e.getY() - y0) > 40 * u) return true;
                        if (aberta >= 0) fecha(); else if (temSom() && (deitado ? e.getX() < tudo.getWidth() - 1272 * u : e.getY() < cena.fundo() * u)) ouve(!Som.ligado());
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
    private void volta() { if (montra != null) fechaMontra(); else if (aberta >= 0) fecha(); else if (!eInicial()) finish(); }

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
        v.setTextColor(Luz.TINTA); v.setShadowLayer(16 * u, 0, 2 * u, 0x80100B20); // sombra leve, para as letras se destacarem da areia
        v.setEllipsize(android.text.TextUtils.TruncateAt.END); return v;
    }
    private TextView botao(String s, float tam, Typeface t, Runnable toque) {
        TextView v = texto(s, tam, t);
        v.setOnClickListener(x -> toque.run()); v.setDefaultFocusHighlightEnabled(false);
        v.setOnTouchListener((x, e) -> { int a = e.getActionMasked(); if (a == MotionEvent.ACTION_DOWN) { x.performHapticFeedback(HapticFeedbackConstants.CONTEXT_CLICK); x.animate().alpha(.45f).setDuration(60); } else if (a == MotionEvent.ACTION_UP || a == MotionEvent.ACTION_CANCEL) x.animate().alpha(1).setDuration(160); return false; });
        return v;
    }
    private int e(float v) { return Math.round(v * u); }
    private FrameLayout.LayoutParams em(int w, int a, int g, int x, int topo, int fundo) { FrameLayout.LayoutParams l = new FrameLayout.LayoutParams(w, a, g); l.setMargins(x, topo, 0, fundo); return l; }

    /** Desenha tudo outra vez, à medida do ecrã. */
    private int larguraAnt, topoAnt, fundoAnt, dirAnt;
    private void arruma() {
        int w = tudo.getWidth(); if (w == 0) return;
        if (w != larguraAnt || topoBarra != topoAnt || fundoBarra != fundoAnt || dirBarra != dirAnt || grelha == null) {
            boolean virou = grelha != null && deitado != w > tudo.getHeight(); deitado = w > tudo.getHeight();
            larguraAnt = w; topoAnt = topoBarra; fundoAnt = fundoBarra; dirAnt = dirBarra; u = Math.min(w, tudo.getHeight()) / 1272f;
            folha.removeAllViews(); lista = null; procura = null; if (virou) agora = alvo = null;
            // deitado, a barra de cima sai para o cenário ocupar o ecrã todo
            WindowInsetsController barra = getWindow().getInsetsController(); if (deitado) { barra.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE); barra.hide(WindowInsets.Type.statusBars()); } else barra.show(WindowInsets.Type.statusBars());
            painel = new FrameLayout(this); FrameLayout.LayoutParams k0 = new FrameLayout.LayoutParams(deitado ? e(1272) : -1, -1, Gravity.END); if (deitado) k0.rightMargin = dirBarra; folha.addView(painel, k0);
            pe = new LinearLayout(this); versao = texto("", 52, media); versaoNota = texto("", 42, normal); dia = texto("", 52, media); data = texto("", 42, normal); passos = texto("", 52, media); passosNota = texto("", 42, normal);
            coluna(Gravity.START, versao, versaoNota, this::atualiza); coluna(Gravity.CENTER_HORIZONTAL, dia, data, null); coluna(Gravity.END, passos, passosNota, this::tocaPassos);
            folha.addView(pe, em(w - e(192), e(132), Gravity.BOTTOM, e(96), 0, fundoBarra + e(36))); poeVersao(); poePassos(Passos.ultimos(p));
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
            painel.addView(grelha, em(-2, -2, Gravity.BOTTOM, e(96), 0, fundoBarra + e(PALAVRAS)));
            recados = new LinearLayout(this); recados.setOrientation(LinearLayout.VERTICAL);
            painel.addView(recados, em(-2, -2, Gravity.BOTTOM, e(100), 0, fundoBarra + e(PALAVRAS + 750 + 24)));
            relogio(); poeRecados(); for (View v : new View[]{grelha, recados, pe}) depressa(v);
            if (aberta >= 0) { int a = aberta; aberta = -1; abre(a); }
            if (montra != null) { int q = montra.qual(); fechaMontra(); escolhe(q); } // virou: as imagens e as letras são outras
        }
        if (procura != null) { FrameLayout.LayoutParams l = (FrameLayout.LayoutParams) procura.getLayoutParams(); l.bottomMargin = Math.max(teclado, fundoBarra) + e(24); procura.setLayoutParams(l); View r = (View) lista.getParent(); FrameLayout.LayoutParams k = (FrameLayout.LayoutParams) r.getLayoutParams(); k.bottomMargin = l.bottomMargin + e(170); r.setLayoutParams(k); }
        vaiPara(false);
    }

    private void relogio() {
        if (data == null) return;
        Calendar c = Calendar.getInstance(); cena.luz(c);
        if (!aCarregar) { dia.setText(new SimpleDateFormat("EEEE", Palavras.PT).format(c.getTime())); data.setText(new SimpleDateFormat("d 'de' MMMM", Palavras.PT).format(c.getTime())); }
        if (procura != null) pintaProcura();
        barras();
    }
    /** Ícones do sistema: em cima, escuros só quando o fundo é claro; em baixo, brancos como as palavras. */
    private void barras() {
        int a = WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS, b = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS;
        getWindow().getInsetsController().setSystemBarsAppearance(naAreia && montra == null ? b : 0, a | b);
    }

    // ---------- Em baixo: atualizar, data e passos ----------
    /** Uma das três colunas de baixo: uma linha maior e outra mais pequena. */
    private void coluna(int lado, TextView cima, TextView baixo, Runnable toque) {
        LinearLayout c = new LinearLayout(this); c.setOrientation(LinearLayout.VERTICAL); c.setGravity(lado | Gravity.CENTER_VERTICAL);
        for (TextView v : new TextView[]{cima, baixo}) { v.setGravity(lado | Gravity.CENTER_VERTICAL); c.addView(v, new LinearLayout.LayoutParams(-2, e(v == cima ? 70 : 58))); }
        if (toque != null) { c.setOnClickListener(x -> { x.performHapticFeedback(HapticFeedbackConstants.CONTEXT_CLICK); toque.run(); }); c.setDefaultFocusHighlightEnabled(false); }
        pe.addView(c, new LinearLayout.LayoutParams(0, -1, 1));
    }
    private void poeVersao() {
        if (versao == null) return;
        String esta = "versão " + Versao.esta(this).versionName;
        if (aTrazer >= 0) { versao.setText(trazido + "%"); versaoNota.setText(Cena.NOMES[aTrazer]); return; }
        switch (Versao.passo) {
            case A_VER: versao.setText("A ver…"); versaoNota.setText(esta); break;
            case A_DESCARREGAR: versao.setText(Versao.parte + "%"); versaoNota.setText("a descarregar"); break;
            case A_INSTALAR: versao.setText("A instalar"); versaoNota.setText("um instante"); break;
            case EM_DIA: versao.setText("Em dia"); versaoNota.setText(esta); break;
            default: versao.setText("Atualizar"); versaoNota.setText(Versao.nova == null ? esta : "há a " + Versao.nova.optString("nome"));
        }
    }
    private final Versao.Ecra ecra = new Versao.Ecra() {
        @Override public void mudou() { poeVersao(); }
        @Override public void diz(String s) { aviso(s); }
        @Override public void confirma() {
            Intent i = Versao.pergunta; if (i == null) return;
            Versao.pergunta = null; try { startActivity(i); } catch (RuntimeException e) { Versao.passo = Versao.Passo.PARADO; poeVersao(); aviso("O telemóvel não abriu a instalação. Toca outra vez em «Atualizar»."); }
        }
    };
    private boolean aAutorizar;
    /** Da primeira vez, o Android quer que se autorize o Maré a instalar; depois de autorizado, segue sozinho. */
    private void atualiza() {
        if (Versao.ocupado() || Pacote.ocupado()) return;
        if (getPackageManager().canRequestPackageInstalls()) { Versao.atualiza(this); return; }
        aAutorizar = true; aviso("Liga «Permitir desta fonte» e volta atrás. É só desta vez.");
        try { startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, android.net.Uri.fromParts("package", getPackageName(), null))); } catch (RuntimeException e) { aAutorizar = false; }
    }

    private void poePassos(long n) {
        if (passos == null) return;
        boolean ha = Passos.ha(this), pode = ha && Passos.pode(this); ((View) passos.getParent()).setVisibility(ha ? View.VISIBLE : View.INVISIBLE);
        passos.setText(!pode ? "Passos" : n < 0 ? "…" : String.format(Palavras.PT, "%,d", n).replaceAll("[^0-9]", "\u00a0")); passosNota.setText(!pode ? "tocar para ligar" : n == 1 ? "passo" : "passos");
    }
    private void lePassos() {
        if (!Passos.ha(this) || !Passos.pode(this)) { poePassos(-1); return; }
        poePassos(Passos.ultimos(p)); Passos.le(this, p, n -> h.post(() -> poePassos(n < 0 ? Passos.ultimos(p) : n)));
    }
    private void tocaPassos() { if (Passos.pode(this)) lePassos(); else requestPermissions(new String[]{Passos.LER}, 2); }
    @Override public void onRequestPermissionsResult(int q, String[] s, int[] r) {
        if (q != 2 || r.length == 0) return;
        if (Passos.pode(this)) { lePassos(); return; }
        if (p.getBoolean("passos:recusou", false)) // à segunda, o Android já não pergunta: abre as autorizações
            for (Intent i : new Intent[]{new Intent("android.health.connect.action.MANAGE_HEALTH_PERMISSIONS").putExtra(Intent.EXTRA_PACKAGE_NAME, getPackageName()), new Intent("android.health.connect.action.HEALTH_HOME_SETTINGS")}) try { startActivity(i); break; } catch (RuntimeException e) { /* tenta a seguinte */ }
        p.edit().putBoolean("passos:recusou", true).apply();
    }

    // ---------- O que fica na areia ----------
    private void poeRecados() {
        if (recados == null) return;
        recados.removeAllViews();
        if (!eInicial()) recado("Usar como ecrã inicial", this::pedeInicial);
        else if (Ano.aChegar(this) && !Cena.ha(this, Fogo.CENA)) recado("Trazer o fogo da passagem de ano", this::trazFogo);
        else if (temSom() && !Som.ligado() && !p.getBoolean("ouviu", false)) recado(cena.frases()[3], () -> ouve(true));
        vaiPara(false);
    }
    private void recado(String s, Runnable r) { recados.addView(botao(s, 56, media, r), new LinearLayout.LayoutParams(-2, e(118))); }

    // ---------- A bateria no cenário ----------
    /** Espaço em baixo para a data, a versão e os passos, por cima dos botões do telemóvel. */
    private static final int PALAVRAS = 222;
    private boolean naAreia;
    private static boolean perto(float[] a, float[] b) { for (int i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) >= .002f) return false; return true; }
    /** Troca o cenário e guarda a escolha. */
    private void muda(int qual) {
        if (!Cena.ha(this, qual)) { traz(qual); return; }
        p.edit().putInt("cena", qual).apply(); if (qual != Fogo.CENA && Ano.agora(this)) Ano.hojeNao(this); troca(qual);
    }
    private void troca(int qual) {
        if (qual == this.qual) return;
        this.qual = qual; if (Som.ligado()) Som.liga(this, qual, 0); if (mare != null) mare.cancel();
        // o cenário escurece até à cor do novo, troca-se, e o novo aparece por trás dela
        View veu = new View(this); veu.setBackgroundColor(Cena.CORES[qual]); veu.setAlpha(0); tudo.addView(veu, 1);
        veu.animate().alpha(1).setDuration(260).withEndAction(() -> {
            cena.esconde(); cena.solta(); tudo.removeView(cena); cena = Cena.nova(this, qual); janela(); cena.querForte(brilho()); tudo.addView(cena, 0); cena.mostra(); Energia.comeca(this, qual); h.postDelayed(this::trazAlta, 4000);
            agora = alvo = null; relogio(); poeRecados(); vaiPara(true);
            veu.animate().alpha(0).setStartDelay(350).setDuration(700).withEndAction(() -> tudo.removeView(veu));
        });
    }
    // Um cenário que ainda não está no telemóvel vem da internet; o andamento vê-se em baixo, à esquerda.
    private static int aTrazer = -1, trazido; private boolean aVista;
    private void traz(int qual) {
        if (Pacote.ocupado() || Versao.ocupado()) { aviso("Já estou a descarregar. Espera um instante."); return; }
        aTrazer = qual; trazido = 0; poeVersao();
        Cena.PACOTES[qual].traz(this, n -> { trazido = n; poeVersao(); }, bem -> {
            aTrazer = -1; poeVersao(); if (isDestroyed()) { if (bem) p.edit().putInt("cena", qual).apply(); return; }
            if (!bem) aviso("Não consegui trazer o cenário " + Cena.NOMES[qual] + ". Confirma a internet e escolhe-o outra vez.");
            else if (aVista) muda(qual); else p.edit().putInt("cena", qual).apply();
        });
    }
    /** O filme a 120 do cenário que está à vista vem sozinho. Se falhar, só volta a tentar daí a seis horas. */
    private void trazAlta() {
        int q = qual; if (!aVista || !Cena.faltaAlta(this, q) || Pacote.ocupado() || Versao.ocupado() || System.currentTimeMillis() - p.getLong("alta:" + q, 0) < 6 * 3600_000L) return;
        if (getSystemService(android.net.ConnectivityManager.class).getRestrictBackgroundStatus() == android.net.ConnectivityManager.RESTRICT_BACKGROUND_STATUS_ENABLED) return; // poupança de dados ligada
        aTrazer = q; trazido = 0; poeVersao();
        Cena.ALTAS[q].traz(this, n -> { trazido = n; poeVersao(); }, bem -> {
            aTrazer = -1; if (!bem) p.edit().putLong("alta:" + q, System.currentTimeMillis()).apply(); if (isDestroyed()) return; poeVersao();
            if (bem && aVista && qual == q) { if (q == Lisboa.CENA) { Som.outra(this, q); aviso("Lisboa já tem guitarra portuguesa."); } else { if (cena instanceof Filme) ((Filme) cena).troca(); aviso(Cena.NOMES[q] + " já anda a 120 imagens por segundo."); } } else trazAlta();
        });
    }
    // ---------- Passagem de ano ----------
    private boolean festa, engole; // festa: as palavras saíram para ele encher o ecrã
    private TextView grande;
    private void trazFogo() {
        if (Pacote.ocupado() || Versao.ocupado()) { aviso("Já estou a descarregar. Espera um instante."); return; }
        aTrazer = Fogo.CENA; trazido = 0; poeVersao(); aviso("Estou a trazer o fogo de artifício. O teu cenário fica como está.");
        Cena.PACOTES[Fogo.CENA].traz(this, n -> { trazido = n; poeVersao(); }, bem -> { aTrazer = -1; if (isDestroyed()) return; poeVersao(); poeRecados(); aviso(bem ? "Está pronto para a meia-noite de dia 31." : "Não consegui trazer o fogo de artifício. Confirma a internet e tenta outra vez."); });
    }
    private void ensaia() {
        if (!Cena.ha(this, Fogo.CENA)) { trazFogo(); return; }
        if (Som.ligado()) Som.desliga(this); Ano.ensaia(); ano(); h.postDelayed(fimEnsaio, Ano.CONTAGEM + 45_000);
    }
    private final Runnable fimEnsaio = this::acabaEnsaio;
    private void acabaEnsaio() { if (!Ano.ensaio()) return; h.removeCallbacks(fimEnsaio); Ano.acabaEnsaio(); if (Som.ligado()) Som.desliga(this); acabaFesta(); if (aVista) ano(); }
    /** A cada minuto, e ao abrir: prepara a contagem, põe o fogo de artifício ou devolve o cenário de sempre. */
    private void ano() {
        h.removeCallbacks(conta); if (!aVista) return; long f = Ano.falta(); boolean liga = Ano.ligado(this);
        if (liga && (f < 120_000 || Ano.agora(this) && Ano.passou() < 300_000)) getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else getWindow().clearFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (liga && f < 120_000) { h.postDelayed(conta, Math.max(0, f - Ano.CONTAGEM)); return; }
        if (aberta >= 0 || montra != null) return;
        if (Ano.agora(this) && Cena.ha(this, Fogo.CENA)) { if (qual != Fogo.CENA) troca(Fogo.CENA); }
        else if (!Ano.agora(this) && qual == Fogo.CENA) troca(Cena.escolhida(this)); // se foste tu a escolher o fogo, fica
        if (!festa && Ano.porFestejar(this)) feliz();
    }
    private final Runnable conta = new Runnable() { @Override public void run() {
        if (!aVista) return; long f = Ano.falta(); int s = (int) ((f + 999) / 1000);
        if (s > Ano.CONTAGEM / 1000 + 1) { if (Ano.passou() < 60_000) feliz(); else ano(); return; } // já passou da meia-noite
        if (aberta >= 0 || montra != null) { h.postDelayed(this, f + 50); return; }
        comecaFesta(); if (s >= 1) numero(String.valueOf(s), 620);
        // a troca leva pouco mais de um segundo: começa antes, para o fogo já se ver à hora certa
        if (s == 2 && Cena.ha(Principal.this, Fogo.CENA) && qual != Fogo.CENA) h.postDelayed(() -> { if (aVista && festa) troca(Fogo.CENA); }, Math.max(0, f - 1100));
        h.postDelayed(this, Math.max(20, f - (s - 1) * 1000L + 5));
    } };
    private void numero(String s, float tam) {
        TextView v = texto(s, tam, forte); v.setGravity(Gravity.CENTER); v.setShadowLayer(60 * u, 0, 6 * u, 0xB0100B20); TextView antes = grande; grande = v; tudo.addView(v, new FrameLayout.LayoutParams(-1, -1));
        if (antes != null) antes.animate().alpha(0).setDuration(180).withEndAction(() -> tudo.removeView(antes));
        v.setAlpha(0); v.setScaleX(1.3f); v.setScaleY(1.3f); v.animate().alpha(1).scaleX(1).scaleY(1).setDuration(320).setInterpolator(new DecelerateInterpolator(2)); v.performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK);
    }
    private void feliz() {
        if (aberta >= 0 || montra != null) return;
        boolean toca = Ano.porFestejar(this) && Ano.podeTocar(this) && !Som.ligado(); Ano.festejou(this); comecaFesta(); if (Cena.ha(this, Fogo.CENA) && qual != Fogo.CENA) troca(Fogo.CENA);
        numero("Feliz " + Ano.ano(), 210); h.postDelayed(fimFesta, 25_000);
        if (toca && Cena.ha(this, Fogo.CENA)) h.postDelayed(() -> { if (!aVista || qual != Fogo.CENA || Som.ligado()) return; try { Som.liga(this, qual, cena.momento()); Som.adormece(this, 10); poeRecados(); } catch (RuntimeException e) { /* fica só a imagem */ } }, 700);
    }
    private void comecaFesta() { if (festa) return; festa = true; for (View v : new View[]{painel, pe}) v.animate().alpha(0).setStartDelay(0).setDuration(500); vaiPara(false); }
    private final Runnable fimFesta = this::acabaFesta;
    /** As palavras voltam: ao fim de meio minuto, ou logo que se toque no ecrã. */
    private void acabaFesta() {
        h.removeCallbacks(conta); h.removeCallbacks(fimFesta); if (!festa) return; festa = false; TextView v = grande; grande = null; if (v != null) v.animate().alpha(0).setDuration(400).withEndAction(() -> tudo.removeView(v));
        for (View x : new View[]{painel, pe}) x.animate().alpha(1).setStartDelay(v == null ? 0 : 350).setDuration(500); vaiPara(false);
    }
    @Override public boolean dispatchTouchEvent(MotionEvent e) {
        int a = e.getActionMasked(); if (a == MotionEvent.ACTION_DOWN && festa) { engole = true; acabaFesta(); if (Ano.falta() < 120_000) h.postDelayed(conta, Ano.falta() + 50); }
        if (engole) { if (a == MotionEvent.ACTION_UP || a == MotionEvent.ACTION_CANCEL) engole = false; return true; }
        return super.dispatchTouchEvent(e);
    }
    // ---------- Escolher o cenário a ver ----------
    private Montra montra; private FrameLayout montraFolha; private TextView montraNome, montraNota, montraUsa, montraConta;
    private void escolhe() { escolhe(qual); }
    private void escolhe(int q0) {
        if (montra != null) return;
        montraFolha = new FrameLayout(this); montra = new Montra(this, q0, this::mostraQual); montraFolha.addView(montra);
        View sombra = new View(this); sombra.setBackground(new android.graphics.drawable.GradientDrawable(android.graphics.drawable.GradientDrawable.Orientation.BOTTOM_TOP, new int[]{0xE0060A14, 0xA0060A14, 0x00060A14})); montraFolha.addView(sombra, new FrameLayout.LayoutParams(-1, e(deitado ? 760 : 1180), Gravity.BOTTOM));
        View cimo = new View(this); cimo.setBackground(new android.graphics.drawable.GradientDrawable(android.graphics.drawable.GradientDrawable.Orientation.TOP_BOTTOM, new int[]{0x90060A14, 0x00060A14})); montraFolha.addView(cimo, new FrameLayout.LayoutParams(-1, e(300), Gravity.TOP)); // as horas e a bateria leem-se por cima de um céu claro
        int x = e(96), b = fundoBarra + e(deitado ? 40 : 120);
        montraConta = texto("", 48, media); montraFolha.addView(montraConta, em(-2, e(90), Gravity.BOTTOM, x, 0, b + e(550)));
        montraNome = texto("", 128, forte); montraFolha.addView(montraNome, em(-1, e(180), Gravity.BOTTOM, x, 0, b + e(370)));
        montraNota = texto("", 50, normal); montraNota.setSingleLine(false); montraNota.setGravity(Gravity.TOP); montraFolha.addView(montraNota, em(-1, e(150), Gravity.BOTTOM, x, 0, b + e(215)));
        montraUsa = botao("", 60, media, () -> { int q = montra.qual(); fechaMontra(); Sozinho.liga(this, false); muda(q); }); pilula(montraUsa, true); montraFolha.addView(montraUsa, em(-2, e(150), Gravity.BOTTOM, x, 0, b + e(20)));
        TextView so = botao((Sozinho.ligado(this) ? "✓ " : "") + "Automático", 52, media, () -> { fechaMontra(); sozinho(); }); pilula(so, false);
        FrameLayout.LayoutParams l = em(-2, e(120), Gravity.TOP | Gravity.END, 0, topoBarra + e(40), 0); l.rightMargin = e(80) + (deitado ? dirBarra : 0); montraFolha.addView(so, l);
        TextView f = botao("Fechar", 52, media, this::fechaMontra); pilula(f, false); montraFolha.addView(f, em(-2, e(120), Gravity.TOP, e(80), topoBarra + e(40), 0));
        mostraQual(q0); tudo.addView(montraFolha); montraFolha.setAlpha(0); montraFolha.animate().alpha(1).setDuration(260).withEndAction(() -> { if (montra != null) cena.esconde(); }); barras();
    }
    private void pilula(TextView v, boolean cheia) { android.graphics.drawable.GradientDrawable d = new android.graphics.drawable.GradientDrawable(); d.setCornerRadius(e(80)); d.setColor(cheia ? 0x38FFFFFF : 0x50060A14); v.setBackground(d); v.setPadding(e(56), 0, e(56), 0); v.setGravity(Gravity.CENTER); }
    private void mostraQual(int q) {
        boolean ha = Cena.ha(this, q), este = q == qual && !Sozinho.ligado(this); String gasta = Energia.diz(this, q);
        montraConta.setText((q + 1) + " de " + Cena.NOMES.length); montraNome.setText(Cena.NOMES[q]); montraUsa.setText(este ? "Continuar com este" : ha ? "Usar este" : "Descarregar e usar");
        montraNota.setText(ha ? gasta == null ? "Gasto de bateria ainda por medir" : gasta : Cena.PACOTES[q].peso() + " para descarregar");
    }
    private void fechaMontra() {
        if (montra == null) return; FrameLayout f = montraFolha; montra.fecha(); montra = null; montraFolha = null; if (aVista) { cena.garante(); cena.mostra(); Energia.comeca(this, qual); }
        f.animate().alpha(0).setDuration(260).withEndAction(() -> tudo.removeView(f)); barras();
    }
    private void sozinho() { Sozinho.liga(this, true); segue(); aviso("O cenário passa a mudar sozinho, pela hora e pelo tempo em Lisboa, entre os que já tens no telemóvel."); }
    /** No modo automático, muda para o cenário que a hora e o tempo pedem. Não troca com uma palavra aberta nem a meio de um som. */
    private void segue() {
        if (!Sozinho.ligado(this) || !aVista) return;
        int q = Cena.escolhida(this); if (q != qual && aberta < 0 && !Som.ligado()) if (Ano.agora(this)) troca(q); else muda(q);
        Sozinho.ve(this, this::segue);
    }
    /** A cor que se vê durante o instante em que o cenário ainda não desenhou. */
    private void janela() { getWindow().setBackgroundDrawable(new android.graphics.drawable.ColorDrawable(Cena.CORES[qual])); }
    private float linha() { return tudo.getHeight() / u; }
    /** Onde o cenário assenta agora, com esta carga e o espaço que as palavras deixam. */
    private float[] sitio() {
        float topo = aberta >= 0 ? topoLista : linha() - (fundoBarra / u + PALAVRAS + 750 + (recados.getChildCount() > 0 ? 24 + 118 * recados.getChildCount() : 0));
        float repouso = linha() - (fundoBarra / u + PALAVRAS + 750); return festa && (!deitado || qual == Fogo.CENA) ? cena.fechadura(linha(), carga) : deitado ? cena.deitado(tudo.getWidth() / u, carga) : cena.alvo(linha(), repouso, topo, carga, aberta >= 0);
    }
    private void vaiPara(boolean devagar) {
        if (grelha == null || tudo.getHeight() == 0) return;
        float[] novo = sitio();
        naAreia = !deitado && cena.claro(novo); barras();
        if (!devagar && alvo != null && perto(novo, alvo)) return;
        if (agora == null) agora = cena.chega(novo);
        alvo = novo; if (mare != null) mare.cancel(); float[] de = agora.clone();
        mare = ValueAnimator.ofFloat(0, 1); mare.setDuration(enche ? 4200 : devagar ? 1500 : 650); mare.setInterpolator(enche ? new android.view.animation.PathInterpolator(.3f, 0, .2f, 1) : new DecelerateInterpolator(devagar ? 2.2f : 1.6f));
        mare.addUpdateListener(a -> { float f = (float) a.getAnimatedValue(); for (int i = 0; i < de.length; i++) agora[i] = de[i] + (novo[i] - de[i]) * f; cena.estado(agora); });
        mare.addListener(new android.animation.AnimatorListenerAdapter() { @Override public void onAnimationStart(android.animation.Animator x) { cena.ritmo(true); } @Override public void onAnimationEnd(android.animation.Animator x) { if (x == mare) cena.ritmo(false); } }); mare.start();
    }

    // ---------- Carregar à vista ----------
    private int ligada = -1; private boolean enche, aCarregar; private long quandoLigou; // ligada: 1 com o carregador, 0 sem ele, -1 enquanto não se sabe
    /** Ao ligar o carregador, o cenário vai ao fundo e enche até à carga que há, e no lugar da data lê-se por uns segundos a que horas fica cheia. */
    private void ficha(boolean sim) {
        int antes = ligada; ligada = sim ? 1 : 0; if (antes == ligada) return;
        h.removeCallbacks(cheia); if (!sim) { if (aCarregar) troca(false); return; }
        quandoLigou = android.os.SystemClock.uptimeMillis(); h.postDelayed(cheia, antes == 0 ? 600 : 1800);
        if (antes == 0 && !festa && alvo != null && grelha != null) {
            // onde cada carga tem o seu filme não se passa por todos: basta a chegada de sempre
            boolean filmes = qual == 7 || qual == 8 || qual == Fogo.CENA || qual == Vulcao.CENA || qual == Mergulho.CENA; float certa = carga;
            if (filmes || aberta >= 0) agora = cena.chega(alvo); else { carga = certa * .1f; agora = sitio(); carga = certa; }
            cena.estado(agora); enche = true; vaiPara(true); enche = false;
        }
    }
    /** Espera que se saiba a hora; mostra-a dez segundos e devolve o lugar à data. */
    private final Runnable cheia = new Runnable() { @Override public void run() {
        if (ligada != 1 || dia == null) return; long passou = android.os.SystemClock.uptimeMillis() - quandoLigou;
        if (aCarregar) { troca(false); return; }
        String q = carga >= .995f ? "" : Carga.hora(Principal.this, carga);
        if (q == null && passou < 45_000) { h.postDelayed(this, 1500); return; }
        if (q == null) return;
        cima = q.isEmpty() ? "Bateria cheia" : "Cheia às " + q; baixo = q.isEmpty() ? "podes desligar" : "a carregar, " + Math.round(carga * 100) + "%"; troca(true); h.postDelayed(this, 10_000);
    } };
    private String cima, baixo;
    private void troca(boolean carregar) {
        aCarregar = carregar; TextView a = dia, b = data; if (a == null) return;
        for (TextView v : new TextView[]{a, b}) v.animate().alpha(0).setDuration(220).withEndAction(() -> { if (v == b) { if (aCarregar) { a.setText(cima); b.setText(baixo); } else relogio(); a.animate().alpha(1).setDuration(320); b.animate().alpha(1).setDuration(320); } });
    }

    // ---------- Uma palavra aberta ----------
    private float topoLista;
    private View folhaLista;
    private void abre(int qual) {
        if (grelha == null || aberta >= 0) return;
        aberta = qual; FrameLayout f = new FrameLayout(this); f.setTag("lista"); folhaLista = f;
        lista = new LinearLayout(this); lista.setOrientation(LinearLayout.VERTICAL);
        ScrollView r = new ScrollView(this); r.setVerticalScrollBarEnabled(false); r.setOverScrollMode(View.OVER_SCROLL_NEVER); r.setVerticalFadingEdgeEnabled(true); r.setFadingEdgeLength(e(90)); r.addView(lista); depressa(r); depressa(lista);
        boolean t = qual == Palavras.TUDO; float cabe = linha() - fundoBarra / u - 80 - (deitado ? 260 : 620);
        float alto = t ? cabe : Math.min(cabe, altura(Palavras.de(apps, qual).size()));
        topoLista = t ? (deitado ? 20 : 330) + topoBarra / u : linha() - fundoBarra / u - 80 - alto - 220;
        TextView titulo = botao(Palavras.NOMES[qual], 164, forte, this::fecha); titulo.setContentDescription("Fechar " + Palavras.NOMES[qual]);
        f.addView(titulo, em(-2, e(230), Gravity.TOP, e(94), e(topoLista), 0));
        if (t) {
            TextView v = botao("Voltar ao ecrã da OPPO", 50, media, this::escolheInicial); v.setGravity(Gravity.CENTER_VERTICAL | Gravity.END);
            FrameLayout.LayoutParams l = em(-2, e(130), Gravity.TOP | Gravity.END, 0, e(topoLista + 62), 0); l.rightMargin = e(80); f.addView(v, l);
            procura = new EditText(this); procura.setTypeface(media); procura.setTextSize(0, 60 * u); procura.setHint("Procurar"); procura.setSingleLine(true); procura.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS); procura.setImeOptions(EditorInfo.IME_ACTION_GO | EditorInfo.IME_FLAG_NO_EXTRACT_UI); procura.setPadding(e(50), 0, e(50), 0); pintaProcura();
            procura.addTextChangedListener(new TextWatcher() { public void beforeTextChanged(CharSequence s, int a, int b, int c) { } public void onTextChanged(CharSequence s, int a, int b, int c) { enche(); } public void afterTextChanged(Editable s) { } });
            procura.setOnEditorActionListener((v2, a, k) -> { List<Palavras.App> d = achadas(); if (!d.isEmpty()) lanca(d.get(0), v2); return true; });
            int fundo = Math.max(teclado, fundoBarra) + e(24);
            f.addView(procura, em((deitado ? e(1272) : w()) - e(160), e(140), Gravity.BOTTOM, e(80), 0, fundo));
            f.addView(r, em(-1, -1, Gravity.TOP, 0, e(topoLista + 240), fundo + e(170)));
        } else f.addView(r, em(-1, e(alto), Gravity.TOP, 0, e(topoLista + 220), 0));
        lista.setPadding(e(98), 0, 0, e(20)); painel.addView(f); depressa(f); enche();
        f.setAlpha(0); f.setTranslationY(e(90)); f.animate().alpha(1).translationY(0).setDuration(320).setInterpolator(new DecelerateInterpolator(1.8f));
        some(grelha, true); some(recados, true); some(pe, true); barras();
        vaiPara(false);
    }
    /** O sistema só mostra a parte da janela que as vistas ocupavam quando mediu, e cortava o que se move depois; assim mostra-a sempre toda. */
    private static final class Folha extends FrameLayout {
        Runnable aoSubir; java.util.function.Supplier<Float> quanto; boolean subiu; private float x0, y0;
        Folha(Context c) { super(c); }
        /** Deslizar para cima abre a procura, mesmo que o dedo comece em cima de uma palavra. */
        @Override public boolean dispatchTouchEvent(MotionEvent e) { if (e.getActionMasked() == MotionEvent.ACTION_DOWN) { x0 = e.getX(); y0 = e.getY(); subiu = false; livre = findViewWithTag("lista") == null; } return super.dispatchTouchEvent(e); }
        private boolean livre; // com uma lista aberta, deslizar é para a percorrer
        @Override public boolean onInterceptTouchEvent(MotionEvent e) { return e.getActionMasked() == MotionEvent.ACTION_MOVE && !subiu && sobe(e); }
        boolean sobe(MotionEvent e) { float d = y0 - e.getY(); if (!livre || d < quanto.get() || Math.abs(e.getX() - x0) > d * .7f) return false; subiu = true; aoSubir.run(); return true; }
        @Override public boolean gatherTransparentRegion(android.graphics.Region r) { if (r != null) r.setEmpty(); return true; }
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
        aberta = -1; mais = false; View f = folhaLista; folhaLista = null;
        if (procura != null) getSystemService(InputMethodManager.class).hideSoftInputFromWindow(procura.getWindowToken(), 0);
        procura = null; lista = null;
        f.animate().alpha(0).translationY(e(60)).setDuration(150).withEndAction(() -> { if (f.getParent() != null) ((ViewGroup) f.getParent()).removeView(f); });
        for (View v : new View[]{grelha, recados, pe}) some(v, false);
        barras(); vaiPara(false); ano(); // se o ano mudou com uma palavra aberta, festeja-se agora
    }
    /** O teclado aparece logo, para bastarem duas letras. */
    private void escreve() { if (procura == null) return; EditText q = procura; q.requestFocus(); q.post(() -> { if (q == procura) getSystemService(InputMethodManager.class).showSoftInput(q, 0); }); }
    /** Tira a lista sem animação, para logo abrir a completa. */
    private void fechaJa() { painel.removeView(folhaLista); folhaLista = null; lista = null; aberta = -1; }
    private void pintaProcura() {
        procura.setTextColor(Luz.TINTA); procura.setHintTextColor((Luz.TINTA & 0xFFFFFF) | 0xB0000000);
        android.graphics.drawable.GradientDrawable d = new android.graphics.drawable.GradientDrawable(); d.setCornerRadius(e(70)); d.setColor((Luz.TINTA & 0xFFFFFF) | 0x1C000000); procura.setBackground(d);
    }
    private List<Palavras.App> achadas() {
        String q = procura == null ? "" : Palavras.limpa(procura.getText().toString()); List<Palavras.App> comeca = new ArrayList<>(), tem = new ArrayList<>();
        for (Palavras.App a : Palavras.de(apps, aberta)) if (q.isEmpty() || a.limpo.startsWith(q)) comeca.add(a); else if (a.limpo.contains(q)) tem.add(a);
        if (!q.isEmpty()) { comeca.sort((x, y) -> Float.compare(y.uso, x.uso)); tem.sort((x, y) -> Float.compare(y.uso, x.uso)); } // a que mais usas primeiro: «Ir» no teclado abre-a
        comeca.addAll(tem); return comeca;
    }
    private void enche() {
        if (lista == null) return;
        lista.removeAllViews(); List<Palavras.App> d = achadas();
        if (aberta != Palavras.TUDO) poeNomes(d);
        else for (Palavras.App a : d) lista.addView(nome(a, 88), new LinearLayout.LayoutParams(-1, e(146)));
        if (d.isEmpty()) lista.addView(botao(aberta == Palavras.TUDO ? "Não encontro essa aplicação" : "Ainda não há nada aqui. Em Tudo, segura numa aplicação para a trazeres.", 56, media, () -> { }), new LinearLayout.LayoutParams(-1, e(150)));
        for (int i = 0; i < lista.getChildCount() && d.isEmpty(); i++) { ((TextView) lista.getChildAt(i)).setSingleLine(false); }
    }
    private TextView nome(Palavras.App a, float tam) {
        TextView v = botao(a.nome, tam, normal, () -> { }); v.setOnClickListener(x -> lanca(a, x)); v.setOnLongClickListener(x -> { opcoes(a); return true; }); return v;
    }
    /** Quantos nomes se veem ao abrir uma palavra: os que mais usas. Os outros ficam atrás de «Mais». */
    private static final int A_VISTA = 6;
    private static final float LINHA = 164;
    private boolean mais;
    private int quantas(int todas) { return mais || todas <= A_VISTA + 1 ? todas : A_VISTA; }
    /** Altura da lista de uma palavra. */
    private float altura(int todas) { int n = quantas(todas); return Math.max(1, n + (n < todas ? 1 : 0)) * LINHA + 20; }
    private void poeNomes(List<Palavras.App> d) {
        int n = quantas(d.size()); List<Palavras.App> r = new ArrayList<>(d.subList(0, n));
        if (mais) r.sort((x, y) -> x.limpo.compareTo(y.limpo));
        for (Palavras.App a : r) lista.addView(nome(a, 104), new LinearLayout.LayoutParams(-1, e(LINHA)));
        if (n < d.size()) { TextView v = botao("Mais " + (d.size() - n), 72, media, () -> { int q = aberta; fechaJa(); mais = true; abre(q); }); lista.addView(v, new LinearLayout.LayoutParams(-2, e(LINHA))); }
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
        List<String> linhas = new ArrayList<>(); List<Runnable> faz = new ArrayList<>();
        if (temSom()) { linhas.add(cena.frases()[Som.ligado() ? 2 : 1]); faz.add(() -> ouve(!Som.ligado())); }
        linhas.add("Mudar de cenário"); faz.add(this::escolhe);
        if (temSom()) { linhas.add(Som.adormece() ? "Tirar a hora de adormecer" : "Som para adormecer"); faz.add(() -> { if (Som.adormece()) Som.adormece(this, 0); else adormece(); }); }
        String falhou = Falhas.relato(this); if (falhou != null) { linhas.add("O que falhou"); faz.add(() -> falhas(falhou)); }
        linhas.add(Acorda.ligado(this) ? "Acordar às " + Acorda.horas(Acorda.minutos(this)) : "Acordar com o som"); faz.add(() -> { if (Acorda.ligado(this)) acordar(); else acordaAs(); });
        if (Ano.epoca()) {
            boolean a = Ano.ligado(this); if (a) { linhas.add("Ver já a passagem de ano"); faz.add(this::ensaia); }
            linhas.add(a ? "Desligar a passagem de ano" : "Ligar a passagem de ano"); faz.add(() -> { Ano.liga(this, !a); poeRecados(); ano(); });
        }
        linhas.add("Pôr no ecrã bloqueado"); faz.add(this::noBloqueado);
        if (cena.vibra()) { boolean v = p.getBoolean("vibra", true); linhas.add((v ? "Desligar" : "Ligar") + " a vibração com o som"); faz.add(() -> { p.edit().putBoolean("vibra", !v).apply(); if (!v) cena.prova(); }); }
        boolean noite = Noite.ligada(this); linhas.add((noite ? "Desligar" : "Ligar") + " a atualização de noite"); faz.add(() -> Noite.liga(this, !noite));
        linhas.add("Voltar ao ecrã da OPPO"); faz.add(this::escolheInicial);
        linhas.add("Definições do telemóvel"); faz.add(() -> startActivity(new Intent(Settings.ACTION_SETTINGS)));
        if (cena.temForte()) { linhas.add((brilho() ? "Desligar" : "Ligar") + " o brilho forte " + cena.frases()[0]); faz.add(() -> { p.edit().putBoolean("brilho", !brilho()).apply(); cena.querForte(brilho()); }); }
        new AlertDialog.Builder(this).setTitle("Maré").setItems(linhas.toArray(new String[0]), (d, i) -> faz.get(i).run()).show();
    }
    private boolean brilho() { return p.getBoolean("brilho", true); }
    private void aviso(String s) { android.widget.Toast.makeText(this, s, android.widget.Toast.LENGTH_LONG).show(); }

    // ---------- Som do cenário ----------
    private boolean temSom() { return Cena.GRAVACOES[qual] != 0 || Cena.SONS_DO_PACOTE[qual] != null; }
    private void ouve(boolean liga) {
        if (liga == Som.ligado()) return;
        folha.performHapticFeedback(HapticFeedbackConstants.CONTEXT_CLICK);
        if (!liga) { Som.desliga(this); return; }
        if (!p.getBoolean("ouviu", false)) { p.edit().putBoolean("ouviu", true).apply(); poeRecados(); }
        try { Som.liga(this, qual, cena.momento()); } catch (RuntimeException e) { aviso("Não consegui ligar o som."); }
    }

    private void adormece() {
        int[] m = {15, 30, 60};
        new AlertDialog.Builder(this).setTitle("O som baixa até parar em").setItems(new String[]{"15 minutos", "30 minutos", "60 minutos"}, (d, i) -> {
            ouve(true); if (!Som.ligado()) return; Som.adormece(this, m[i]);
            aviso("O som vai baixando e cala-se daqui a " + m[i] + " minutos. Podes bloquear o telemóvel.");
        }).show();
    }

    // ---------- Acordar ----------
    private void acordar() {
        new AlertDialog.Builder(this).setTitle("Acordar às " + Acorda.horas(Acorda.minutos(this)) + DIAS[Acorda.dias(this)].toLowerCase(Palavras.PT)).setItems(new String[]{"Mudar a hora", "Experimentar já", "Desligar"}, (d, i) -> {
            if (i == 0) acordaAs(); else if (i == 1) Acorda.toca(this, true); else { Acorda.desliga(this); aviso("O despertador do Maré ficou desligado."); }
        }).show();
    }
    private static final String[] DIAS = {"", ", todos os dias", ", de segunda a sexta", ", só uma vez"};
    private void acordaAs() {
        int m = Acorda.minutos(this);
        new android.app.TimePickerDialog(this, (v, hora, min) -> new AlertDialog.Builder(this).setTitle("Acordar às " + Acorda.horas(hora * 60 + min)).setItems(new String[]{"Todos os dias", "De segunda a sexta", "Só na próxima vez"}, (d, i) -> {
            Acorda.liga(this, hora * 60 + min, i + 1); long falta = (Acorda.proxima(this) - System.currentTimeMillis() + 59_000) / 60_000;
            aviso("O som sobe devagar a partir das " + Acorda.horas(hora * 60 + min) + ". Faltam " + (falta >= 1440 ? falta / 1440 + (falta < 2880 ? " dia e " : " dias e ") : "") + falta % 1440 / 60 + " h e " + falta % 60 + " min.");
        }).show(), m / 60, m % 60, true).show();
    }

    // ---------- O que falhou ----------
    private void falhas(String r) {
        TextView t = new TextView(this); t.setText(r); t.setTextIsSelectable(true); t.setTextSize(12); int m = Math.round(20 * getResources().getDisplayMetrics().density); t.setPadding(m, m / 2, m, 0); android.widget.ScrollView s = new android.widget.ScrollView(this); s.addView(t);
        new AlertDialog.Builder(this).setTitle("O que falhou").setView(s).setPositiveButton("Enviar", (d, i) -> { try { startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, r), "Enviar a")); } catch (RuntimeException e) { aviso("Não consegui abrir a lista de aplicações."); } }).setNegativeButton("Fechar", null).show();
    }

    // ---------- Ecrã bloqueado ----------
    private void noBloqueado() {
        Intent i = new Intent(android.app.WallpaperManager.ACTION_CHANGE_LIVE_WALLPAPER).putExtra(android.app.WallpaperManager.EXTRA_LIVE_WALLPAPER_COMPONENT, new android.content.ComponentName(this, Fundo.class));
        for (Intent x : new Intent[]{i, new Intent(android.app.WallpaperManager.ACTION_LIVE_WALLPAPER_CHOOSER)}) try { startActivity(x); return; } catch (RuntimeException e) { /* tenta a lista de fundos animados */ }
        aviso("Este telemóvel não deixa pôr fundos animados de outras aplicações.");
    }

    // ---------- Vida ----------
    private final BroadcastReceiver tempo = new BroadcastReceiver() {
        @Override public void onReceive(Context c, Intent i) {
            if (Intent.ACTION_BATTERY_CHANGED.equals(i.getAction())) { int n = i.getIntExtra(BatteryManager.EXTRA_LEVEL, 100), d = i.getIntExtra(BatteryManager.EXTRA_SCALE, 100); carga = d > 0 ? n / (float) d : 1; ficha(i.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0) != 0); vaiPara(false); }
            else { relogio(); lePassos(); ano(); segue(); }
        }
    };
    @Override protected void onStart() {
        super.onStart(); aVista = true;
        IntentFilter f = new IntentFilter(Intent.ACTION_BATTERY_CHANGED); f.addAction(Intent.ACTION_TIME_TICK); f.addAction(Intent.ACTION_TIME_CHANGED); f.addAction(Intent.ACTION_TIMEZONE_CHANGED);
        registerReceiver(tempo, f);
        relogio(); poeRecados(); cena.garante(); cena.mostra(); lePassos(); Energia.comeca(this, qual); Noite.marca(this); h.postDelayed(this::trazAlta, 5000);
        h.post(this::ano); if (Sozinho.ligado(this)) h.post(this::segue);
        int quer = p.getInt("cena", 0); if (!Sozinho.ligado(this) && !Ano.agora(this) && quer != qual && quer < Cena.NOMES.length) { if (Cena.ha(this, quer)) h.post(() -> muda(quer)); else if (!Pacote.ocupado() && !Versao.ocupado()) traz(quer); }
        Versao.ecra = ecra; poeVersao(); if (Versao.pergunta != null) ecra.confirma(); Versao.espreita(this);
        long eu = Versao.esta(this).getLongVersionCode(), antes = p.getLong("versao", 0); if (eu != antes) { p.edit().putLong("versao", eu).apply(); if (antes != 0) aviso("Maré atualizada para a versão " + Versao.esta(this).versionName + "."); }
        if (aAutorizar) { aAutorizar = false; if (getPackageManager().canRequestPackageInstalls()) Versao.atualiza(this); }
        if (aberta < 0 && alvo != null) { agora = cena.chega(alvo); cena.estado(agora); vaiPara(true); }
    }
    @Override protected void onStop() { super.onStop(); aVista = false; ligada = -1; h.removeCallbacks(cheia); if (aCarregar) { aCarregar = false; relogio(); } acabaFesta(); Versao.ecra = null; unregisterReceiver(tempo); Energia.para(); fechaMontra(); cena.esconde(); if (aberta >= 0) fecha(); }
    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); fechaMontra(); fecha(); }
    @Override public void onTrimMemory(int n) { super.onTrimMemory(n); if (n >= TRIM_MEMORY_BACKGROUND) cena.solta(); }
    @Override protected void onDestroy() { getSystemService(LauncherApps.class).unregisterCallback(mudaram); cena.solta(); super.onDestroy(); }
}
