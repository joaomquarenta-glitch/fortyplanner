package pt.fortyplanner.plateia;

import androidx.annotation.OptIn;
import androidx.media3.common.C;
import androidx.media3.common.audio.BaseAudioProcessor;
import androidx.media3.common.util.UnstableApi;

import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.ShortBuffer;

/** Põe a mesa de som no caminho do leitor. Ao mudar de afinação, a nova entra devagar por cima da antiga, para não estalar. */
@OptIn(markerClass = UnstableApi.class)
final class Processador extends BaseAudioProcessor {
    private static final int TROCA = 2400;
    private volatile Mesa.Afina quer = new Mesa.Afina(); private Mesa.Afina tem;
    private Mesa mesa, velha; private int falta; private short[] in = new short[0], out = new short[0], ant = new short[0];

    void poe(Mesa.Afina a) { quer = a; }
    @Override protected AudioFormat onConfigure(AudioFormat f) throws UnhandledAudioFormatException {
        if (f.encoding != C.ENCODING_PCM_16BIT || f.channelCount < 1 || f.channelCount > 8) throw new UnhandledAudioFormatException(f);
        return new AudioFormat(f.sampleRate, 2, C.ENCODING_PCM_16BIT);
    }
    private Mesa faz() { tem = quer; return new Mesa(tem, inputAudioFormat.channelCount, inputAudioFormat.sampleRate); }
    @Override protected void onFlush() { mesa = inputAudioFormat.sampleRate > 0 ? faz() : null; velha = null; falta = 0; }
    @Override protected void onReset() { mesa = velha = null; }
    @Override public void queueInput(ByteBuffer b) {
        int c = inputAudioFormat.channelCount, n = b.remaining() / (2 * c); if (n == 0) return;
        if (mesa == null) mesa = faz(); else if (quer != tem && velha == null) { velha = mesa; mesa = faz(); falta = TROCA; }
        if (in.length < n * c) in = new short[n * c]; if (out.length < n * 2) { out = new short[n * 2]; ant = new short[n * 2]; }
        ShortBuffer s = b.order(ByteOrder.LITTLE_ENDIAN).asShortBuffer(); s.get(in, 0, n * c); b.position(b.position() + n * c * 2);
        mesa.passa(in, 0, out, 0, n);
        if (velha != null) {
            velha.passa(in, 0, ant, 0, n);
            for (int i = 0; i < n; i++) { float k = falta > 0 ? (float) falta-- / TROCA : 0; out[2 * i] = (short) (out[2 * i] * (1 - k) + ant[2 * i] * k); out[2 * i + 1] = (short) (out[2 * i + 1] * (1 - k) + ant[2 * i + 1] * k); }
            if (falta <= 0) velha = null;
        }
        ByteBuffer o = replaceOutputBuffer(n * 4); o.order(ByteOrder.LITTLE_ENDIAN).asShortBuffer().put(out, 0, n * 2); o.position(0); o.limit(n * 4);
    }
}
