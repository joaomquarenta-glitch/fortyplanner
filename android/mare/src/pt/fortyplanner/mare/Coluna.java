package pt.fortyplanner.mare;

import android.media.AudioDeviceInfo;
import android.media.AudioFormat;
import android.media.AudioRouting;
import android.media.MediaPlayer;
import android.media.audiofx.DynamicsProcessing;
import android.media.audiofx.Virtualizer;
import android.os.Handler;
import android.os.Looper;

/** Afina o som para onde ele sai: nas colunas do telemóvel, pequenas e com pouco corpo, dá-lhes corpo; nos auscultadores abre o som à volta da cabeça e devolve-lhe o grave. Numa coluna ligada por cabo ouve-se a gravação tal como é; por Bluetooth o telemóvel não diz se é coluna ou auscultador, e conta como auscultador. */
final class Coluna {
    private static final int NADA = 0, COLUNAS = 1, OUVIDOS = 2;
    /** Até que frequência vai cada faixa e quantos dB leva. O que está abaixo de 85 Hz a coluna não dá: só lhe gastava a força. */
    private static final float[][] TOM = {{85, -18}, {140, 1}, {320, 4.5f}, {900, 1.5f}, {2600, 0}, {6500, -2}, {20000, .5f}};
    /** Compressor por faixas: até que frequência, limiar, razão e quanto sobe no fim. Traz para cima a água fina e segura os picos. */
    private static final float[][] CORPO = {{300, -26, 2.6f, 5}, {2800, -26, 2.2f, 4.5f}, {20000, -30, 2, 4}};
    /** Auscultadores: o fundo do mar e o trovão com peso, menos do que cansa por volta dos 3 kHz, e ar em cima. Quase sem compressor, para o longe continuar longe. */
    private static final float[][] TOM_OUVIDOS = {{45, 2.5f}, {110, 3}, {300, .5f}, {1800, 0}, {4500, -1.5f}, {9000, 0}, {20000, 1.5f}};
    private static final float[][] CORPO_OUVIDOS = {{300, -20, 1.3f, 1}, {2800, -20, 1.2f, .5f}, {20000, -24, 1.2f, .5f}};
    private static final short ABERTURA = 650; // de 0 a 1000: quanto o som se afasta do meio da cabeça
    private DynamicsProcessing efeito; private Virtualizer roda;
    private int modo = NADA; private boolean fim;
    private final int sala; private final MediaPlayer de;
    private final Handler mao = new Handler(Looper.getMainLooper());
    private final AudioRouting.OnRoutingChangedListener ouve = r -> ve();

    Coluna(int sala, MediaPlayer m) {
        this.sala = sala; de = m;
        try { m.addOnRoutingChangedListener(ouve, mao); } catch (RuntimeException e) { /* fica só a primeira verificação */ }
        ve(); mao.postDelayed(this::ve, 900); // logo ao começar nem sempre se sabe por onde sai
    }
    private static int onde(AudioDeviceInfo d) {
        if (d == null) return NADA;
        switch (d.getType()) {
            case AudioDeviceInfo.TYPE_BUILTIN_SPEAKER: return COLUNAS;
            case AudioDeviceInfo.TYPE_WIRED_HEADPHONES: case AudioDeviceInfo.TYPE_WIRED_HEADSET: case AudioDeviceInfo.TYPE_USB_HEADSET: case AudioDeviceInfo.TYPE_BLE_HEADSET: case AudioDeviceInfo.TYPE_BLUETOOTH_A2DP: return OUVIDOS;
            default: return NADA;
        }
    }
    private void ve() {
        if (fim) return; int novo;
        try { novo = onde(de.getRoutedDevice()); } catch (RuntimeException e) { return; }
        if (novo == modo) return;
        larga(); modo = novo; if (modo == NADA) return;
        // sem estes efeitos ouve-se a gravação como é
        try { efeito = modo == COLUNAS ? afina(TOM, CORPO) : afina(TOM_OUVIDOS, CORPO_OUVIDOS); efeito.setEnabled(true); } catch (RuntimeException e) { if (efeito != null) { efeito.release(); efeito = null; } }
        if (modo == OUVIDOS) try {
            roda = new Virtualizer(0, sala);
            if (roda.canVirtualize(AudioFormat.CHANNEL_OUT_STEREO, Virtualizer.VIRTUALIZATION_MODE_BINAURAL)) roda.forceVirtualizationMode(Virtualizer.VIRTUALIZATION_MODE_BINAURAL);
            if (roda.getStrengthSupported()) roda.setStrength(ABERTURA);
            roda.setEnabled(true);
        } catch (RuntimeException e) { if (roda != null) { roda.release(); roda = null; } }
    }
    private DynamicsProcessing afina(float[][] tom, float[][] corpo) {
        DynamicsProcessing.Config.Builder b = new DynamicsProcessing.Config.Builder(DynamicsProcessing.VARIANT_FAVOR_FREQUENCY_RESOLUTION, 2, true, tom.length, true, corpo.length, false, 0, true);
        DynamicsProcessing.Eq q = new DynamicsProcessing.Eq(true, true, tom.length);
        for (int i = 0; i < tom.length; i++) q.setBand(i, new DynamicsProcessing.EqBand(true, tom[i][0], tom[i][1]));
        DynamicsProcessing.Mbc k = new DynamicsProcessing.Mbc(true, true, corpo.length);
        for (int i = 0; i < corpo.length; i++) { float[] c = corpo[i]; k.setBand(i, new DynamicsProcessing.MbcBand(true, c[0], 12, 180, c[2], c[1], 8, -90, 1, 0, c[3])); }
        b.setPreEqAllChannelsTo(q).setMbcAllChannelsTo(k).setLimiterAllChannelsTo(new DynamicsProcessing.Limiter(true, true, 0, 1, 80, 10, -1.5f, 0));
        return new DynamicsProcessing(0, sala, b.build());
    }
    private void larga() { if (efeito != null) { efeito.release(); efeito = null; } if (roda != null) { roda.release(); roda = null; } }
    void solta() {
        fim = true; try { de.removeOnRoutingChangedListener(ouve); } catch (RuntimeException e) { /* já não ouvia */ }
        larga();
    }
}
