package pt.fortyplanner.timbre;

import android.content.Context;
import android.content.SharedPreferences;

/** O que a pessoa escolheu. Cada saída de som guarda os seus quatro ajustes. */
final class Gosto {
    static final String[] AJUSTES = {"graves", "voz", "brilho", "noite"}; static final int SEM_TESTE = 0, TUDO = 1, ALGUMAS = 2, NADA = 3;
    final SharedPreferences p; Gosto(Context c) { p = c.getApplicationContext().getSharedPreferences("timbre", 0); }
    boolean ligado() { return p.getBoolean("ligado", true); }
    boolean claro() { return p.getBoolean("claro", true); }
    float ajuste(int saida, int q) { return p.getFloat(AJUSTES[q] + saida, saida == Afina.ALTIFALANTES && q == 1 ? .3f : 0); }
    void ajuste(int saida, int q, float v) { p.edit().putFloat(AJUSTES[q] + saida, v).apply(); }
    /** O que o teste descobriu neste telemóvel. */
    int alcance() { return p.getBoolean("forca", false) ? TUDO : medido(); }
    int medido() { return p.getInt("alcance", SEM_TESTE); }
    Afina afina(int saida) { return Afina.de(saida, ajuste(saida, 0), ajuste(saida, 1), ajuste(saida, 2), ajuste(saida, 3)); }
}
