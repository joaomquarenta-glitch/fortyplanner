package pt.fortyplanner.timbre;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Volta a ligar sozinho depois de o telemóvel reiniciar ou de uma atualização. */
public final class Arranque extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent i) { String a = i.getAction(); if ((Intent.ACTION_BOOT_COMPLETED.equals(a) || Intent.ACTION_MY_PACKAGE_REPLACED.equals(a)) && new Gosto(c).p.getBoolean("comecou", false)) Motor.acorda(c); }
}
