package pt.fortyplanner.mare;

import android.media.AudioDeviceInfo;
import android.media.AudioRouting;
import android.media.MediaPlayer;
import android.media.audiofx.DynamicsProcessing;
import android.os.Handler;
import android.os.Looper;

/** Afina o som para as colunas do telemóvel, pequenas e com pouco corpo. Com auscultadores ou uma coluna de fora fica desligado e ouve-se a gravação tal como é. */
final class Coluna {
    /** Até que frequência vai cada faixa e quantos dB leva. O que está abaixo de 85 Hz a coluna não dá: só lhe gastava a força. */
    private static final float[][] TOM = {{85, -18}, {140, 1}, {320, 4.5f}, {900, 1.5f}, {2600, 0}, {6500, -2}, {20000, .5f}};
    /** Compressor por faixas: até que frequência, limiar, razão e quanto sobe no fim. Traz para cima a água fina e segura os picos. */
    private static final float[][] CORPO = {{300, -26, 2.6f, 5}, {2800, -26, 2.2f, 4.5f}, {20000, -30, 2, 4}};
    private DynamicsProcessing efeito;
    private final MediaPlayer de;
    private final Handler mao = new Handler(Looper.getMainLooper());
    private final AudioRouting.OnRoutingChangedListener ouve = r -> ve();

    Coluna(int sala, MediaPlayer m) {
        de = m;
        try {
            DynamicsProcessing.Config.Builder b = new DynamicsProcessing.Config.Builder(DynamicsProcessing.VARIANT_FAVOR_FREQUENCY_RESOLUTION, 2, true, TOM.length, true, CORPO.length, false, 0, true);
            DynamicsProcessing.Eq q = new DynamicsProcessing.Eq(true, true, TOM.length);
            for (int i = 0; i < TOM.length; i++) q.setBand(i, new DynamicsProcessing.EqBand(true, TOM[i][0], TOM[i][1]));
            DynamicsProcessing.Mbc k = new DynamicsProcessing.Mbc(true, true, CORPO.length);
            for (int i = 0; i < CORPO.length; i++) { float[] c = CORPO[i]; k.setBand(i, new DynamicsProcessing.MbcBand(true, c[0], 12, 180, c[2], c[1], 8, -90, 1, 0, c[3])); }
            b.setPreEqAllChannelsTo(q).setMbcAllChannelsTo(k).setLimiterAllChannelsTo(new DynamicsProcessing.Limiter(true, true, 0, 1, 80, 10, -1.5f, 0));
            efeito = new DynamicsProcessing(0, sala, b.build());
            m.addOnRoutingChangedListener(ouve, mao); mao.postDelayed(this::ve, 900);
        } catch (RuntimeException e) { solta(); } // sem este efeito ouve-se a gravação como é
    }
    private void ve() {
        try { AudioDeviceInfo d = de.getRoutedDevice(); if (efeito != null) efeito.setEnabled(d != null && d.getType() == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER); }
        catch (RuntimeException e) { /* fica como está */ }
    }
    void solta() {
        try { de.removeOnRoutingChangedListener(ouve); } catch (RuntimeException e) { /* já não ouvia */ }
        if (efeito != null) { efeito.release(); efeito = null; }
    }
}
