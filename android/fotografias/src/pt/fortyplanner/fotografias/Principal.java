package pt.fortyplanner.fotografias;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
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

/** Abre, lê as fotografias e passa-as para a Família, tudo sozinho. Só para se for preciso autorizar os contactos. */
public final class Principal extends Activity {
    private static final String FAMILIA = Ponte.ORIGEM + "/fortyplanner/?fotos=%s#/familia";
    private static final int AZUL = 0xFF0071E3, TEXTO = 0xFF1D1D1F, SUAVE = 0xFF5B5F6B;
    private TextView texto;
    private Button principal;
    private boolean ocupado, saiu;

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
        principal = botao();
        l.addView(principal, margem(30));
        ScrollView s = new ScrollView(this);
        s.setFillViewport(true);
        s.addView(l);
        l.setPadding(px(26), px(24), px(26), px(24));
        s.setOnApplyWindowInsetsListener((v, i) -> { l.setPadding(px(26), i.getSystemWindowInsetTop() + px(24), px(26), i.getSystemWindowInsetBottom() + px(24)); return i; });
        setContentView(s);
        inicio("Leva as fotografias grandes dos teus contactos para a Família.");
        comeca();
    }

    // Tocar em «Trazer as fotografias» na Família com esta app ainda aberta.
    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); saiu = false; comeca(); }

    @Override protected void onResume() {
        super.onResume();
        if (saiu && !ocupado) inicio(Ponte.entregue ? "As fotografias já estão na Família. Podes fechar esta app." : "As fotografias ainda não chegaram à Família. Toca no botão e, se o Chrome perguntar, permite o acesso.");
    }

    private void inicio(String t) { texto.setText(t); acao("Trazer as fotografias", v -> comeca()); }

    private void acao(String t, View.OnClickListener f) { principal.setText(t); principal.setEnabled(true); principal.setAlpha(1f); principal.setOnClickListener(f); }

    private void comeca() {
        if (ocupado) return;
        if (checkSelfPermission(Manifest.permission.READ_CONTACTS) != PackageManager.PERMISSION_GRANTED) { requestPermissions(new String[] {Manifest.permission.READ_CONTACTS}, 1); return; }
        ocupado = true;
        principal.setEnabled(false); principal.setAlpha(.5f);
        texto.setText("A ler os contactos…");
        new Thread(() -> {
            Leitor.Resultado r = null;
            String ligacao = null;
            try { ligacao = Ponte.abre(); r = new Leitor(getContentResolver()).guarda(Ponte.ficheiro(this), (n, total) -> { if (n % 5 == 0 || n == total) runOnUiThread(() -> texto.setText("A ler " + n + " de " + total + "…")); }); } catch (Exception x) { /* mensagem abaixo */ }
            final Leitor.Resultado f = r;
            final String g = ligacao;
            runOnUiThread(() -> fim(f, g));
        }).start();
    }

    private void fim(Leitor.Resultado r, String ligacao) {
        ocupado = false;
        if (r == null || r.grandes == 0) Ponte.fecha();
        if (r == null) { inicio("Não consegui ler as fotografias. Tenta outra vez."); return; }
        if (r.grandes == 0) { inicio(r.miniaturas == 0 ? "Não encontrei fotografias nos contactos deste telemóvel." : "Os contactos deste telemóvel só têm miniaturas. Não há fotografias grandes para levar."); return; }
        texto.setText("A abrir a Família…");
        try {
            startForegroundService(new Intent(this, Ponte.class));
            Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(String.format(FAMILIA, ligacao)));
            i.setPackage(forty(i)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            saiu = true;
            startActivity(i);
        } catch (RuntimeException x) { Ponte.fecha(); saiu = false; inicio("Não consegui abrir o FortyPlanner. Confirma que o Chrome está instalado."); }
    }

    // O FortyPlanner instalado no ecrã principal; sem ele, o Chrome, que guarda os mesmos dados.
    private String forty(Intent i) {
        String chrome = null;
        for (ResolveInfo a : getPackageManager().queryIntentActivities(i, PackageManager.MATCH_ALL)) {
            String p = a.activityInfo.packageName;
            if (p.startsWith("org.chromium.webapk")) return p;
            if (p.equals("com.android.chrome")) chrome = p;
        }
        return chrome;
    }

    @Override public void onRequestPermissionsResult(int c, String[] p, int[] r) {
        if (r.length > 0 && r[0] == PackageManager.PERMISSION_GRANTED) { comeca(); return; }
        texto.setText("Sem acesso aos contactos não consigo ler as fotografias.");
        if (!shouldShowRequestPermissionRationale(Manifest.permission.READ_CONTACTS)) acao("Abrir as definições", v -> { startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getPackageName(), null))); acao("Trazer as fotografias", w -> comeca()); });
    }

    private Button botao() {
        Button b = new Button(this);
        b.setAllCaps(false); b.setTextSize(17); b.setTextColor(0xFFFFFFFF); b.setStateListAnimator(null);
        GradientDrawable g = new GradientDrawable();
        g.setCornerRadius(px(18)); g.setColor(AZUL);
        b.setBackground(new RippleDrawable(ColorStateList.valueOf(0x33000000), g, null));
        b.setMinHeight(px(56));
        return b;
    }

    private LinearLayout.LayoutParams margem(int cima) { LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-1, -2); p.topMargin = px(cima); return p; }
    private int px(int dp) { return Math.round(dp * getResources().getDisplayMetrics().density); }
}
