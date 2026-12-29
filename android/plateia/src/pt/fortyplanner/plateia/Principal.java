package pt.fortyplanner.plateia;

import android.app.Activity;
import android.app.Dialog;
import android.view.Window;
import android.graphics.drawable.ColorDrawable;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.SurfaceTexture;
import android.graphics.drawable.GradientDrawable;
import android.media.MediaPlayer;
import android.net.Uri;
import android.os.Bundle;
import android.view.Gravity;
import android.view.Surface;
import android.view.TextureView;
import android.view.View;
import android.view.WindowInsets;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

/** O painel: o que está ligado, quanto gasta, e a ligação ao Stremio. */
public final class Principal extends Activity {
    static final String[] MODOS = {"Poupar", "Equilíbrio", "Máximo"};
    static final String[] DIZ = {"O filme vai direto ao ecrã. É o que gasta menos.", "Os filtros só entram nos filmes de pouca resolução, até 720p. É o recomendado.", "Os filtros entram em todos os filmes que precisem de ser ampliados. Aquece e gasta mais, por isso só dura um filme."};
    private static final String STREMIO = "com.stremio.one"; private static final int ABRE = 5;
    private Gosto g; private Vigia vigia; private LinearLayout tudo; private TextView estado, diz, versao, contas; private TextView bVersao, tradutor, bTradutor; private MediaPlayer filme; private boolean feito; private String aberta = "";

    @Override protected void onCreate(Bundle b) { super.onCreate(b); g = new Gosto(this); tema(); if (b != null) aberta = b.getString("aberta", ""); getWindow().setDecorFitsSystemWindows(false); vigia = new Vigia(this, this::mudou); monta(); }
    @Override protected void onSaveInstanceState(Bundle b) { super.onSaveInstanceState(b); b.putString("aberta", aberta); }
    @Override protected void onResume() { super.onResume(); tema(); if (feito) monta(); feito = true; vigia.comeca(); Versao.ecra = this::versao; Tradutor.ecra = this::tradutor; versao(); Versao.espreita(this); if (filme != null) filme.start(); }
    @Override protected void onPause() { super.onPause(); vigia.para(); Versao.ecra = null; Tradutor.ecra = null; if (filme != null) filme.pause(); }
    @Override protected void onDestroy() { larga(); super.onDestroy(); }
    @Override public void onConfigurationChanged(Configuration c) { super.onConfigurationChanged(c); monta(); }
    /** O tema escolhido, também nas letras das barras do telemóvel e no ecrã de arranque da próxima vez. */
    private void tema() {
        boolean r = Ui.emRelevo(g); Ui.cores(r, r); getWindow().setBackgroundDrawable(new ColorDrawable(Ui.FUNDO)); getSplashScreen().setSplashScreenTheme(r ? R.style.Claro : R.style.Plateia);
        android.view.WindowInsetsController w = getWindow().getDecorView().getWindowInsetsController(); int q = android.view.WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | android.view.WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS; if (w != null) w.setSystemBarsAppearance(r ? q : 0, q);
    }
    private Visor visor; private int vista;
    /** No «Relevo», o cimo do painel é um aparelho: o visor, três botões e a calha do modo. */
    private void aparelho() {
        LinearLayout a = Ui.coluna(this); a.setBackground(new Relevo(this, Relevo.ALTO, 0xFFF0F1F5, 34, false, false)); int p = Ui.dp(this, 14); a.setPadding(p, p, p, p); visor = new Visor(this, g, vista); a.addView(visor, Ui.lp(-1, Ui.dp(this, 284)));
        a.addView(Ui.escolha(this, new String[]{"Agora", "Calor", "Gasto"}, vista, q -> { vista = q; visor.mostra(q); }), Ui.todo(this, 14));
        Ui.Deslize m = new Ui.Deslize(this, MODOS, g.modo(), q -> { g.poe("modo", q); diz.setText(DIZ[q]); }); LinearLayout.LayoutParams l = Ui.todo(this, 14); l.height = Ui.dp(this, 52); a.addView(m, l); tudo.addView(a, Ui.todo(this, 0));
    }
    private void larga() { if (filme != null) { filme.release(); filme = null; } }

