package pt.fortyplanner.fotografias;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

/** Recebe do FortyPlanner a ligação do widget e pede ao Android que o ponha no ecrã. A pessoa só toca em «Adicionar». */
public final class Ligar extends Activity {
    private TextView texto;
    private Button por;
    private boolean pediu;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        LinearLayout l = new LinearLayout(this);
        l.setOrientation(LinearLayout.VERTICAL);
        l.setGravity(Gravity.CENTER_VERTICAL);
        int m = Aspeto.px(this, 26);
        l.setPadding(m, m, m, m);
        TextView t = Aspeto.texto(this, 30, true);
        t.setText("Widget do FortyPlanner");
        l.addView(t);
        texto = Aspeto.texto(this, 17, false);
        l.addView(texto, Aspeto.margem(this, 14));
        por = Aspeto.botao(this, true);
        por.setText("Pôr no ecrã do telemóvel");
        por.setOnClickListener(v -> poe());
        l.addView(por, Aspeto.margem(this, 30));
        Button volta = Aspeto.botao(this, false);
        volta.setText("Voltar ao FortyPlanner");
        volta.setOnClickListener(v -> { try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(Ponte.ORIGEM + "/fortyplanner/#/inicio")).setPackage(Desenho.forty(this))); } catch (RuntimeException x) { /* sem navegador */ } finish(); });
        l.addView(volta, Aspeto.margem(this, 20));
        setContentView(l);
        if (b == null) recebe(getIntent()); else mostra();
    }

    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); recebe(i); }
    @Override protected void onResume() { super.onResume(); if (pediu) mostra(); }

    private void recebe(Intent i) {
        Uri u = i.getData();
        pediu = false;
        if (u == null || !u.isHierarchical() || !Busca.liga(this, u.getQueryParameter("t"), u.getQueryParameter("k"))) { mostra(); return; }
        por.setVisibility(View.GONE);
        texto.setText("A ir buscar o teu dia…");
        new Thread(() -> {
            Busca.agora(this);
            if (Widget.quantos(this) > 0) Widget.desenha(this);
            runOnUiThread(() -> { if (isFinishing()) return; if (Widget.quantos(this) > 0) mostra(); else poe(); });
        }).start();
    }

    private void poe() {
        pediu = true;
        boolean ha;
        try { ha = Widget.poe(this); } catch (RuntimeException x) { ha = false; }
        por.setVisibility(ha ? View.VISIBLE : View.GONE);
        texto.setText(ha ? "Toca em «Adicionar» e o widget aparece no ecrã do telemóvel." : A_MAO);
    }

    private void mostra() {
        boolean la = Widget.quantos(this) > 0;
        // Fica sempre à mão: há ecrãs principais que perdem o widget sem avisar.
        por.setVisibility(Busca.ligado(this) ? View.VISIBLE : View.GONE);
        por.setText(la ? "Pôr outra vez no ecrã" : "Pôr no ecrã do telemóvel");
        texto.setText(la ? "O widget está no ecrã e atualiza-se sozinho. Para o mudar de tamanho, carrega nele sem largar." : Busca.ligado(this) ? "O widget ainda não está no ecrã. Se o botão não fizer nada: " + A_MAO.substring(0, 1).toLowerCase() + A_MAO.substring(1) : "Abre o FortyPlanner, toca em «Mais» e em «Widget do telemóvel».");
    }
    private static final String A_MAO = "Carrega num espaço vazio do ecrã do telemóvel, toca em «Widgets» e escolhe «O meu dia», em Forty Fotografias.";
}
