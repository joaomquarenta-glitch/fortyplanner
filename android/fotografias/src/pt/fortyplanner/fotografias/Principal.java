package pt.fortyplanner.fotografias;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.res.ColorStateList;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.net.Uri;
import android.os.Bundle;
import android.provider.Settings;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

/** Um ecrã: juntar as fotografias, abrir a Família e, no fim, apagar o ficheiro. */
public final class Principal extends Activity {
    private static final String FAMILIA = "https://joaomquarenta-glitch.github.io/fortyplanner/?fotos=1#/familia";
    private static final int AZUL = 0xFF0071E3, TEXTO = 0xFF1D1D1F, SUAVE = 0xFF5B5F6B;
    private TextView texto;
    private Button principal, apagar;
    private boolean ocupado;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        LinearLayout l = new LinearLayout(this);
        l.setOrientation(LinearLayout.VERTICAL);
        l.setGravity(Gravity.CENTER_VERTICAL);
        TextView titulo = new TextView(this);
        titulo.setText("Fotografias dos contactos");
        titulo.setTextSize(30); titulo.setTextColor(TEXTO); titulo.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL));
        l.addView(titulo);
        texto = new TextView(this);
        texto.setTextSize(17); texto.setTextColor(SUAVE); texto.setLineSpacing(0, 1.25f);
        l.addView(texto, margem(14));
        principal = botao(true);
        l.addView(principal, margem(30));
        apagar = botao(false);
        apagar.setText("Apagar o ficheiro");
        apagar.setVisibility(View.GONE);
        apagar.setOnClickListener(v -> { new Leitor(getContentResolver()).apaga(); inicio("O ficheiro foi apagado. Já podes desinstalar esta app."); });
        l.addView(apagar, margem(14));
        ScrollView s = new ScrollView(this);
        s.setFillViewport(true);
        s.addView(l);
        l.setPadding(px(26), px(24), px(26), px(24));
        s.setOnApplyWindowInsetsListener((v, i) -> { l.setPadding(px(26), i.getSystemWindowInsetTop() + px(24), px(26), i.getSystemWindowInsetBottom() + px(24)); return i; });
        setContentView(s);
        inicio("Junta num ficheiro as fotografias grandes dos teus contactos, para as abrires na Família.\n\nEsta app não tem acesso à internet: nada sai do telemóvel.");
    }

    private void inicio(String t) {
        texto.setText(t);
        apagar.setVisibility(View.GONE);
        acao("Juntar as fotografias", v -> comeca());
    }

    private void acao(String t, View.OnClickListener f) { principal.setText(t); principal.setEnabled(true); principal.setAlpha(1f); principal.setOnClickListener(f); }

    private void comeca() {
        if (ocupado) return;
        if (checkSelfPermission(Manifest.permission.READ_CONTACTS) != PackageManager.PERMISSION_GRANTED) { requestPermissions(new String[] {Manifest.permission.READ_CONTACTS}, 1); return; }
        ocupado = true;
        principal.setEnabled(false); principal.setAlpha(.5f);
        texto.setText("A ler os contactos…");
        new Thread(() -> {
            Leitor.Resultado r = null;
            try { r = new Leitor(getContentResolver()).guarda((n, total) -> { if (n % 5 == 0 || n == total) runOnUiThread(() -> texto.setText("A ler " + n + " de " + total + "…")); }); } catch (Exception x) { /* mensagem abaixo */ }
            final Leitor.Resultado f = r;
            runOnUiThread(() -> fim(f));
        }).start();
    }

    private void fim(Leitor.Resultado r) {
        ocupado = false;
        if (r == null) { inicio("Não consegui guardar o ficheiro. Tenta outra vez."); return; }
        if (r.grandes == 0) { inicio(r.miniaturas == 0 ? "Não encontrei fotografias nos contactos deste telemóvel." : "Os contactos deste telemóvel só têm miniaturas. Não há fotografias grandes para juntar."); return; }
        String mini = r.miniaturas == 0 ? "" : r.miniaturas == 1 ? "\n\nUma pessoa só tem miniatura e ficou de fora." : "\n\n" + r.miniaturas + " pessoas só têm miniatura e ficaram de fora.";
        texto.setText((r.grandes == 1 ? "Uma fotografia grande guardada" : r.grandes + " fotografias grandes guardadas") + " em Transferências, no ficheiro " + Leitor.FICHEIRO + "." + mini + "\n\nAgora abre a Família, toca em «Abrir ficheiro» e escolhe-o. No fim, volta aqui para o apagar.");
        acao("Abrir a Família", v -> { try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(FAMILIA))); } catch (ActivityNotFoundException x) { texto.setText("Abre o FortyPlanner, na Família, e toca em «Abrir ficheiro»."); } });
        apagar.setVisibility(View.VISIBLE);
    }

    @Override public void onRequestPermissionsResult(int c, String[] p, int[] r) {
        if (r.length > 0 && r[0] == PackageManager.PERMISSION_GRANTED) { comeca(); return; }
        texto.setText("Sem acesso aos contactos não consigo ler as fotografias.");
        if (!shouldShowRequestPermissionRationale(Manifest.permission.READ_CONTACTS)) acao("Abrir as definições", v -> { startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getPackageName(), null))); acao("Juntar as fotografias", w -> comeca()); });
    }

    private Button botao(boolean cheio) {
        Button b = new Button(this);
        b.setAllCaps(false); b.setTextSize(17); b.setTextColor(cheio ? 0xFFFFFFFF : AZUL); b.setStateListAnimator(null);
        GradientDrawable g = new GradientDrawable();
        g.setCornerRadius(px(18)); g.setColor(cheio ? AZUL : 0xCCFFFFFF);
        b.setBackground(new RippleDrawable(ColorStateList.valueOf(0x33000000), g, null));
        b.setMinHeight(px(56));
        return b;
    }

    private LinearLayout.LayoutParams margem(int cima) { LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-1, -2); p.topMargin = px(cima); return p; }
    private int px(int dp) { return Math.round(dp * getResources().getDisplayMetrics().density); }
}
