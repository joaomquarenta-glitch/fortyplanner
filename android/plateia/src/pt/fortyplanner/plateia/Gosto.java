package pt.fortyplanner.plateia;

import android.content.Context;
import android.content.SharedPreferences;

import java.util.Map;

/** O que ele escolheu. Fica só no telemóvel. */
final class Gosto {
    static final int POUPAR = 0, EQUILIBRIO = 1, MAXIMO = 2;
    final SharedPreferences p;
    Gosto(Context c) { p = c.getSharedPreferences("plateia", 0); }

    int modo() { return p.getInt("modo", EQUILIBRIO); }
    boolean liga(String o) { return p.getBoolean(o, !o.equals("noite")); } // video, som, ecra e legendas começam ligados
    float quanto(String o) { return p.getFloat(o, o.equals("nitidez") ? .4f : o.equals("limpar") ? .35f : o.equals("vozes") ? .4f : o.equals("sala") ? .3f : 0); }
    void poe(String o, boolean v) { p.edit().putBoolean(o, v).apply(); }
    void poe(String o, float v) { p.edit().putFloat(o, v).apply(); }
    void poe(String o, int v) { p.edit().putInt(o, v).apply(); }

    /** Onde ficou cada filme. Guarda os últimos 200. */
    long ficou(String chave) { return p.getLong("em:" + chave, 0); }
    void ficou(String chave, long ms) {
        SharedPreferences.Editor e = p.edit(); if (ms <= 0) e.remove("em:" + chave).remove("dia:" + chave); else e.putLong("em:" + chave, ms).putLong("dia:" + chave, System.currentTimeMillis()); e.apply();
        String velho = null; long quando = Long.MAX_VALUE; int n = 0;
        for (Map.Entry<String, ?> x : p.getAll().entrySet()) if (x.getKey().startsWith("dia:")) { n++; if ((Long) x.getValue() < quando) { quando = (Long) x.getValue(); velho = x.getKey().substring(4); } }
        if (n > 200) p.edit().remove("em:" + velho).remove("dia:" + velho).apply();
    }
    /** Volta ao princípio, menos os sítios onde ficaram os filmes. */
    void repoe() {
        SharedPreferences.Editor e = p.edit();
        for (String k : p.getAll().keySet()) if (!k.startsWith("em:") && !k.startsWith("dia:")) e.remove(k);
        e.commit();
    }
}
