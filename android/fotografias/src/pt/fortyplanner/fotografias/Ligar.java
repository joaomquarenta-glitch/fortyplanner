package pt.fortyplanner.fotografias;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.provider.Settings;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

/** Recebe do FortyPlanner a ligação dos passos, pede as autorizações e conta logo. Com tudo já autorizado, conta e volta sozinha. */
public final class Ligar extends Activity {
    private TextView texto;
    private Button sim, volta;
    private String t, k;
    private boolean aLigar, pediuFechada; // aLigar: a primeira vez fica no ecrã, para se ver o resultado

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        LinearLayout l = new LinearLayout(this);
        l.setOrientation(LinearLayout.VERTICAL);
        l.setGravity(Gravity.CENTER_VERTICAL);
        int m = Aspeto.px(this, 26);
        l.setPadding(m, m, m, m);
        TextView titulo = Aspeto.texto(this, 30, true);
        titulo.setText("Os teus passos");
        l.addView(titulo);
        texto = Aspeto.texto(this, 17, false);
        l.addView(texto, Aspeto.margem(this, 14));
        sim = Aspeto.botao(this, true);
        l.addView(sim, Aspeto.margem(this, 30));
        volta = Aspeto.botao(this, false);
        volta.setText("Voltar ao FortyPlanner");
        volta.setOnClickListener(v -> finish());
        l.addView(volta, Aspeto.margem(this, 12));
        setContentView(l);
        recebe(getIntent());
    }

    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); recebe(i); }

    private void diz(String s, String botao, Runnable faz) {
        texto.setText(s);
        sim.setVisibility(botao == null ? View.GONE : View.VISIBLE);
        volta.setLayoutParams(Aspeto.margem(this, botao == null ? 30 : 12)); // sozinho, fica à distância do texto que o outro teria
        if (botao != null) { sim.setText(botao); sim.setOnClickListener(v -> faz.run()); }
    }

    private void recebe(Intent i) {
        Uri u = Intent.ACTION_VIEW.equals(i.getAction()) ? i.getData() : null;
        t = u != null && u.isHierarchical() ? u.getQueryParameter("t") : null;
        k = t != null ? u.getQueryParameter("k") : null;
        if (!Passos.certo(t, k)) { diz("O número de passos de cada dia vai para o teu FortyPlanner, cifrado: só tu o consegues ler. Não é usado para mais nada.\n\nPara ligar, abre o FortyPlanner e toca em «Contar sozinho», no Movimento.", null, null); return; }
        if (!Passos.ha(this)) { diz("Este telemóvel não tem o Health Connect, que é quem conta os passos. Precisa do Android 14 ou mais recente.", null, null); return; }
        aLigar = !Passos.ligado(this) || Passos.outro(this, t);
        // Outra ligação não entra calada: qualquer página podia tentar trocá-la.
        if (Passos.outro(this, t)) diz("Os passos deste telemóvel já estão ligados. Se acabaste de os ligar outra vez no teu FortyPlanner, toca em «Trocar a ligação».", "Trocar a ligação", this::autoriza);
        else autoriza();
    }

    private void autoriza() {
        if (Passos.pode(this, Passos.LER) && Passos.pode(this, Passos.FECHADA)) { conta(); return; }
        aLigar = true; pediuFechada = false;
        diz("O telemóvel vai pedir duas autorizações: para ler os passos (liga «Passos» e toca em «Permitir») e para os ler em segundo plano, com o FortyPlanner fechado.", "Autorizar", this::pede);
        pede();
    }
    // Uma de cada vez: o Health Connect só mostra a segunda depois de ter a primeira.
    private void pede() { requestPermissions(new String[] {Passos.pode(this, Passos.LER) ? Passos.FECHADA : Passos.LER}, 1); }

    @Override public void onRequestPermissionsResult(int c, String[] p, int[] r) {
        if (r.length == 0) return; // pedido interrompido
        if (Passos.pode(this, Passos.LER)) {
            if (Passos.pode(this, Passos.FECHADA) || pediuFechada || p[0].equals(Passos.FECHADA)) { conta(); return; }
            pediuFechada = true;
            pede();
            return;
        }
        diz("Sem autorização para ler os passos não os consigo contar. Toca em «Abrir as autorizações», escolhe esta app e liga os passos. Depois volta ao FortyPlanner e toca outra vez em «Ligar».", "Abrir as autorizações", this::definicoes);
    }

    private void definicoes() {
        Intent[] onde = {new Intent("android.health.connect.action.MANAGE_HEALTH_PERMISSIONS").putExtra(Intent.EXTRA_PACKAGE_NAME, getPackageName()), new Intent("android.health.connect.action.HEALTH_HOME_SETTINGS"), new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getPackageName(), null))};
        for (Intent i : onde) try { startActivity(i); return; } catch (RuntimeException x) { /* tenta o seguinte */ }
    }

    private void conta() {
        Passos.liga(this, t, k);
        Passos.agenda(this);
        diz("A contar os teus passos…", null, null);
        new Thread(() -> {
            Passos.Fim f = Passos.manda(this);
            runOnUiThread(() -> { if (!isFinishing()) mostra(f); });
        }).start();
    }

    private void mostra(Passos.Fim f) {
        long n = Passos.hoje(this);
        String hoje = n > 0 ? "Hoje já deste " + String.format(new java.util.Locale("pt", "PT"), "%,d", n).replace('.', ' ') + " passos." : "O telemóvel começou agora a contar.";
        if (f == Passos.Fim.FEITO && !aLigar) { Toast.makeText(this, hoje, Toast.LENGTH_SHORT).show(); finish(); return; }
        switch (f) {
            case FEITO: diz("Está ligado. " + hoje + " Daqui para a frente os passos aparecem sozinhos no Movimento." + (Passos.pode(this, Passos.FECHADA) ? "" : "\n\nFalta permitir o acesso em segundo plano: sem ele, só conta quando tocares em «Contar agora»."), Passos.pode(this, Passos.FECHADA) ? null : "Permitir em segundo plano", this::definicoes); break;
            case SEM_REDE: diz("Os passos estão ligados, mas não há internet. Seguem sozinhos quando houver.", "Tentar outra vez", this::conta); break;
            case DESLIGADO: diz("Esta ligação já não existe. Volta ao FortyPlanner e toca outra vez em «Contar sozinho».", null, null); break;
            default: diz("O Health Connect não respondeu. Tenta outra vez daqui a pouco.", "Tentar outra vez", this::conta);
        }
    }
}
