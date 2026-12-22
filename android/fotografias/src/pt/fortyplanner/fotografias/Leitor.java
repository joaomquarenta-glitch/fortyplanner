package pt.fortyplanner.fotografias;

import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.ContentValues;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.os.Environment;
import android.provider.ContactsContract;
import android.provider.ContactsContract.CommonDataKinds.Phone;
import android.provider.ContactsContract.CommonDataKinds.Photo;
import android.provider.MediaStore;
import android.util.Base64;
import android.util.JsonWriter;
import java.io.BufferedWriter;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.OutputStreamWriter;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Lê a fotografia grande de cada contacto (a mesma da app de contactos) e escreve o ficheiro para o FortyPlanner. */
final class Leitor {
    static final String FICHEIRO = "fortyplanner-fotografias.json";
    private static final int MINIMO = 240; // abaixo disto é só a miniatura
    private static final int MAXIMO = 1600;

    interface Progresso { void vai(int feitos, int total); }

    static final class Resultado { int grandes, miniaturas; Uri ficheiro; }

    private static final class Imagem { byte[] dados; String tipo; int largura, altura; int lado() { return Math.min(largura, altura); } }

    private final ContentResolver cr;

    Leitor(ContentResolver cr) { this.cr = cr; }

    Resultado guarda(Progresso p) throws IOException {
        Map<Long, String> nomes = new LinkedHashMap<>();
        try (Cursor c = cr.query(ContactsContract.Contacts.CONTENT_URI, new String[] {ContactsContract.Contacts._ID, ContactsContract.Contacts.DISPLAY_NAME_PRIMARY}, ContactsContract.Contacts.PHOTO_ID + " IS NOT NULL", null, ContactsContract.Contacts.DISPLAY_NAME_PRIMARY)) {
            while (c != null && c.moveToNext()) { String n = c.getString(1); if (n != null && !n.trim().isEmpty()) nomes.put(c.getLong(0), n.trim()); }
        }
        Map<Long, List<String>> numeros = new HashMap<>();
        try (Cursor c = cr.query(Phone.CONTENT_URI, new String[] {Phone.CONTACT_ID, Phone.NUMBER}, null, null, null)) {
            while (c != null && c.moveToNext()) junta(numeros, c.getLong(0), c.getString(1));
        }
        // Um contacto pode vir de várias contas (Google, telemóvel…), cada uma com a sua fotografia.
        Map<Long, List<Long>> fotos = new HashMap<>();
        try (Cursor c = cr.query(ContactsContract.Data.CONTENT_URI, new String[] {ContactsContract.Data.CONTACT_ID, Photo.PHOTO_FILE_ID}, ContactsContract.Data.MIMETYPE + "=? AND " + Photo.PHOTO_FILE_ID + " IS NOT NULL", new String[] {Photo.CONTENT_ITEM_TYPE}, null)) {
            while (c != null && c.moveToNext()) junta(fotos, c.getLong(0), c.getLong(1));
        }

        Resultado r = new Resultado();
        apaga();
        ContentValues v = new ContentValues();
        v.put(MediaStore.MediaColumns.DISPLAY_NAME, FICHEIRO);
        v.put(MediaStore.MediaColumns.MIME_TYPE, "application/json");
        v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
        v.put(MediaStore.MediaColumns.IS_PENDING, 1);
        Uri u = cr.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
        if (u == null) throw new IOException("sem ficheiro");
        try {
            OutputStream saida = cr.openOutputStream(u);
            if (saida == null) throw new IOException("sem ficheiro");
            try (JsonWriter w = new JsonWriter(new BufferedWriter(new OutputStreamWriter(saida, StandardCharsets.UTF_8), 65536))) {
                w.beginObject().name("app").value("fortyplanner-fotografias").name("v").value(1).name("gente").beginArray();
                int i = 0;
                for (Map.Entry<Long, String> e : nomes.entrySet()) {
                    Imagem im = maior(e.getKey(), fotos.get(e.getKey()));
                    if (im != null && im.lado() >= MINIMO) {
                        w.beginObject().name("n").value(e.getValue()).name("t").beginArray();
                        List<String> ts = numeros.get(e.getKey());
                        if (ts != null) for (String t : ts) w.value(t);
                        w.endArray().name("w").value(im.largura).name("h").value(im.altura);
                        w.name("f").value("data:" + im.tipo + ";base64," + Base64.encodeToString(im.dados, Base64.NO_WRAP)).endObject();
                        r.grandes++;
                    } else r.miniaturas++;
                    p.vai(++i, nomes.size());
                }
                w.endArray().endObject();
            }
            v.clear();
            v.put(MediaStore.MediaColumns.IS_PENDING, 0);
            cr.update(u, v, null, null);
        } catch (IOException | RuntimeException x) { cr.delete(u, null, null); throw x; }
        if (r.grandes == 0) cr.delete(u, null, null); else r.ficheiro = u;
        return r;
    }

