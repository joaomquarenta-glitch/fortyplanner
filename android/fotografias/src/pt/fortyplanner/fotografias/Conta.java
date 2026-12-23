package pt.fortyplanner.fotografias;

import android.app.job.JobParameters;
import android.app.job.JobService;

/** A contagem de meia em meia hora, com o FortyPlanner fechado. */
public final class Conta extends JobService {
    @Override public boolean onStartJob(JobParameters p) {
        new Thread(() -> { Passos.manda(getApplicationContext()); jobFinished(p, false); }).start();
        return true;
    }
    @Override public boolean onStopJob(JobParameters p) { return false; } // volta na meia hora seguinte
}
