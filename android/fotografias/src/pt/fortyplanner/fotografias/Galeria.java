package pt.fortyplanner.fotografias;

import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.Context;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.ImageDecoder;
import android.media.ExifInterface;
import android.net.Uri;
import android.os.StatFs;
import android.provider.MediaStore;
import android.provider.MediaStore.Images.Media;
import android.util.JsonWriter;
import android.util.Size;
import com.google.android.gms.tasks.Tasks;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.label.ImageLabel;
import com.google.mlkit.vision.label.ImageLabeler;
import com.google.mlkit.vision.label.ImageLabeling;
import com.google.mlkit.vision.label.defaults.ImageLabelerOptions;
import java.io.ByteArrayOutputStream;
import java.io.Closeable;
import java.io.IOException;
import java.io.InputStream;
import java.io.StringWriter;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

/**
 * Lê as fotografias guardadas no telemóvel. Só entrega o que lê (data, coordenadas, o que se vê na imagem e cópias mais pequenas):
 * quem dá nome aos lugares e às categorias é o FortyPlanner. Assim, melhorar a arrumação não obriga a instalar esta app outra vez.
 */
final class Galeria implements Closeable {
    private static final int MINI = 800, GRANDE = 2048, MINIMO = 240;

    private static final class Peca { long id; String cabeca = ""; byte[] dados = new byte[0]; }
    private interface Trabalho { Peca faz(long id) throws Exception; }

    private final Context ctx;
    private final ContentResolver cr;
    private final ExecutorService fila = Executors.newFixedThreadPool(Math.max(2, Math.min(4, Runtime.getRuntime().availableProcessors() - 1)));
    private final ImageLabeler olhos = ImageLabeling.getClient(new ImageLabelerOptions.Builder().setConfidenceThreshold(0.5f).build());

    Galeria(Context ctx) { this.ctx = ctx; cr = ctx.getContentResolver(); }

    /** Todas as fotografias, da mais recente para a mais antiga, e o espaço livre no telemóvel. */
    byte[] lista() throws IOException {
        String[] campos = {Media._ID, Media.DISPLAY_NAME, Media.SIZE, Media.DATE_TAKEN, Media.DATE_MODIFIED, Media.WIDTH, Media.HEIGHT, Media.BUCKET_DISPLAY_NAME};
        SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd HH:mm", Locale.ROOT);
        StringWriter t = new StringWriter();
        try (JsonWriter w = new JsonWriter(t); Cursor c = cr.query(Media.EXTERNAL_CONTENT_URI, campos, Media.SIZE + " > 0", null, Media.DATE_MODIFIED + " DESC")) {
            if (c == null) throw new IllegalStateException();
            w.beginObject().name("livre").value(new StatFs(ctx.getFilesDir().getPath()).getAvailableBytes()).name("fotos").beginArray();
            while (c.moveToNext()) {
                int l = c.getInt(5), a = c.getInt(6);
                if (l > 0 && a > 0 && Math.min(l, a) < MINIMO) continue; // ícones e autocolantes
                w.beginObject().name("i").value(c.getLong(0)).name("n").value(texto(c, 1)).name("s").value(c.getLong(2));
                if (!c.isNull(3) && c.getLong(3) > 0) w.name("t").value(f.format(new Date(c.getLong(3))));
                w.name("m").value(f.format(new Date(c.getLong(4) * 1000))).name("p").value(texto(c, 7)).endObject();
            }
            w.endArray().endObject();
        }
        return t.toString().getBytes(StandardCharsets.UTF_8);
    }

    private static String texto(Cursor c, int i) { String s = c.getString(i); return s == null ? "" : s; }

    /** Cópia pequena, data e coordenadas do EXIF e etiquetas do que se vê. */
    byte[] minis(List<Long> ids) throws IOException { return junta(ids, this::mini); }

    /** Cópia para ver em ecrã inteiro. */
    byte[] grandes(List<Long> ids) throws IOException { return junta(ids, this::grande); }

