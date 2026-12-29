package pt.fortyplanner.timbre;

import android.media.audiofx.DynamicsProcessing;

/** O processador de som do Android, posto numa sessão: a de uma aplicação ou, com o número 0, a do telemóvel inteiro. */
final class Efeito {
    final int sessao; final DynamicsProcessing d; private final float[] tem = new float[Afina.N]; private float entrada = Float.NaN; private final float[][] faixas = new float[3][];
    Efeito(int s, Afina a) {
        sessao = s;
        // 40 ms por bloco: com os 10 ms de origem, as bandas graves ficavam sem efeito nenhum.
        DynamicsProcessing.Config.Builder b = new DynamicsProcessing.Config.Builder(DynamicsProcessing.VARIANT_FAVOR_FREQUENCY_RESOLUTION, 2, true, Afina.N, true, 3, false, 0, true).setPreferredFrameDuration(40);
        DynamicsProcessing.Eq e = new DynamicsProcessing.Eq(true, true, Afina.N); for (int i = 0; i < Afina.N; i++) { e.setBand(i, new DynamicsProcessing.EqBand(true, a.ate[i], a.db[i])); tem[i] = a.db[i]; }
        DynamicsProcessing.Mbc m = new DynamicsProcessing.Mbc(true, true, 3); for (int i = 0; i < 3; i++) { m.setBand(i, faixa(a.faixas[i])); faixas[i] = a.faixas[i]; } entrada = a.entrada;
        b.setPreEqAllChannelsTo(e).setMbcAllChannelsTo(m).setLimiterAllChannelsTo(new DynamicsProcessing.Limiter(true, true, 0, 1, 70, 20, -1.5f, 0)).setInputGainAllChannelsTo(a.entrada);
        d = new DynamicsProcessing(1000, s, b.build());
    }
    private static DynamicsProcessing.MbcBand faixa(float[] f) { return new DynamicsProcessing.MbcBand(true, f[0], 12, 170, f[2], f[1], 6, -80, 1, 0, f[3]); }
    /** Só manda o que mudou: cada banda é uma chamada ao sistema. */
    void afina(Afina a) {
        for (int i = 0; i < Afina.N; i++) if (Math.abs(a.db[i] - tem[i]) > .04f) { d.setPreEqBandAllChannelsTo(i, new DynamicsProcessing.EqBand(true, a.ate[i], a.db[i])); tem[i] = a.db[i]; }
        for (int i = 0; i < 3; i++) if (!java.util.Arrays.equals(faixas[i], a.faixas[i])) { d.setMbcBandAllChannelsTo(i, faixa(a.faixas[i])); faixas[i] = a.faixas[i]; }
        if (a.entrada != entrada) { d.setInputGainAllChannelsTo(a.entrada); entrada = a.entrada; }
    }
    boolean atua() { try { return d.hasControl() && d.getEnabled(); } catch (RuntimeException x) { return false; } }
    void fecha() { try { d.setEnabled(false); } catch (RuntimeException x) { /* o sistema já o tinha levado */ } d.release(); }
}
