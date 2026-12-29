package pt.fortyplanner.mare;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.os.PowerManager;

import java.util.Calendar;

/** De noite, a carregar e em Wi-Fi, o Maré atualiza-se sozinho. Nunca com o ecrã aceso nem a meio de um som. */
public final class Noite extends JobService {
    private static final int EU = 40; private static final long DE_QUANTO = 90 * 60_000L;
    static boolean ligada(Context c) { return c.getSharedPreferences("mare", 0).getBoolean("noite", true); }
    static void liga(Context c, boolean sim) { c.getSharedPreferences("mare", 0).edit().putBoolean("noite", sim).apply(); marca(c); }
    static void marca(Context c) {
        JobScheduler j = c.getSystemService(JobScheduler.class);
        if (!ligada(c)) { j.cancel(EU); return; }
        try { if (j.getPendingJob(EU) == null) j.schedule(new JobInfo.Builder(EU, new ComponentName(c, Noite.class)).setPeriodic(DE_QUANTO).setRequiresCharging(true).setRequiredNetworkType(JobInfo.NETWORK_TYPE_UNMETERED).build()); } catch (RuntimeException x) { /* fica só o botão */ }
    }
    /** Entre a uma e as sete da manhã, com o telemóvel pousado. */
    private boolean hora() { int h = Calendar.getInstance().get(Calendar.HOUR_OF_DAY); return h >= 1 && h < 7 && !getSystemService(PowerManager.class).isInteractive() && !Som.ligado(); }
    @Override public boolean onStartJob(JobParameters q) {
        // primeiro, se falta o filme do cenário escolhido (por ter mudado com a versão nova), vem agora, para de manhã já lá estar
        int cena = getSharedPreferences("mare", 0).getInt("cena", 0);
        if (hora() && cena >= 0 && cena < Cena.NOMES.length && !Cena.ha(this, cena) && !Pacote.ocupado() && !Versao.ocupado()) { Cena.PACOTES[cena].traz(this, n -> { }, bem -> jobFinished(q, false)); return true; }
        if (hora() && cena >= 0 && cena < Cena.NOMES.length && Cena.faltaAlta(this, cena) && !Pacote.ocupado() && !Versao.ocupado()) { Cena.ALTAS[cena].traz(this, n -> { }, bem -> jobFinished(q, false)); return true; }
        // na semana da passagem de ano, o fogo de artifício vem a tempo da meia-noite
        if (hora() && Ano.aChegar(this) && !Cena.ha(this, Fogo.CENA) && !Pacote.ocupado() && !Versao.ocupado()) { Cena.PACOTES[Fogo.CENA].traz(this, n -> { }, bem -> jobFinished(q, false)); return true; }
        if (!hora() || !getPackageManager().canRequestPackageInstalls() || Versao.ocupado() || Pacote.ocupado()) return false;
        Versao.deNoite(this, this::hora, () -> jobFinished(q, false)); return true;
    }
    @Override public boolean onStopJob(JobParameters q) { return false; }
}
