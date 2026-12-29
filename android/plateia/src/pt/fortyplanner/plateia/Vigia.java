package pt.fortyplanner.plateia;

import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.os.BatteryManager;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;

/** Olha pelo telemóvel de dez em dez segundos: calor, bateria e consumo. É quem manda baixar os filtros antes de ele aquecer. */
final class Vigia implements Runnable {
    private final Context c; private final Runnable mudou; private final Handler h = new Handler(Looper.getMainLooper());
    private final PowerManager pm; private final BatteryManager bm;
    float calor = Float.NaN, graus, watts; int bateria = 100, corte; boolean carrega, poupa; private boolean vivo;
    Vigia(Context c, Runnable mudou) { this.c = c.getApplicationContext(); this.mudou = mudou; pm = c.getSystemService(PowerManager.class); bm = c.getSystemService(BatteryManager.class); }
    void comeca() { if (vivo) return; vivo = true; run(); }
    void para() { vivo = false; h.removeCallbacks(this); }

    @Override public void run() {
        if (!vivo) return;
        Intent b = c.registerReceiver(null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
        if (b != null) {
            graus = b.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, 0) / 10f; bateria = Math.round(b.getIntExtra(BatteryManager.EXTRA_LEVEL, 100) * 100f / Math.max(1, b.getIntExtra(BatteryManager.EXTRA_SCALE, 100)));
            carrega = b.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0) != 0; float w = mil(bm.getLongProperty(BatteryManager.BATTERY_PROPERTY_CURRENT_NOW)) * b.getIntExtra(BatteryManager.EXTRA_VOLTAGE, 0) / 1e6f;
            watts = carrega || w < .1f || w > 25 ? 0 : w;
        }
        if (graus > 0) { android.content.SharedPreferences g = c.getSharedPreferences("plateia", 0); String a = g.getString("historia", ""), n = Visor.junta(a, (int) (System.currentTimeMillis() / 60000), graus, bateria); if (!n.equals(a)) g.edit().putString("historia", n).apply(); }
        poupa = pm.isPowerSaveMode(); calor = pm.getThermalHeadroom(10); int e = pm.getCurrentThermalStatus();
        corte = decide(corte, calor, e, bateria, carrega, poupa); mudou.run(); h.postDelayed(this, 10_000);
    }
    /** 0 à vontade, 1 menos filtros, 2 nenhum. Só volta a subir quando já arrefeceu a sério, para não andar a saltar. */
    static int decide(int antes, float calor, int estado, int bateria, boolean carrega, boolean poupa) {
        if (poupa || bateria <= 20 && !carrega) return 2;
        if (estado >= PowerManager.THERMAL_STATUS_SEVERE || calor >= .95f) return 2;
        if (estado >= PowerManager.THERMAL_STATUS_MODERATE || calor >= .85f) return Math.max(1, antes == 2 && calor >= .88f ? 2 : 1);
        return antes > 0 && calor >= .78f ? 1 : 0;
    }
    String porque() { return corte == 0 ? null : poupa ? "O telemóvel está a poupar energia, por isso o filme vai direto, sem filtros." : bateria <= 20 && !carrega ? "Com menos de 20% de bateria, o filme vai direto, sem filtros." : corte == 2 ? "O telemóvel está quente, por isso desliguei os filtros. Voltam sozinhos quando arrefecer." : "O telemóvel está a aquecer, por isso baixei os filtros."; }
    /** Há telemóveis que respondem em milésimos e outros em milionésimos, com sinal ou sem ele. */
    static float mil(long v) { if (v == Long.MIN_VALUE || v == Integer.MIN_VALUE) return 0; float a = Math.abs(v); return a > 20000 ? a / 1000 : a; }
}
