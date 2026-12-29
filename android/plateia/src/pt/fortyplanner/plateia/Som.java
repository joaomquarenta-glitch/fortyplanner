package pt.fortyplanner.plateia;

import android.content.Context;
import android.media.AudioAttributes;
import android.media.AudioDeviceInfo;
import android.media.AudioManager;

import java.util.List;
import java.util.Locale;

/** Por onde está a sair o som, e que afinação lhe cabe. */
final class Som {
    final int saida; final String nome; final boolean semFios;
    private Som(int s, String n, boolean f) { saida = s; nome = n; semFios = f; }
    static Som agora(Context c, Gosto g) {
        List<AudioDeviceInfo> l = c.getSystemService(AudioManager.class).getAudioDevicesForAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_MOVIE).build());
        for (AudioDeviceInfo d : l) {
            String n = d.getProductName() == null ? "" : d.getProductName().toString().trim();
            switch (d.getType()) {
                case AudioDeviceInfo.TYPE_BUILTIN_SPEAKER: case AudioDeviceInfo.TYPE_BUILTIN_SPEAKER_SAFE: return new Som(Perfis.ALTIFALANTES, "Altifalantes do telemóvel", false);
                case AudioDeviceInfo.TYPE_BLUETOOTH_A2DP: case AudioDeviceInfo.TYPE_BLE_HEADSET: case AudioDeviceInfo.TYPE_HEARING_AID: return new Som(xm5(n) || g.p.getBoolean("xm5:" + n, false) ? Perfis.XM5 : Perfis.AUSCULTADORES, n.isEmpty() ? "Auscultadores sem fios" : n, true);
                case AudioDeviceInfo.TYPE_WIRED_HEADPHONES: case AudioDeviceInfo.TYPE_WIRED_HEADSET: case AudioDeviceInfo.TYPE_USB_HEADSET: return new Som(Perfis.AUSCULTADORES, "Auscultadores com fio", false);
                default: return new Som(Perfis.OUTRA, n.isEmpty() ? "Outra saída" : n, d.getType() == AudioDeviceInfo.TYPE_BLE_SPEAKER);
            }
        }
        return new Som(Perfis.ALTIFALANTES, "Altifalantes do telemóvel", false);
    }
    static boolean xm5(String n) { return n.toUpperCase(Locale.ROOT).replaceAll("[^A-Z0-9]", "").contains("WH1000XM5"); }
    Mesa.Afina afina(Gosto g) { return Perfis.de(saida, g.liga("som"), g.quanto("vozes"), g.liga("noite") ? 1 : 0, g.quanto("sala")); }
    String atraso() { return "atraso:" + (semFios ? nome : "" + saida); }
    String afinacao() { return saida == Perfis.XM5 ? "com afinação feita para eles" : saida == Perfis.ALTIFALANTES ? "com afinação própria" : saida == Perfis.AUSCULTADORES ? "com afinação geral para auscultadores" : "só com vozes e volume, sem correção"; }
}
