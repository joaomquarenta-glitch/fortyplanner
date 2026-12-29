package pt.fortyplanner.timbre;

import android.app.Activity;
import android.app.StatusBarManager;
import android.content.ComponentName;
import android.content.pm.PackageManager;
import android.graphics.drawable.Icon;
import android.os.Bundle;
import android.os.PowerManager;
import android.view.Gravity;
import android.view.WindowInsets;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

/** Tudo o que não é preciso ter sempre à vista. */
public final class Definicoes extends Activity {
    static String medido = ""; private Gosto g; private LinearLayout c; private TextView versao, bVersao; private boolean mede;
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b); g = new Gosto(this); getWindow().setDecorFitsSystemWindows(false); Ui.tema(this, g.claro()); ScrollView r = new ScrollView(this); r.setBackgroundColor(Ui.FUNDO); r.setClipToPadding(false); r.setVerticalScrollBarEnabled(false); c = Ui.coluna(this); r.addView(c);
        r.setOnApplyWindowInsetsListener((v, w) -> { android.graphics.Insets i = w.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout()); v.setPadding(px(16), i.top + px(12), px(16), i.bottom + px(24)); return w; }); setContentView(r);
    }
    private int px(float x) { return Ui.dp(this, x); }
    @Override protected void onResume() { super.onResume(); Versao.ecra = this::versao; monta(); if (Versao.pergunta != null) versao(); }
    @Override protected void onPause() { super.onPause(); Versao.ecra = null; }

    private void monta() {
        c.removeAllViews(); LinearLayout t = Ui.fila(this); TextView n = Ui.texto(this, "Definições", 32, 600, Ui.BRANCO); n.setTypeface(Ui.estreita(this, 600)); t.addView(n, new LinearLayout.LayoutParams(0, -2, 1)); ImageView f = Ui.botaoRedondo(this, R.drawable.i_fecha, "Fechar", 48, 12, v -> finish()); t.addView(f); t.setPadding(px(8), 0, 0, 0); c.addView(t);

        LinearLayout asp = bloco(); asp.addView(Ui.texto(this, "Aspeto", 19, 600, Ui.BRANCO)); LinearLayout dois = Ui.fila(this); for (int i = 0; i < 2; i++) { boolean cl = i == 1; LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(0, -2, 1); if (cl) p.leftMargin = px(12); dois.addView(tema(cl), p); } asp.addView(dois, Ui.todo(this, 14));

        LinearLayout a = bloco(); int al = g.medido(); a.addView(Ui.texto(this, "Onde a afinação entra", 19, 600, Ui.BRANCO));
        a.addView(Ui.texto(this, mede ? "A medir…" : al == Gosto.TUDO ? "Em todo o telemóvel, medido no teste." : al == Gosto.ALGUMAS ? "Nas aplicações que se anunciam, como o Spotify. Medido no teste." : al == Gosto.NADA ? "O teste não mostrou diferença. O Timbre tenta aplicação a aplicação." : "Ainda não foi testado.", 16, 400, Ui.SUAVE), Ui.todo(this, 8));
        TextView b = Ui.botao(this, "Repetir o teste", false, this::testa); b.setEnabled(!mede); b.setAlpha(mede ? .5f : 1); a.addView(b, Ui.todo(this, 18));
        if (al != Gosto.SEM_TESTE && al != Gosto.TUDO) a.addView(Ui.comInterruptor(this, 0, "Tentar em todo o telemóvel", "Para o YouTube e outras que não se anunciam. Liga, põe um vídeo a tocar e compara com o original: se não ouvires diferença, desliga.", g.p.getBoolean("forca", false), x -> { g.p.edit().putBoolean("forca", x).apply(); Motor.mudou(); }), Ui.todo(this, 16));

        Saida s = Saida.agora(this, g); LinearLayout h = bloco(); h.addView(Ui.texto(this, "Auscultadores", 19, 600, Ui.BRANCO));
        if (s.crua.isEmpty() && s.qual == Afina.ALTIFALANTES) h.addView(Ui.texto(this, "Os WH-1000XM5 são reconhecidos pelo nome quando os ligas.", 16, 400, Ui.SUAVE), Ui.todo(this, 8));
        else { boolean certos = s.nome.equals("Sony WH-1000XM5"); if (certos) h.addView(Ui.texto(this, "Sony WH-1000XM5 reconhecidos. Na aplicação da Sony, deixa o equalizador desligado, para não somar duas correções.", 16, 400, Ui.SUAVE), Ui.todo(this, 8)); else if (!s.crua.isEmpty()) h.addView(Ui.comInterruptor(this, 0, "São os meus WH-1000XM5", s.nome + ". Liga isto se mudaste o nome dos Sony ou se os usas com cabo.", s.qual == Afina.XM5, x -> { g.p.edit().putBoolean("xm5:" + s.crua, x).apply(); Motor.mudou(); }), Ui.todo(this, 10)); else h.addView(Ui.texto(this, s.nome + ", com os teus ajustes.", 16, 400, Ui.SUAVE), Ui.todo(this, 8)); }

        LinearLayout q = bloco(); q.addView(Ui.texto(this, "Sempre à mão", 19, 600, Ui.BRANCO)); boolean livre = getSystemService(PowerManager.class).isIgnoringBatteryOptimizations(getPackageName());
        q.addView(Ui.texto(this, livre ? "O Android deixa o Timbre trabalhar com o ecrã apagado." : "O Android pode desligar o Timbre com o ecrã apagado.", 16, 400, Ui.SUAVE), Ui.todo(this, 8)); if (!livre) q.addView(Ui.botao(this, "Deixar trabalhar", true, () -> Principal.bateria(this)), Ui.todo(this, 18));
        q.addView(Ui.botao(this, "Pôr o botão no painel rápido", false, () -> getSystemService(StatusBarManager.class).requestAddTileService(new ComponentName(this, Botao.class), "Timbre", Icon.createWithResource(this, R.drawable.i_grao), getMainExecutor(), x -> { })), Ui.todo(this, 12));

        LinearLayout e = bloco(); e.addView(Ui.texto(this, "Imagem", 19, 600, Ui.BRANCO)); if (!medido.isEmpty()) e.addView(Ui.texto(this, medido + ".", 16, 400, Ui.SUAVE), Ui.todo(this, 8));
        if (getDisplay().isHdr()) e.addView(Ui.comInterruptor(this, 0, "Brilho HDR", "Os grãos brilham mais do que o branco. Gasta mais bateria.", g.p.getBoolean("hdr", true), x -> g.p.edit().putBoolean("hdr", x).apply()), Ui.todo(this, 12));

        LinearLayout v = bloco(); v.addView(Ui.texto(this, "Versão", 19, 600, Ui.BRANCO)); versao = Ui.texto(this, "", 16, 400, Ui.SUAVE); v.addView(versao, Ui.todo(this, 8)); bVersao = Ui.botao(this, "Atualizar", false, () -> { if (Versao.pergunta != null) { android.content.Intent i = Versao.pergunta; Versao.pergunta = null; startActivity(i); } else Versao.atualiza(this); }); v.addView(bVersao, Ui.todo(this, 18)); versao();
        TextView cr = Ui.texto(this, "Correção dos WH-1000XM5: medições de oratory1990, no AutoEq (MIT, © Jaakko Pasanen). Letra: Instrument Sans (OFL).", 13, 400, Ui.SUAVE); cr.setPadding(px(8), 0, px(8), 0); c.addView(cr, Ui.todo(this, 20));
    }
    private LinearLayout bloco() { LinearLayout l = Ui.coluna(this); l.setPadding(px(20), px(20), px(20), px(20)); l.setBackground(Ui.forma(this, Ui.CARTAO, 24)); c.addView(l, Ui.todo(this, c.getChildCount() == 1 ? 20 : 12)); return l; }
    /** Uma amostra de cada tema, para escolher a olhar. */
    private android.view.View tema(boolean cl) {
        boolean este = g.claro() == cl; LinearLayout l = Ui.coluna(this); l.setGravity(Gravity.CENTER_HORIZONTAL); ImageView i = new ImageView(this); i.setImageResource(R.drawable.icone_frente); i.setScaleType(ImageView.ScaleType.CENTER_CROP); if (cl) i.setColorFilter(0xFF1D1F24); android.graphics.drawable.GradientDrawable f = Ui.forma(this, cl ? 0xFFDCDEE4 : 0xFF030509, 18); f.setStroke(px(este ? 3 : 1), este ? Ui.AZUL : Ui.claro ? 0xFFC3C8D4 : 0xFF2C3646); i.setBackground(f); l.addView(i, new LinearLayout.LayoutParams(-1, px(112)));
        TextView t = Ui.texto(this, cl ? "Porcelana" : "Noite", 16, este ? 600 : 400, este ? Ui.BRANCO : Ui.SUAVE); t.setGravity(Gravity.CENTER); l.addView(t, Ui.todo(this, 10)); l.setSelected(este); l.setContentDescription("Tema " + (cl ? "Porcelana" : "Noite")); l.setOnClickListener(v -> { if (g.claro() == cl) return; v.performHapticFeedback(android.view.HapticFeedbackConstants.CONFIRM); g.p.edit().putBoolean("claro", cl).apply(); recreate(); }); return l;
    }
    private void testa() {
        if (checkSelfPermission(android.Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) { requestPermissions(new String[]{android.Manifest.permission.RECORD_AUDIO}, 2); return; }
        mede = true; monta(); Motor.prova(true); new Thread(() -> { android.os.SystemClock.sleep(300); int a = Prova.corre(); g.p.edit().putInt("alcance", a).apply(); Motor.prova(false); runOnUiThread(() -> { mede = false; if (!isDestroyed()) monta(); }); }).start();
    }
    @Override public void onRequestPermissionsResult(int q, String[] p, int[] r) { if (r.length > 0 && r[0] == PackageManager.PERMISSION_GRANTED) testa(); }
    private void versao() { if (versao == null) return; versao.setText("Versão " + Versao.esta(this).versionName + (Versao.estado.isEmpty() ? "" : "\n" + Versao.estado)); bVersao.setText(Versao.pergunta != null ? "Confirmar" : "Atualizar"); bVersao.setEnabled(!Versao.ocupado); bVersao.setAlpha(Versao.ocupado ? .5f : 1); }
}
