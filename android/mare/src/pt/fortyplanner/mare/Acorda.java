package pt.fortyplanner.mare;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import java.util.Calendar;

/** Acordar com o som do cenário: à hora marcada o som sobe devagar e o ecrã acende-se aos poucos (Amanhecer.java). A hora é marcada como um despertador do Android, que toca mesmo com o telemóvel a dormir. */
public final class Acorda extends BroadcastReceiver {
    static final int NUNCA = 0, TODOS = 1, SEMANA = 2, UMA = 3;
    private static final String HORA = "pt.fortyplanner.mare.ACORDA";
    private static SharedPreferences p(Context c) { return c.getSharedPreferences("mare", 0); }

    static int dias(Context c) { return p(c).getInt("acorda:dias", NUNCA); }
    static boolean ligado(Context c) { return dias(c) != NUNCA; }
    static int minutos(Context c) { return p(c).getInt("acorda:hora", 7 * 60 + 30); }
    static String horas(int m) { return String.format(Palavras.PT, "%02d:%02d", m / 60, m % 60); }
    static void liga(Context c, int minutos, int dias) { p(c).edit().putInt("acorda:hora", minutos).putInt("acorda:dias", dias).remove("acorda:mais").apply(); marca(c); }
    static void desliga(Context c) { p(c).edit().putInt("acorda:dias", NUNCA).remove("acorda:mais").apply(); marca(c); }
    /** Só mais um bocadinho: volta a tocar daqui a uns minutos, sem mexer na hora de todos os dias. */
    static void mais(Context c, int minutos) { p(c).edit().putLong("acorda:mais", System.currentTimeMillis() + minutos * 60_000L).apply(); marca(c); }
    static void levantou(Context c) { p(c).edit().remove("acorda:mais").apply(); marca(c); }

    /** A próxima vez que «minutos» acontece depois de «agora», nos dias pedidos. */
    static long depois(long agora, int minutos, int dias) {
        Calendar d = Calendar.getInstance(); d.setTimeInMillis(agora);
        d.set(Calendar.HOUR_OF_DAY, minutos / 60); d.set(Calendar.MINUTE, minutos % 60); d.set(Calendar.SECOND, 0); d.set(Calendar.MILLISECOND, 0);
        if (d.getTimeInMillis() <= agora) d.add(Calendar.DAY_OF_MONTH, 1);
        while (dias == SEMANA && (d.get(Calendar.DAY_OF_WEEK) == Calendar.SATURDAY || d.get(Calendar.DAY_OF_WEEK) == Calendar.SUNDAY)) d.add(Calendar.DAY_OF_MONTH, 1);
        return d.getTimeInMillis();
    }
    /** Quando toca a seguir; 0 se nunca. */
    static long proxima(Context c) {
        long agora = System.currentTimeMillis(), mais = p(c).getLong("acorda:mais", 0), certa = ligado(c) ? depois(agora, minutos(c), dias(c)) : 0;
        return mais > agora && (certa == 0 || mais < certa) ? mais : certa;
    }
    static void marca(Context c) {
        AlarmManager a = c.getSystemService(AlarmManager.class); long t = proxima(c);
        PendingIntent toca = PendingIntent.getBroadcast(c, 7, new Intent(c, Acorda.class).setAction(HORA), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        if (t == 0) { a.cancel(toca); return; }
        PendingIntent abre = PendingIntent.getActivity(c, 8, new Intent(c, Principal.class), PendingIntent.FLAG_IMMUTABLE);
        a.setAlarmClock(new AlarmManager.AlarmClockInfo(t, abre), toca);
    }

    @Override public void onReceive(Context c, Intent i) {
        // reiniciar o telemóvel, mudar a hora ou atualizar a app apaga ou desacerta a marcação
        if (!HORA.equals(i.getAction())) { marca(c); return; }
        boolean mais = p(c).contains("acorda:mais"); SharedPreferences.Editor e = p(c).edit().remove("acorda:mais");
        if (!mais && dias(c) == UMA) e.putInt("acorda:dias", NUNCA);
        e.apply(); marca(c); toca(c, false);
    }
    /** Primeiro o som, que é o que acorda; se o ecrã não puder abrir, fica o som e o aviso para o calar. */
    static void toca(Context c, boolean ensaio) {
        int q = Cena.escolhida(c); if (Cena.GRAVACOES[q] == 0 && Cena.SONS_DO_PACOTE[q] == null) q = 0;
        try { Som.acorda(c, q, ensaio); } catch (RuntimeException x) { /* ainda há o ecrã */ }
        try { c.startActivity(new Intent(c, Amanhecer.class).putExtra("cena", q).putExtra("ensaio", ensaio).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_USER_ACTION)); } catch (RuntimeException x) { /* fica o som */ }
    }
}
