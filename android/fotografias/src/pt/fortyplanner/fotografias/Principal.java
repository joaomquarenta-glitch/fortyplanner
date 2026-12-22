package pt.fortyplanner.fotografias;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import java.io.IOException;

/**
 * Abre o FortyPlanner e deixa a Ponte a entregar as fotografias, tudo sozinho. Só para se for preciso autorizar.
 * fortyfotos://galeria traz as fotografias do telemóvel (secção Fotografia); fortyfotos://trazer, as dos contactos (secção Família).
 */
public final class Principal extends Activity {
    private static final String FAMILIA = Ponte.ORIGEM + "/fortyplanner/?fotos=%s#/familia", FOTOGRAFIA = Ponte.ORIGEM + "/fortyplanner/?galeria=%s#/fotografia";
    private TextView titulo, texto;
    private Button principal, outro;
    private boolean saiu, galeria = true;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        LinearLayout l = new LinearLayout(this);
        l.setOrientation(LinearLayout.VERTICAL);
        l.setGravity(Gravity.CENTER_VERTICAL);
        titulo = Aspeto.texto(this, 30, true);
        l.addView(titulo);
        texto = Aspeto.texto(this, 17, false);
        l.addView(texto, Aspeto.margem(this, 14));
        principal = Aspeto.botao(this, true);
        l.addView(principal, Aspeto.margem(this, 30));
        outro = Aspeto.botao(this, false);
        l.addView(outro, Aspeto.margem(this, 12));
        ScrollView s = new ScrollView(this);
        s.setFillViewport(true);
        s.addView(l);
        l.setPadding(px(26), px(24), px(26), px(24));
        s.setOnApplyWindowInsetsListener((v, i) -> { l.setPadding(px(26), i.getSystemWindowInsetTop() + px(24), px(26), i.getSystemWindowInsetBottom() + px(24)); return i; });
        setContentView(s);
        pedido(getIntent());
    }

    // Tocar no botão do FortyPlanner com esta app ainda aberta.
    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); saiu = false; pedido(i); }

    private void pedido(Intent i) {
        Uri u = i.getData();
        galeria = u == null || !"trazer".equals(u.getHost());
        inicio(galeria ? "Leva as fotografias deste telemóvel para a secção Fotografia." : "Leva as fotografias grandes dos teus contactos para a Família.");
        comeca();
    }

    @Override protected void onResume() {
        super.onResume();
        String onde = galeria ? "à Fotografia" : "à Família";
        if (saiu) inicio(Ponte.entregue ? "As fotografias já chegaram " + onde + ". Podes fechar esta app." : galeria ? "As fotografias passam enquanto o FortyPlanner estiver aberto. Se parou, toca no botão: continua de onde ficou." : "As fotografias ainda não chegaram " + onde + ". Toca no botão e, se o Chrome perguntar, permite o acesso.");
    }

    private void inicio(String t) {
        titulo.setText(galeria ? "Fotografias do telemóvel" : "Fotografias dos contactos");
        texto.setText(t);
        acao("Trazer as fotografias", v -> comeca());
        outro.setText(galeria ? "Antes as dos contactos" : "Antes as do telemóvel");
        outro.setOnClickListener(v -> { galeria = !galeria; saiu = false; inicio(""); comeca(); });
    }

    private void acao(String t, View.OnClickListener f) { principal.setText(t); principal.setOnClickListener(f); }

    private String[] autorizacoes() {
        if (!galeria) return new String[] {Manifest.permission.READ_CONTACTS};
        return new String[] {Build.VERSION.SDK_INT >= 33 ? Manifest.permission.READ_MEDIA_IMAGES : Manifest.permission.READ_EXTERNAL_STORAGE, Manifest.permission.ACCESS_MEDIA_LOCATION};
    }

    private boolean pode() { return checkSelfPermission(autorizacoes()[0]) == PackageManager.PERMISSION_GRANTED; }

    private void comeca() {
        if (!pode()) { requestPermissions(autorizacoes(), 1); return; }
        texto.setText("A abrir o FortyPlanner…");
        try {
            String ligacao = Ponte.abre();
            startForegroundService(new Intent(this, Ponte.class).putExtra(Ponte.GALERIA, galeria));
            Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(String.format(galeria ? FOTOGRAFIA : FAMILIA, ligacao)));
            i.setPackage(Desenho.forty(this)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            saiu = true;
            startActivity(i);
        } catch (IOException | RuntimeException x) { Ponte.fecha(); saiu = false; inicio("Não consegui abrir o FortyPlanner. Confirma que o Chrome está instalado."); }
    }

    @Override public void onRequestPermissionsResult(int c, String[] p, int[] r) {
        if (r.length == 0) return; // pedido interrompido
        if (pode()) { comeca(); return; }
        texto.setText(galeria ? "Para arrumar as fotografias preciso de as ver todas. Quando o telemóvel perguntar, escolhe «Permitir tudo»." : "Sem acesso aos contactos não consigo ler as fotografias.");
        if (!shouldShowRequestPermissionRationale(p[0])) acao("Abrir as definições", v -> { startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getPackageName(), null))); acao("Trazer as fotografias", w -> comeca()); });
    }

    private int px(int dp) { return Aspeto.px(this, dp); }
}