    // Quatro bytes com o tamanho do cabeçalho, o cabeçalho em JSON e as imagens a seguir, pela mesma ordem.
    private byte[] junta(List<Long> ids, Trabalho t) throws IOException {
        List<Future<Peca>> fs = new ArrayList<>();
        for (long id : ids) fs.add(fila.submit(() -> {
            try { return t.faz(id); } catch (Exception | OutOfMemoryError x) { return falhou(id); }
        }));
        StringBuilder cab = new StringBuilder("[");
        ByteArrayOutputStream corpo = new ByteArrayOutputStream();
        for (Future<Peca> f : fs) {
            Peca p;
            try { p = f.get(); } catch (Exception x) { throw new IOException(x); }
            if (cab.length() > 1) cab.append(',');
            cab.append("{\"i\":").append(p.id).append(",\"n\":").append(p.dados.length).append(p.cabeca).append('}');
            corpo.write(p.dados);
        }
        byte[] c = cab.append(']').toString().getBytes(StandardCharsets.UTF_8);
        ByteBuffer b = ByteBuffer.allocate(4 + c.length + corpo.size());
        return b.putInt(c.length).put(c).put(corpo.toByteArray()).array();
    }

    private static Peca falhou(long id) { Peca p = new Peca(); p.id = id; return p; }
    private static Uri uri(long id) { return ContentUris.withAppendedId(Media.EXTERNAL_CONTENT_URI, id); }

    private Peca mini(long id) throws Exception {
        Peca p = falhou(id);
        Bitmap b = cr.loadThumbnail(uri(id), new Size(MINI, MINI), null);
        StringWriter t = new StringWriter();
        try (JsonWriter w = new JsonWriter(t)) {
            w.beginObject();
            exif(id, w);
            w.name("e").beginArray();
            for (ImageLabel e : Tasks.await(olhos.process(InputImage.fromBitmap(b, 0)), 20, TimeUnit.SECONDS)) w.beginArray().value(e.getText()).value(Math.round(e.getConfidence() * 100)).endArray();
            w.endArray().endObject();
        }
        String s = t.toString();
        p.cabeca = "," + s.substring(1, s.length() - 1);
        p.dados = jpeg(b, MINI, 82);
        return p;
    }

    private void exif(long id, JsonWriter w) throws IOException {
        Uri u = uri(id);
        try { u = MediaStore.setRequireOriginal(u); } catch (RuntimeException x) { /* sem autorização para o lugar: segue só com a data */ }
        try (InputStream in = cr.openInputStream(u)) {
            ExifInterface x = new ExifInterface(in);
            String d = x.getAttribute(ExifInterface.TAG_DATETIME_ORIGINAL);
            float[] g = new float[2];
            boolean lugar = x.getLatLong(g) && (g[0] != 0 || g[1] != 0);
            if (d != null && d.matches("\\d{4}:\\d\\d:\\d\\d \\d\\d:\\d\\d.*")) w.name("d").value(d.substring(0, 10).replace(':', '-') + d.substring(10, 16));
            if (lugar) w.name("la").value(Math.round(g[0] * 1e4) / 1e4).name("lo").value(Math.round(g[1] * 1e4) / 1e4);
        } catch (IOException | RuntimeException x) { /* sem EXIF */ }
    }

    private Peca grande(long id) throws Exception {
        Peca p = falhou(id);
        Bitmap b = ImageDecoder.decodeBitmap(ImageDecoder.createSource(cr, uri(id)), (d, info, s) -> {
            int l = info.getSize().getWidth(), a = info.getSize().getHeight(), m = Math.max(l, a);
            if (m > GRANDE) d.setTargetSize(Math.max(1, Math.round((float) l * GRANDE / m)), Math.max(1, Math.round((float) a * GRANDE / m)));
            d.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE);
            d.setOnPartialImageListener(x -> true);
        });
        p.cabeca = ",\"w\":" + b.getWidth() + ",\"h\":" + b.getHeight();
        p.dados = jpeg(b, GRANDE, 85);
        return p;
    }

    private static byte[] jpeg(Bitmap b, int lado, int q) {
        int m = Math.max(b.getWidth(), b.getHeight());
        Bitmap r = m <= lado ? b : Bitmap.createScaledBitmap(b, Math.max(1, Math.round((float) b.getWidth() * lado / m)), Math.max(1, Math.round((float) b.getHeight() * lado / m)), true);
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        r.compress(Bitmap.CompressFormat.JPEG, q, o);
        if (r != b) r.recycle();
        b.recycle();
        return o.toByteArray();
    }

    @Override public void close() { fila.shutdownNow(); olhos.close(); }
}
