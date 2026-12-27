package pt.fortyplanner.mare;

import android.annotation.TargetApi;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.health.connect.AggregateRecordsRequest;
import android.health.connect.AggregateRecordsResponse;
import android.health.connect.HealthConnectException;
import android.health.connect.HealthConnectManager;
import android.health.connect.LocalTimeRangeFilter;
import android.health.connect.datatypes.StepsRecord;
import android.os.Build;
import android.os.OutcomeReceiver;

import java.time.LocalDate;
import java.util.function.LongConsumer;

/** Os passos de hoje, lidos no Health Connect: a mesma conta que o FortyPlanner mostra. Ficam no telemóvel. */
final class Passos {
    static final String LER = "android.permission.health.READ_STEPS";

    static boolean ha(Context c) { return Build.VERSION.SDK_INT >= 34 && c.getSystemService(HealthConnectManager.class) != null; }
    static boolean pode(Context c) { return c.checkSelfPermission(LER) == PackageManager.PERMISSION_GRANTED; }

    /** Os de hoje na última leitura, ou -1. */
    static long ultimos(SharedPreferences p) { return LocalDate.now().toString().equals(p.getString("passos:dia", "")) ? p.getLong("passos:n", -1) : -1; }

    /** Lê e guarda; «pronto» recebe -1 se o Health Connect não respondeu. Pode chegar noutra linha. */
    @TargetApi(34)
    static void le(Context c, SharedPreferences p, LongConsumer pronto) {
        LocalDate hoje = LocalDate.now();
        try {
            LocalTimeRangeFilter quando = new LocalTimeRangeFilter.Builder().setStartTime(hoje.atStartOfDay()).setEndTime(hoje.plusDays(1).atStartOfDay()).build();
            c.getSystemService(HealthConnectManager.class).aggregate(new AggregateRecordsRequest.Builder<Long>(quando).addAggregationType(StepsRecord.STEPS_COUNT_TOTAL).build(), Runnable::run,
                new OutcomeReceiver<AggregateRecordsResponse<Long>, HealthConnectException>() {
                    @Override public void onResult(AggregateRecordsResponse<Long> r) {
                        Long n = r.get(StepsRecord.STEPS_COUNT_TOTAL); long v = n == null ? 0 : n;
                        p.edit().putString("passos:dia", hoje.toString()).putLong("passos:n", v).apply(); pronto.accept(v);
                    }
                    @Override public void onError(HealthConnectException x) { pronto.accept(-1); }
                });
        } catch (RuntimeException x) { pronto.accept(-1); }
    }

    private Passos() { }
}
