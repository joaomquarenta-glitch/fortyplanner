package pt.fortyplanner.mare;

import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.os.BatteryManager;
import android.os.Handler;
import android.os.Looper;

/** Mede quanta bateria o telemóvel gasta com cada cenário à vista, ecrã incluído. Só conta fora do carregador; fica tudo no telemóvel. */
final class Energia {
    private static final long PASSO = 10_000; private static final float CHEGA = 300, MEMORIA = 2 * 3600; // segundos: a partir de quando se acredita, e quanto passado se guarda
    private static final Handler h = new Handler(Looper.getMainLooper());
    private static Context c; private static int cena = -1; private static float soma, tempo; private static long antes;
    private static final Runnable conta = new Runnable() { @Override public void run() { le(); h.postDelayed(this, PASSO); } };

    static void comeca(Context x, int qual) { para(); c = x.getApplicationContext(); cena = qual; antes = 0; h.postDelayed(conta, 3000); } // os primeiros segundos ainda são da aplicação que estava aberta
    static void para() {
        h.removeCallbacks(conta); if (cena < 0) return;
        if (tempo > 0) {
            SharedPreferences p = p(c); float s = p.getFloat("gasto:" + cena, 0) + soma, t = p.getFloat("medido:" + cena, 0) + tempo, k = t > MEMORIA ? MEMORIA / t : 1;
            p.edit().putFloat("gasto:" + cena, s * k).putFloat("medido:" + cena, t * k).apply();
        }
        soma = tempo = 0; cena = -1;
    }
    private static SharedPreferences p(Context x) { return x.getSharedPreferences("energia", 0); }
    private static void le() {
        long agora = android.os.SystemClock.elapsedRealtime(), d = antes == 0 ? 0 : agora - antes; antes = agora;
        Intent i = c.registerReceiver(null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED)); if (i == null || i.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0) != 0) { antes = 0; return; }
        if (d <= 0 || d > 3 * PASSO) return;
        BatteryManager b = c.getSystemService(BatteryManager.class);
        float ma = mil(b.getLongProperty(BatteryManager.BATTERY_PROPERTY_CURRENT_NOW)), cheia = mil(b.getLongProperty(BatteryManager.BATTERY_PROPERTY_CHARGE_COUNTER)) / Math.max(.05f, Cena.bateria(c));
        if (ma < 20 || ma > 8000 || cheia < 2000 || cheia > 15000) return;
        soma += ma / cheia * 100 * d / 1000; tempo += d / 1000f; // percentagem por hora, vezes os segundos em que foi assim
    }
    /** Há telemóveis que respondem em milésimos e outros em milionésimos, com sinal ou sem ele. */
    private static float mil(long v) { if (v == Long.MIN_VALUE || v == Integer.MIN_VALUE) return 0; float a = Math.abs(v); return a > 20000 ? a / 1000 : a; }
    /** «4,2% por hora», ou null enquanto não há medida que chegue. */
    static String diz(Context x, int qual) {
        SharedPreferences p = p(x); float t = p.getFloat("medido:" + qual, 0), s = p.getFloat("gasto:" + qual, 0); if (qual == cena) { t += tempo; s += soma; }
        return t < CHEGA ? null : String.format(Palavras.PT, "%.1f%% da bateria por hora", s / t);
    }
}
