package pt.fortyplanner.mare;

import android.app.Activity;
import android.app.AlertDialog;
import android.os.Bundle;

/** Aberto pelo Health Connect, para explicar porque é que o Maré quer ler os passos. */
public final class Porque extends Activity {
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        new AlertDialog.Builder(this).setTitle("Os teus passos").setMessage("O Maré mostra no ecrã inicial os passos que deste hoje. Lê só esse número, e ele não sai do telemóvel.")
            .setPositiveButton("Percebi", null).setOnDismissListener(d -> finish()).show();
    }
}
