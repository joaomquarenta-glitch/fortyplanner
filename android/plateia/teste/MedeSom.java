package pt.fortyplanner.plateia;

import java.io.DataInputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.file.Files;
import java.nio.file.Paths;

public final class MedeSom {
    public static void main(String[] x) throws Exception {
        byte[] b = Files.readAllBytes(Paths.get(x[0])); int c = Integer.parseInt(x[1]), fs = Integer.parseInt(x[2]); short[] in = new short[b.length / 2]; ByteBuffer.wrap(b).order(ByteOrder.LITTLE_ENDIAN).asShortBuffer().get(in);
        Mesa m = new Mesa(Perfis.de(Integer.parseInt(x[3]), x[4].equals("1"), Float.parseFloat(x[5]), Float.parseFloat(x[6]), Float.parseFloat(x[7])), c, fs); int n = in.length / c; short[] out = new short[n * 2];
        long t = System.nanoTime(); m.passa(in, 0, out, 0, n); double s = (System.nanoTime() - t) / 1e9;
        ByteBuffer o = ByteBuffer.allocate(out.length * 2).order(ByteOrder.LITTLE_ENDIAN); o.asShortBuffer().put(out); Files.write(Paths.get(x[8]), o.array());
        System.out.printf(java.util.Locale.ROOT, "%.1f%% de um núcleo%n", 100 * s / ((double) n / fs));
    }
}
