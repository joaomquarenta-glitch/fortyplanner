package pt.fortyplanner.mare;

import android.content.Context;
import android.os.BatteryManager;

import java.text.SimpleDateFormat;
import java.util.Date;

/** A que horas a bateria fica cheia. */
final class Carga {
    /** «14:20», ou null enquanto não se sabe. O sistema é quem melhor o calcula; se não o disser, faz-se a conta com a corrente que está a entrar. */
    static String hora(Context c, float carga) {
        BatteryManager b = c.getSystemService(BatteryManager.class); long ms = -1;
        try { ms = b.computeChargeTimeRemaining(); } catch (RuntimeException e) { /* faz-se a conta */ }
        if (ms <= 0) ms = conta(Energia.mil(b.getLongProperty(BatteryManager.BATTERY_PROPERTY_CURRENT_NOW)), Energia.mil(b.getLongProperty(BatteryManager.BATTERY_PROPERTY_CHARGE_COUNTER)), carga);
        return ms <= 0 || ms > 12 * 3600_000L ? null : new SimpleDateFormat("HH:mm", Palavras.PT).format(new Date(System.currentTimeMillis() + ms));
    }
    /** Os últimos 20% entram a cerca de metade da velocidade. Com pouca corrente ou números sem sentido, -1. */
    static long conta(float ma, float tem, float carga) {
        float cheia = tem / Math.max(.02f, carga); if (ma < 150 || ma > 20000 || cheia < 2000 || cheia > 15000 || carga >= 1) return -1;
        float depressa = Math.max(0, .8f - carga), devagar = 1 - Math.max(.8f, carga); if (carga > .8f) ma *= 1.4f; // acima dos 80% a corrente já vai a descer
        return (long) (cheia * (depressa + devagar * 2) / ma * 3600_000);
    }
}
