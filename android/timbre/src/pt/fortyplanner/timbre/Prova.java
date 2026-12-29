package pt.fortyplanner.timbre;

import android.media.AudioFormat;
import android.media.AudioTrack;
import android.media.audiofx.DynamicsProcessing;
import android.media.audiofx.Visualizer;
import android.os.SystemClock;
import android.util.Log;

import java.util.Random;

/** Descobre, a medir e não a adivinhar, até onde este telemóvel deixa mexer no som: toca um sopro baixinho, manda baixá-lo e vê se baixou. */
final class Prova {
    static String relato = "";
    static int corre() {
        AudioTrack t = null; StringBuilder r = new StringBuilder();
        try {
            int fs = 48000; short[] x = new short[fs]; Random a = new Random(5); double b = 0; for (int i = 0; i < x.length; i++) { b = b * .94 + a.nextGaussian() * .06; x[i] = (short) (Math.max(-1, Math.min(1, b * .55)) * 32767); }
            t = new AudioTrack.Builder().setAudioAttributes(Saida.MUSICA).setAudioFormat(new AudioFormat.Builder().setSampleRate(fs).setEncoding(AudioFormat.ENCODING_PCM_16BIT).setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build()).setTransferMode(AudioTrack.MODE_STATIC).setBufferSizeInBytes(x.length * 2).build();
            t.write(x, 0, x.length); t.setLoopPoints(0, x.length, -1); t.play();
            int q = t.getAudioSessionId(); float antes = mede(-1, false), tudo = Math.min(mede(0, false), mede(0, true)), so = Math.min(mede(q, false), mede(q, true)), depois = mede(-1, false); r.append(String.format(java.util.Locale.ROOT, "antes %.1f, tudo %.1f, sessão %.1f, depois %.1f", antes, tudo, so, depois));
            if (antes < -80 || depois < -80) return Gosto.NADA; float ref = Math.min(antes, depois); return ref - tudo > 7 ? Gosto.TUDO : ref - so > 7 ? Gosto.ALGUMAS : Gosto.NADA;
        } catch (RuntimeException e) { r.append(' ').append(e); return Gosto.NADA; }
        finally { if (t != null) t.release(); relato = r.toString(); Log.i("Timbre", "prova: " + relato); }
    }
    private static Visualizer novo() { Visualizer v = new Visualizer(0); v.setMeasurementMode(Visualizer.MEASUREMENT_MODE_PEAK_RMS); v.setScalingMode(Visualizer.SCALING_MODE_AS_PLAYED); v.setEnabled(true); return v; }
    /** Mede o sopro com o efeito numa sessão, ou sem ele (-1). O medidor pode ficar antes ou depois do efeito, conforme qual foi criado primeiro: por isso prova-se das duas maneiras. */
    private static float mede(int sessao, boolean efeitoPrimeiro) {
        DynamicsProcessing d = null; Visualizer v = null;
        try { if (sessao >= 0 && efeitoPrimeiro) d = efeito(sessao); v = novo(); if (sessao >= 0 && !efeitoPrimeiro) d = efeito(sessao); return le(v); }
        catch (RuntimeException e) { Log.w("Timbre", "prova na sessão " + sessao, e); return 0; }
        finally { if (v != null) { try { v.setEnabled(false); } catch (RuntimeException e) { /* já parado */ } v.release(); } if (d != null) { try { d.setEnabled(false); } catch (RuntimeException e) { /* já não existe */ } d.release(); } }
    }
    private static DynamicsProcessing efeito(int s) { DynamicsProcessing d = new DynamicsProcessing(1000, s, new DynamicsProcessing.Config.Builder(DynamicsProcessing.VARIANT_FAVOR_FREQUENCY_RESOLUTION, 2, false, 0, false, 0, false, 0, false).setPreferredFrameDuration(40).setInputGainAllChannelsTo(-15).build()); d.setEnabled(true); return d; }
    private static float le(Visualizer v) { SystemClock.sleep(600); Visualizer.MeasurementPeakRms m = new Visualizer.MeasurementPeakRms(); double s = 0; int n = 0; for (int i = 0; i < 6; i++) { if (v.getMeasurementPeakRms(m) == Visualizer.SUCCESS) { s += m.mRms / 100.; n++; } SystemClock.sleep(90); } return n == 0 ? -96 : (float) (s / n); }
}
