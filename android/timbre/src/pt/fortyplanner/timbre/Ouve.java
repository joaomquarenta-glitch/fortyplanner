package pt.fortyplanner.timbre;

import android.content.Context;
import android.content.pm.PackageManager;
import android.media.audiofx.Visualizer;
import android.os.Handler;
import android.os.HandlerThread;

/** Mede o som que está a tocar, para a placa e as cordas se mexerem com ele. Nada é gravado: cada medida vive uns milésimos de segundo. */
final class Ouve {
    static final float[] zona = new float[4]; static volatile float forca, batida; // graves, corpo, voz, agudos: 0 a 1
    private static final float[] ATE = {150, 700, 3200, 16000}, topo = {.1f, .1f, .1f, .1f}; private static HandlerThread fio; private static Handler h; private static Visualizer v; private static byte[] fft; private static int sessao = -1; private static float antes; private static long falhou;

    static void comeca(Context c) {
        if (fio != null || c.checkSelfPermission(android.Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) return;
        fio = new HandlerThread("ouve"); fio.start(); h = new Handler(fio.getLooper()); h.post(Ouve::mede);
    }
    static void para() { if (fio == null) return; HandlerThread f = fio; h.removeCallbacksAndMessages(null); h.post(() -> { larga(); f.quitSafely(); }); fio = null; for (int i = 0; i < 4; i++) zona[i] = 0; forca = batida = 0; }
    private static void larga() { if (v != null) { try { v.setEnabled(false); } catch (RuntimeException x) { /* já parado */ } v.release(); v = null; } sessao = -1; }
    private static void mede() {
        long t = android.os.SystemClock.elapsedRealtime(); Motor.Estado e = Motor.estado; int quero = e == null || !e.atua ? 0 : e.sessao; boolean ouviu = false;
        if ((v == null || quero != sessao) && t - falhou > 2000) try { larga(); v = new Visualizer(quero); v.setCaptureSize(Math.min(1024, Visualizer.getCaptureSizeRange()[1])); v.setScalingMode(Visualizer.SCALING_MODE_NORMALIZED); v.setEnabled(true); fft = new byte[v.getCaptureSize()]; sessao = quero; } catch (RuntimeException x) { larga(); falhou = t; }
        if (v != null) try { if (v.getFft(fft) == Visualizer.SUCCESS) { conta(v.getSamplingRate() / 1000f); ouviu = true; } } catch (RuntimeException x) { larga(); falhou = t; }
        if (!ouviu) { for (int i = 0; i < 4; i++) zona[i] *= .9f; forca *= .9f; batida *= .9f; }
        h.postDelayed(Ouve::mede, 12);
    }
    private static void conta(float fs) {
        int n = fft.length / 2, k = 1; float soma = 0, passo = fs / fft.length; float[] pesa = {1, .8f, .75f, .55f};
        for (int z = 0; z < 4; z++) {
            float s = 0; int q = 0; for (; k < n && k * passo < ATE[z]; k++, q++) { float a = fft[2 * k], b = fft[2 * k + 1]; s += a * a + b * b; }
            float x = q == 0 ? 0 : (float) Math.sqrt(s / q) / 60f; topo[z] = Math.max(topo[z] * .9985f, Math.max(x, .06f)); x = Math.min(1, x / topo[z]); // cada zona mede-se pelo seu próprio máximo recente
            zona[z] += (x - zona[z]) * (x > zona[z] ? .55f : .14f); soma += zona[z] * pesa[z];
        }
        float f = soma / 3.1f; forca += (f - forca) * .3f; float sobe = Math.max(0, zona[0] - antes); antes += (zona[0] - antes) * .12f; batida = Math.max(batida * .88f, Math.min(1, sobe * 1.8f));
    }
}
