package pt.fortyplanner.fotografias;

import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.provider.ContactsContract;
import android.provider.ContactsContract.CommonDataKinds.Phone;
import android.provider.ContactsContract.CommonDataKinds.Photo;
import android.provider.ContactsContract.RawContacts;
import android.util.Base64;
import android.util.JsonWriter;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.StringWriter;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Lê a fotografia grande de cada contacto (a mesma da app de contactos) para a Ponte as entregar ao FortyPlanner. */
final class Leitor {
    private static final int MINIMO = 240; // abaixo disto é só a miniatura
    private static final int MAXIMO = 1600;
    private static final int ESPERA = 30_000;

    private static final class Imagem { byte[] dados; String tipo; int largura, altura; int lado() { return Math.min(largura, altura); } }

    private final Context ctx;
    private final ContentResolver cr;

    Leitor(Context ctx) { this.ctx = ctx; cr = ctx.getContentResolver(); }

    /** Nomes e números de quem tem fotografia nos contactos, para a Família dizer de quem as quer. */
    byte[] lista() throws IOException {
        Map<Long, List<String>> numeros = new HashMap<>();
        try (Cursor c = cr.query(Phone.CONTENT_URI, new String[] {Phone.CONTACT_ID, Phone.NUMBER}, null, null, null)) {
            while (c != null && c.moveToNext()) junta(numeros, c.getLong(0), c.getString(1));
        }
        StringWriter t = new StringWriter();
        try (JsonWriter w = new JsonWriter(t); Cursor c = cr.query(ContactsContract.Contacts.CONTENT_URI, new String[] {ContactsContract.Contacts._ID, ContactsContract.Contacts.DISPLAY_NAME_PRIMARY}, ContactsContract.Contacts.PHOTO_ID + " IS NOT NULL", null, null)) {
            w.beginArray();
            while (c != null && c.moveToNext()) {
                String n = c.getString(1);
                if (n == null || n.trim().isEmpty()) continue;
                w.beginObject().name("i").value(c.getLong(0)).name("n").value(n.trim()).name("t").beginArray();
                List<String> ts = numeros.get(c.getLong(0));
                if (ts != null) for (String x : ts) w.value(x);
                w.endArray().endObject();
            }
            w.endArray();
        }
        return t.toString().getBytes(StandardCharsets.UTF_8);
    }

    /** As fotografias pedidas. Quem só tem miniatura vem sem fotografia (f a null). */
    byte[] fotos(List<Long> ids) throws IOException {
        Map<Long, Imagem> tem = new LinkedHashMap<>();
        for (long id : ids) tem.put(id, maior(id));
        // O Google só passa a fotografia grande para o telemóvel quando se abre a pessoa nos contactos. Pede-se aqui o mesmo.
        int pedidos = 0;
        for (Map.Entry<Long, Imagem> e : tem.entrySet()) if (!grande(e.getValue())) pedidos += pedeGrande(e.getKey());
        long fim = System.currentTimeMillis() + ESPERA;
        while (pedidos > 0 && System.currentTimeMillis() < fim) {
            try { Thread.sleep(1200); } catch (InterruptedException x) { break; }
            boolean falta = false;
            for (Map.Entry<Long, Imagem> e : tem.entrySet()) if (!grande(e.getValue())) { e.setValue(maior(e.getKey())); falta |= !grande(e.getValue()); }
            if (!falta) break;
        }
        StringWriter t = new StringWriter();
        try (JsonWriter w = new JsonWriter(t)) {
            w.beginArray();
            for (Map.Entry<Long, Imagem> e : tem.entrySet()) {
                Imagem im = e.getValue();
                w.beginObject().name("i").value(e.getKey()).name("w").value(im == null ? 0 : im.largura).name("h").value(im == null ? 0 : im.altura).name("f");
                if (grande(im)) w.value("data:" + im.tipo + ";base64," + Base64.encodeToString(im.dados, Base64.NO_WRAP)); else w.nullValue();
                w.endObject();
            }
            w.endArray();
        }
        return t.toString().getBytes(StandardCharsets.UTF_8);
    }

    private static boolean grande(Imagem im) { return im != null && im.lado() >= MINIMO; }

    // O mesmo aviso que o telefone do Android (AOSP Dialer, GoogleAccountType.handleRawContactViewed) manda ao abrir uma pessoa.
    private int pedeGrande(long contacto) {
        int n = 0;
        try (Cursor c = cr.query(RawContacts.CONTENT_URI, new String[] {RawContacts._ID}, RawContacts.CONTACT_ID + "=? AND " + RawContacts.ACCOUNT_TYPE + "='com.google' AND " + RawContacts.DELETED + "=0", new String[] {String.valueOf(contacto)}, null)) {
            while (c != null && c.moveToNext()) {
                Intent i = new Intent("com.google.android.gms.people.sync.focus.SYNC_HIGH_RES_PHOTO").setPackage("com.google.android.gms").setData(ContentUris.withAppendedId(RawContacts.CONTENT_URI, c.getLong(0)));
                try { ctx.sendBroadcast(i); n++; } catch (RuntimeException x) { /* sem serviços Google: fica a miniatura */ }
                // A forma antiga, para telemóveis onde os contactos do Google ainda passam por aqui.
                try { ctx.startService(new Intent(Intent.ACTION_VIEW).setClassName("com.google.android.syncadapters.contacts", "com.google.android.syncadapters.contacts.SyncHighResPhotoIntentService").setDataAndType(i.getData(), RawContacts.CONTENT_ITEM_TYPE)); } catch (RuntimeException x) { /* não existe neste telemóvel */ }
            }
        }
        return n;
    }

    private Imagem maior(long contacto) {
        Imagem melhor = null;
        // Um contacto pode vir de várias contas (Google, telemóvel…), cada uma com a sua fotografia.
        try (Cursor c = cr.query(ContactsContract.Data.CONTENT_URI, new String[] {Photo.PHOTO_FILE_ID}, ContactsContract.Data.CONTACT_ID + "=? AND " + ContactsContract.Data.MIMETYPE + "=? AND " + Photo.PHOTO_FILE_ID + " IS NOT NULL", new String[] {String.valueOf(contacto), Photo.CONTENT_ITEM_TYPE}, null)) {
            while (c != null && c.moveToNext()) melhor = escolhe(melhor, le(ContentUris.withAppendedId(ContactsContract.DisplayPhoto.CONTENT_URI, c.getLong(0)), false));
        }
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
