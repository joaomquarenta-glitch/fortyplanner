package pt.fortyplanner.timbre;

import android.content.Context;
import android.media.AudioAttributes;
import android.media.AudioDeviceInfo;
import android.media.AudioManager;

import java.util.Locale;

/** Por onde está a sair o som. */
final class Saida {
    static final AudioAttributes MUSICA = new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build();
    final int qual; final String nome, crua; final boolean semFios;
    private Saida(int q, String n, String c, boolean f) { qual = q; nome = n; crua = c; semFios = f; }
    static Saida agora(Context c, Gosto g) {
        for (AudioDeviceInfo d : c.getSystemService(AudioManager.class).getAudioDevicesForAttributes(MUSICA)) {
            String n = d.getProductName() == null ? "" : d.getProductName().toString().trim();
            switch (d.getType()) {
                case AudioDeviceInfo.TYPE_BUILTIN_SPEAKER: case AudioDeviceInfo.TYPE_BUILTIN_SPEAKER_SAFE: return new Saida(Afina.ALTIFALANTES, "Altifalantes", "", false);
                case AudioDeviceInfo.TYPE_BLUETOOTH_A2DP: case AudioDeviceInfo.TYPE_BLE_HEADSET: case AudioDeviceInfo.TYPE_HEARING_AID: case AudioDeviceInfo.TYPE_BLE_SPEAKER: {
                    boolean x = n.toUpperCase(Locale.ROOT).replaceAll("[^A-Z0-9]", "").contains("WH1000XM5"); return new Saida(x || g.p.getBoolean("xm5:" + n, false) ? Afina.XM5 : Afina.OUTROS, x ? "Sony WH-1000XM5" : n.isEmpty() ? "Auscultadores sem fios" : n, n, true);
                }
                case AudioDeviceInfo.TYPE_WIRED_HEADPHONES: case AudioDeviceInfo.TYPE_WIRED_HEADSET: case AudioDeviceInfo.TYPE_USB_HEADSET: case AudioDeviceInfo.TYPE_USB_DEVICE: return new Saida(g.p.getBoolean("xm5:fio", false) ? Afina.XM5 : Afina.OUTROS, "Auscultadores com fio", "fio", false);
                default: return new Saida(Afina.OUTROS, n.isEmpty() ? "Outra saída de som" : n, "", false);
            }
        }
        return new Saida(Afina.ALTIFALANTES, "Altifalantes", "", false);
    }
}
