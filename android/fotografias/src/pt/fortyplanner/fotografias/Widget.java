package pt.fortyplanner.fotografias;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import android.os.PowerManager;
import android.widget.RemoteViews;
import java.time.LocalDateTime;
import java.time.ZoneId;
import org.json.JSONObject;

/**
 * O widget do ecrã do telemóvel. Redesenha-se quando o dia muda ou um evento começa ou acaba, e pergunta à conta se há novidades
 * de dois em dois minutos, só com o ecrã ligado. Os alarmes nunca acordam o telemóvel: esperam que a pessoa lhe pegue.
 */
public final class Widget extends AppWidgetProvider {
    private static final String NOVO = "pt.fortyplanner.widget.NOVO", VEZ = "pt.fortyplanner.widget.VEZ", MUDA = "pt.fortyplanner.widget.MUDA";
    private static final long CADA = 120_000;

    @Override public void onReceive(Context c, Intent i) {
        if (AppWidgetManager.ACTION_APPWIDGET_DELETED.equals(i.getAction()) || AppWidgetManager.ACTION_APPWIDGET_DISABLED.equals(i.getAction())) {
            if (quantos(c) == 0) { AlarmManager a = c.getSystemService(AlarmManager.class); a.cancel(aviso(c, VEZ)); a.cancel(aviso(c, MUDA)); }
            return;
        }
        if (quantos(c) == 0) return;
        boolean procura = !MUDA.equals(i.getAction()) && !AppWidgetManager.ACTION_APPWIDGET_OPTIONS_CHANGED.equals(i.getAction());
        if (VEZ.equals(i.getAction()) && !c.getSystemService(PowerManager.class).isInteractive()) procura = false;
        final boolean busca = procura;
        final PendingResult fim = goAsync();
        new Thread(() -> {
            try {
                desenha(c); // primeiro o que já se sabe, para o dia estar certo mesmo sem rede
                if (busca && Busca.agora(c)) desenha(c);
            } finally { marca(c, VEZ, System.currentTimeMillis() + CADA); fim.finish(); }
        }).start();
    }

    static synchronized void desenha(Context c) {
        Desenho.prepara(c);
        JSONObject r = Busca.guardado(c);
        RemoteViews v;
        if (r == null) v = Desenho.semDados(c, Busca.ligado(c));
        else {
            LocalDateTime[] muda = new LocalDateTime[1];
            v = Desenho.faz(c, r, LocalDateTime.now(), muda);
            marca(c, MUDA, muda[0].atZone(ZoneId.systemDefault()).toInstant().toEpochMilli() + 1000);
        }
        AppWidgetManager.getInstance(c).updateAppWidget(eu(c), v);
    }

    /** Abre a janela do Android que põe o widget no ecrã. Falso se o ecrã principal não souber fazê-lo. */
    static boolean poe(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        if (!m.isRequestPinAppWidgetSupported()) return false;
        Bundle b = new Bundle();
        JSONObject r = Busca.guardado(c);
        Desenho.prepara(c);
        if (r != null) b.putParcelable(AppWidgetManager.EXTRA_APPWIDGET_PREVIEW, Desenho.faz(c, r, LocalDateTime.now(), new LocalDateTime[1]));
        return m.requestPinAppWidget(eu(c), b, null);
    }

    static int quantos(Context c) { return AppWidgetManager.getInstance(c).getAppWidgetIds(eu(c)).length; }
    static PendingIntent toque(Context c) { return aviso(c, NOVO); }
    private static ComponentName eu(Context c) { return new ComponentName(c, Widget.class); }
    private static PendingIntent aviso(Context c, String a) { return PendingIntent.getBroadcast(c, 0, new Intent(c, Widget.class).setAction(a).addFlags(Intent.FLAG_RECEIVER_FOREGROUND), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT); }
    private static void marca(Context c, String a, long quando) { c.getSystemService(AlarmManager.class).set(AlarmManager.RTC, quando, aviso(c, a)); }
}