    /** Apaga os ficheiros que esta app criou. Devolve quantos eram. */
    int apaga() {
        List<Uri> meus = new ArrayList<>();
        try (Cursor c = cr.query(MediaStore.Downloads.EXTERNAL_CONTENT_URI, new String[] {MediaStore.MediaColumns._ID}, MediaStore.MediaColumns.DISPLAY_NAME + " LIKE 'fortyplanner-fotografias%'", null, null)) {
            while (c != null && c.moveToNext()) meus.add(ContentUris.withAppendedId(MediaStore.Downloads.EXTERNAL_CONTENT_URI, c.getLong(0)));
        }
        int n = 0;
        for (Uri u : meus) try { n += cr.delete(u, null, null); } catch (SecurityException x) { /* de uma instalação anterior: fica */ }
        return n;
    }

    private Imagem maior(long contacto, List<Long> ids) {
        Imagem melhor = null;
        if (ids != null) for (long id : ids) melhor = escolhe(melhor, le(ContentUris.withAppendedId(ContactsContract.DisplayPhoto.CONTENT_URI, id), false));
        // A que a app de contactos escolheria; serve também se a lista acima vier vazia.
        return escolhe(melhor, le(ContentUris.withAppendedId(ContactsContract.Contacts.CONTENT_URI, contacto), true));
    }

    private static Imagem escolhe(Imagem a, Imagem b) { return a == null || (b != null && b.lado() > a.lado()) ? b : a; }

    private Imagem le(Uri u, boolean contacto) {
        try (InputStream in = contacto ? ContactsContract.Contacts.openContactPhotoInputStream(cr, u, true) : cr.openInputStream(u)) {
            if (in == null) return null;
            ByteArrayOutputStream b = new ByteArrayOutputStream();
            byte[] buf = new byte[16384];
            for (int n; (n = in.read(buf)) > 0; ) b.write(buf, 0, n);
            Imagem im = new Imagem();
            im.dados = b.toByteArray();
            BitmapFactory.Options o = new BitmapFactory.Options();
            o.inJustDecodeBounds = true;
            BitmapFactory.decodeByteArray(im.dados, 0, im.dados.length, o);
            if (o.outWidth <= 0 || o.outHeight <= 0) return null;
            im.largura = o.outWidth; im.altura = o.outHeight; im.tipo = o.outMimeType;
            boolean serve = "image/jpeg".equals(im.tipo) || "image/png".equals(im.tipo) || "image/webp".equals(im.tipo);
            return serve && Math.max(im.largura, im.altura) <= MAXIMO ? im : converte(im);
        } catch (IOException | RuntimeException x) { return null; }
    }

    /** Só para imagens enormes ou de um tipo que o navegador não abre. */
    private static Imagem converte(Imagem im) {
        BitmapFactory.Options o = new BitmapFactory.Options();
        int maior = Math.max(im.largura, im.altura);
        o.inSampleSize = 1;
        while (maior / (o.inSampleSize * 2) >= MAXIMO) o.inSampleSize *= 2;
        Bitmap b = BitmapFactory.decodeByteArray(im.dados, 0, im.dados.length, o);
        if (b == null) return null;
        float k = Math.min(1f, (float) MAXIMO / Math.max(b.getWidth(), b.getHeight()));
        Bitmap s = k < 1f ? Bitmap.createScaledBitmap(b, Math.round(b.getWidth() * k), Math.round(b.getHeight() * k), true) : b;
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        s.compress(Bitmap.CompressFormat.JPEG, 92, out);
        Imagem r = new Imagem();
        r.dados = out.toByteArray(); r.tipo = "image/jpeg"; r.largura = s.getWidth(); r.altura = s.getHeight();
        return r;
    }

    private static <T> void junta(Map<Long, List<T>> m, long k, T v) {
        if (v == null) return;
        List<T> l = m.get(k);
        if (l == null) m.put(k, l = new ArrayList<>());
        if (!l.contains(v)) l.add(v);
    }
}