    private void monta() {
        View antes = tudo == null ? null : (View) tudo.getParent().getParent(); int onde = antes instanceof ScrollView ? antes.getScrollY() : 0; larga(); boolean deitado = getResources().getConfiguration().orientation == Configuration.ORIENTATION_LANDSCAPE;
        visor = null; estado = null; ScrollView s = new ScrollView(this); if (Ui.relevo) s.setBackground(new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, new int[]{0xFFF6F7FA, 0xFFECEEF2, 0xFFE2E4E9})); else s.setBackgroundColor(Ui.FUNDO); Ui.solta(s); s.setVerticalScrollBarEnabled(false); s.setOverScrollMode(View.OVER_SCROLL_NEVER); LinearLayout fora = Ui.coluna(this); fora.setGravity(Gravity.CENTER_HORIZONTAL); s.addView(fora); if (!Ui.relevo) fora.addView(abertura(), Ui.lp(-1, Ui.dp(this, deitado ? 230 : 330)));
        tudo = Ui.coluna(this); int l = Ui.dp(this, 20); int largura = Math.min(getResources().getDisplayMetrics().widthPixels, Ui.dp(this, 600)); tudo.setPadding(l, 0, l, l); fora.addView(tudo, Ui.lp(largura, -2));
        if (Ui.relevo) aparelho(); else tudo.addView(Ui.escolha(this, MODOS, g.modo(), q -> { g.poe("modo", q); diz.setText(DIZ[q]); }), Ui.todo(this, 6)); diz = Ui.texto(this, DIZ[g.modo()], 14, 400, Ui.SUAVE); tudo.addView(diz, Ui.todo(this, Ui.relevo ? 22 : 12));
        stremio();
        LinearLayout v = cartao(); parte(v, "video", R.drawable.i_imagem, "Vídeo", "Recria detalhe nos filmes de pouca resolução", d -> {
            d.addView(Ui.regua(this, "Nitidez", 0, 1, .05f, g.quanto("nitidez"), Ui::por100, x -> g.poe("nitidez", x))); d.addView(Ui.regua(this, "Limpar ruído e faixas", 0, 1, .05f, g.quanto("limpar"), Ui::por100, x -> g.poe("limpar", x)), Ui.todo(this, 8)); d.addView(Ui.texto(this, "Os filmes HDR e Dolby Vision seguem sempre direto ao ecrã.", 14, 400, Ui.SUAVE), Ui.todo(this, 8)); });
        Som o = Som.agora(this, g); parte(cartao(), "som", R.drawable.i_som, "Som", o.nome + ", " + o.afinacao(), d -> {
            d.addView(Ui.regua(this, "Vozes mais claras", 0, 1, .05f, g.quanto("vozes"), Ui::por100, x -> g.poe("vozes", x))); d.addView(Ui.regua(this, "Sala de cinema", 0, 1, .05f, g.quanto("sala"), Ui::por100, x -> g.poe("sala", x)), Ui.todo(this, 8)); d.addView(Ui.comInterruptor(this, 0, "Modo noite", "Ouves as vozes sem os tiros acordarem a casa", g.liga("noite"), x -> g.poe("noite", x)), Ui.todo(this, 8)); });
        parte(cartao(), "ecra", R.drawable.i_ecra, "Ecrã", "Acompanha a cadência do filme, para os movimentos não darem saltos", null);
        LinearLayout q = cartao(); q.addView(Ui.comInterruptor(this, R.drawable.i_legendas, "Legendas sozinhas", "Procura-as em português de Portugal quando o filme não as traz", g.liga("legendas"), x -> g.poe("legendas", x)));
        q.addView(Ui.comInterruptor(this, R.drawable.i_traduz, "Traduzir do inglês", "Quando não há legendas de Portugal. Tudo dentro do telemóvel", g.liga("traduz"), x -> { g.poe("traduz", x); tradutor(); }), Ui.todo(this, 22)); tradutor = Ui.texto(this, "", 14, 400, Ui.SUAVE); LinearLayout.LayoutParams tp = Ui.todo(this, 10); tp.leftMargin = Ui.dp(this, 42); q.addView(tradutor, tp); bTradutor = Ui.botao(this, "Descarregar o tradutor, 240 MB", false, () -> Tradutor.prepara(this, null)); q.addView(bTradutor, Ui.todo(this, 12)); if (g.liga("legendas") && g.liga("traduz") && !Tradutor.pronto(this) && Tradutor.erro.isEmpty() && Tradutor.livre(this)) Tradutor.prepara(this, null); tradutor();
        contas = Ui.texto(this, "", 15, 400, Ui.SUAVE); if (!Ui.relevo) { LinearLayout c = cartao(); c.addView(Ui.texto(this, "Quanto gasta", 17, 600, Ui.BRANCO)); c.addView(contas, Ui.todo(this, 8)); contas.setText(gasto()); }
        LinearLayout as = cartao(); as.addView(Ui.texto(this, "Aspeto", 17, 600, Ui.BRANCO)); as.addView(Ui.escolha(this, new String[]{"Relevo", "Noite"}, Ui.relevo ? 0 : 1, z -> { if (z == (Ui.relevo ? 0 : 1)) return; g.poe("tema", z); tudo.postDelayed(() -> { tema(); monta(); }, 160); }), Ui.todo(this, 14));
        LinearLayout f = Ui.fila(this); f.addView(Ui.botao(this, "Abrir um vídeo", false, () -> { try { startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("video/*"), ABRE); } catch (RuntimeException x) { diz.setText("Não encontrei onde escolher ficheiros."); } }), new LinearLayout.LayoutParams(0, -2, 1)); LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(0, -2, 1); p.leftMargin = Ui.dp(this, 12); f.addView(Ui.botao(this, "Repor tudo", false, this::repoe), p); tudo.addView(f, Ui.todo(this, Ui.relevo ? 22 : 16));
        LinearLayout r = Ui.fila(this); versao = Ui.texto(this, "", 14, 400, Ui.SUAVE); r.addView(versao, new LinearLayout.LayoutParams(0, -2, 1)); bVersao = Ui.botao(this, "Atualizar", false, () -> { if (Versao.pergunta != null) { Intent i = Versao.pergunta; Versao.pergunta = null; startActivity(i); } else Versao.atualiza(this); }); LinearLayout.LayoutParams rp = Ui.lp(-2, -2); rp.leftMargin = Ui.dp(this, 12); r.addView(bVersao, rp); tudo.addView(r, Ui.todo(this, 24));
        s.setOnApplyWindowInsetsListener((w, i) -> { android.graphics.Insets b = i.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout()); tudo.setPadding(l + b.left / 2, Ui.relevo ? b.top + Ui.dp(this, 14) : 0, l + b.right / 2, l + b.bottom); return i; }); setContentView(s); versao(); mudou(); s.post(() -> s.scrollTo(0, onde));
    }
    private void tradutor() {
        if (tradutor == null) return; boolean sim = g.liga("traduz"), pronto = Tradutor.pronto(this), anda = Tradutor.quanto >= 0; String s = anda ? "A descarregar o tradutor, " + Tradutor.quanto + "%" : pronto ? "Tradutor pronto: OPUS-MT, da Universidade de Helsínquia (CC BY 4.0)." : Tradutor.erro;
        tradutor.setText(s); tradutor.setVisibility(sim && !s.isEmpty() ? View.VISIBLE : View.GONE); bTradutor.setVisibility(sim && !pronto && !anda ? View.VISIBLE : View.GONE);
    }
    private View abertura() {
        FrameLayout f = new FrameLayout(this); FrameLayout dentro = new FrameLayout(this); FrameLayout.LayoutParams d = new FrameLayout.LayoutParams(-1, -1); d.bottomMargin = 3; f.addView(dentro, d); // o véu passa um pouco para lá do vídeo
        android.widget.ImageView antes = new android.widget.ImageView(this); antes.setImageResource(R.drawable.abertura); antes.setScaleType(android.widget.ImageView.ScaleType.CENTER_CROP); dentro.addView(antes, -1, -1); TextureView t = new TextureView(this); t.setOpaque(false); dentro.addView(t, -1, -1);
        t.setSurfaceTextureListener(new TextureView.SurfaceTextureListener() {
            @Override public void onSurfaceTextureAvailable(SurfaceTexture s, int w, int h) { try { larga(); filme = new MediaPlayer(); filme.setDataSource(Principal.this, Uri.parse("android.resource://" + getPackageName() + "/" + R.raw.abertura)); filme.setSurface(new Surface(s)); filme.setVolume(0, 0); filme.setLooping(true); filme.setOnErrorListener((m, a, b) -> true); filme.setOnPreparedListener(m -> { if (m == filme) { corta(t, w, h, m.getVideoWidth(), m.getVideoHeight()); m.start(); } }); filme.prepareAsync(); } catch (Exception x) { larga(); } }
            @Override public void onSurfaceTextureSizeChanged(SurfaceTexture s, int w, int h) { if (filme != null) corta(t, w, h, 1920, 1080); }
            @Override public boolean onSurfaceTextureDestroyed(SurfaceTexture s) { return true; }
            @Override public void onSurfaceTextureUpdated(SurfaceTexture s) { }
        });
        View escuro = new View(this); escuro.setBackground(new GradientDrawable(GradientDrawable.Orientation.BOTTOM_TOP, new int[]{Ui.FUNDO, 0xCC04060A, 0x2204060A, 0x5504060A})); f.addView(escuro, -1, -1);
        LinearLayout l = Ui.coluna(this); int p = Ui.dp(this, 20); l.setPadding(p, p, p, p); l.addView(Ui.texto(this, "Plateia", 44, 700, Ui.BRANCO)); estado = Ui.texto(this, " ", 15, 500, 0xFFD5DEEA); l.addView(estado, Ui.todo(this, 8)); f.addView(l, new FrameLayout.LayoutParams(Math.min(getResources().getDisplayMetrics().widthPixels, Ui.dp(this, 600)), -2, Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL)); return f;
    }
    private static void corta(TextureView t, int w, int h, int vw, int vh) { if (vw == 0 || vh == 0) return; float s = Math.max((float) w / vw, (float) h / vh); android.graphics.Matrix m = new android.graphics.Matrix(); m.setScale(vw * s / w, vh * s / h, w / 2f, h / 2f); t.setTransform(m); }
    private LinearLayout cartao() { LinearLayout l = Ui.coluna(this); l.setBackground(Ui.forma(this, Ui.CARTAO, 24)); int p = Ui.dp(this, 18); l.setPadding(p, p, p, p); tudo.addView(l, Ui.todo(this, Ui.relevo ? 22 : 14)); return l; }
    private interface Dentro { void poe(LinearLayout l); }
    private void parte(LinearLayout c, String qual, int icone, String nome, String sub, Dentro d) {
        c.addView(Ui.comInterruptor(this, icone, nome, sub, g.liga(qual), v -> g.poe(qual, v))); if (d == null) return; LinearLayout dentro = Ui.coluna(this); dentro.setPadding(0, Ui.dp(this, 14), 0, 0); d.poe(dentro); boolean sim = aberta.equals(qual); dentro.setVisibility(sim ? View.VISIBLE : View.GONE);
        LinearLayout b = Ui.fila(this); b.setPadding(0, Ui.dp(this, 14), 0, 0); b.addView(Ui.texto(this, "Afinar", 15, 600, Ui.claro ? Ui.BRANCO : Ui.AZUL), new LinearLayout.LayoutParams(0, -2, 1)); ImageView s = Ui.icone(this, R.drawable.i_baixo, Ui.AZUL, 26); s.setRotation(sim ? 180 : 0); b.addView(s); b.setMinimumHeight(Ui.dp(this, 44));
        b.setOnClickListener(v -> { boolean a = dentro.getVisibility() != View.VISIBLE; aberta = a ? qual : ""; android.transition.TransitionManager.beginDelayedTransition(tudo, new android.transition.AutoTransition().setDuration(220)); dentro.setVisibility(a ? View.VISIBLE : View.GONE); s.animate().rotation(a ? 180 : 0).setDuration(220).start(); }); c.addView(b); c.addView(dentro);
    }
    private void stremio() {
        LinearLayout c = cartao(); Intent i = getPackageManager().getLaunchIntentForPackage(STREMIO); c.addView(Ui.linha(this, R.drawable.i_toca, "Ligar ao Stremio", i == null ? "Não encontrei o Stremio neste telemóvel" : "Só se faz uma vez", null)); if (i == null) return;
        String[] p = {"No Stremio, abre as Definições e desce até «Avançadas».", "Em «Leitor predefinido», escolhe «External».", "Põe um filme a tocar e, se aparecer um aviso sobre o servidor, toca em «Continuar».", "Quando o telemóvel perguntar com que aplicação abrir, escolhe Plateia e «Sempre»."};
        for (int k = 0; k < p.length; k++) { LinearLayout l = Ui.fila(this); l.setGravity(Gravity.TOP); TextView n = Ui.texto(this, "" + (k + 1), 14, 700, Ui.SOBRE); n.setGravity(Gravity.CENTER); n.setBackground(Ui.forma(this, Ui.claro ? 0xFFD24A12 : Ui.AZUL, 13)); LinearLayout.LayoutParams np = Ui.lp(Ui.dp(this, 26), Ui.dp(this, 26)); np.rightMargin = Ui.dp(this, 16); l.addView(n, np); TextView t = Ui.texto(this, p[k], 15, 400, Ui.claro ? Ui.BRANCO : 0xFFD5DEEA); t.setPadding(0, Ui.dp(this, 3), 0, 0); l.addView(t, new LinearLayout.LayoutParams(0, -2, 1)); c.addView(l, Ui.todo(this, k == 0 ? 16 : 12)); }
        c.addView(Ui.botao(this, "Abrir o Stremio", true, () -> startActivity(i)), Ui.todo(this, 18));
    }
    private void mudou() {
        if (visor != null) visor.poe(vigia); if (estado == null) return; StringBuilder s = new StringBuilder(); if (vigia.graus > 0) s.append(String.format(Ui.PT, "%.0f °C, ", vigia.graus)); s.append(vigia.bateria).append("% de bateria"); if (vigia.carrega) s.append(", a carregar"); else if (vigia.watts > 0) s.append(String.format(Ui.PT, ", a gastar %.1f W", vigia.watts)); if (vigia.corte > 0) s.append("\n").append(vigia.corte == 2 ? "Filtros em pausa" : "Filtros reduzidos").append(vigia.poupa ? ": poupança de energia ligada" : vigia.bateria <= 20 && !vigia.carrega ? ": pouca bateria" : ": telemóvel quente"); estado.setText(s);
    }
    private String gasto() {
        float a = g.p.getFloat("wn:com", 0), b = g.p.getFloat("wn:sem", 0); int im = g.p.getInt("ult:imagens", 0), pe = g.p.getInt("ult:perdidas", 0); StringBuilder s = new StringBuilder();
        if (a < 6 && b < 6) s.append("Ainda não medi. Vê um filme sem o telemóvel ligado à corrente e volta aqui."); else { if (a >= 6) s.append(String.format(Ui.PT, "Com filtros: %.1f W", g.p.getFloat("w:com", 0) / a)); if (b >= 6) s.append(s.length() > 0 ? "\n" : "").append(String.format(Ui.PT, "Sem filtros: %.1f W", g.p.getFloat("w:sem", 0) / b)); s.append("\nÉ o telemóvel inteiro, com o ecrã aceso."); }
        if (im > 0) s.append(String.format(Ui.PT, "\nÚltimo filme: %d imagens falhadas em %,d", pe, im)); return s.toString();
    }
    private void repoe() {
        Dialog d = new Dialog(this); LinearLayout c = Ui.coluna(this); int f = Ui.dp(this, 24); c.setPadding(f, f, f, f); c.setBackground(Ui.lisa(this, Ui.CARTAO, 24));
        c.addView(Ui.texto(this, "Repor tudo?", 21, 600, Ui.BRANCO)); TextView t = Ui.texto(this, "Volta tudo a como estava quando instalaste. Os sítios onde ficaste em cada filme não se perdem.", 16, 400, Ui.SUAVE); c.addView(t, Ui.todo(this, 10));
        LinearLayout b = Ui.fila(this); LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(0, -2, 1); p.leftMargin = Ui.dp(this, 12);
        b.addView(Ui.botao(this, "Cancelar", false, d::dismiss), new LinearLayout.LayoutParams(0, -2, 1)); b.addView(Ui.botao(this, "Repor", true, () -> { d.dismiss(); g.repoe(); tema(); monta(); }), p); c.addView(b, Ui.todo(this, 24));
        d.requestWindowFeature(Window.FEATURE_NO_TITLE); d.setContentView(c); Window w = d.getWindow(); w.setBackgroundDrawable(new ColorDrawable(0)); w.setLayout(Math.min(getResources().getDisplayMetrics().widthPixels - Ui.dp(this, 40), Ui.dp(this, 440)), -2); d.show();
    }
    private void versao() { if (versao == null) return; versao.setText("Versão " + Versao.esta(this).versionName + (Versao.estado.isEmpty() ? "" : "\n" + Versao.estado)); bVersao.setText(Versao.pergunta != null ? "Confirmar" : "Atualizar"); bVersao.setEnabled(!Versao.ocupado); bVersao.setAlpha(Versao.ocupado ? .5f : 1); }
    @Override protected void onActivityResult(int q, int r, Intent i) { super.onActivityResult(q, r, i); if (q == ABRE && r == RESULT_OK && i != null && i.getData() != null) startActivity(new Intent(this, Sala.class).setAction(Intent.ACTION_VIEW).setDataAndType(i.getData(), "video/*").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)); }
}
