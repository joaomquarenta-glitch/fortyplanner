package pt.fortyplanner.plateia;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.drawable.GradientDrawable;
import android.view.Gravity;
import android.view.View;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

import org.json.JSONObject;

import java.io.IOException;

/** A imagem e o logótipo do filme: enchem o ecrã enquanto carrega, e aparecem discretos quando fica em pausa. */
final class Cartaz extends FrameLayout {
    static final class Dados { String nome; Bitmap fundo, logo; String linha = ""; }
    private final ImageView fundo, logo; private final TextView nome, linha, sobra; private final View veu, textos; private boolean carrega; private boolean tem;
    Cartaz(Context c) {
        super(c); fundo = new ImageView(c); fundo.setScaleType(ImageView.ScaleType.MATRIX); fundo.addOnLayoutChangeListener((v, a, b, x, d, e, f, g, h) -> enquadra()); fundo.setAlpha(0f); addView(fundo, -1, -1); veu = new View(c); addView(veu, -1, -1);
        LinearLayout l = Ui.coluna(c); int p = Ui.dp(c, 56); l.setPadding(p, p, p, Ui.dp(c, 44)); logo = new ImageView(c); logo.setAdjustViewBounds(true); logo.setScaleType(ImageView.ScaleType.FIT_START); logo.setMaxWidth(Ui.dp(c, 320)); logo.setMaxHeight(Ui.dp(c, 120)); logo.setVisibility(GONE); l.addView(logo, Ui.lp(-2, -2));
        nome = Ui.texto(c, "", 38, 700, Ui.BRANCO); nome.setMaxLines(2); l.addView(nome, Ui.lp(-2, -2)); linha = Ui.texto(c, "", 16, 500, 0xFFD5DEEA); l.addView(linha, Ui.todo(c, 14)); sobra = Ui.texto(c, "", 16, 500, 0xFFD5DEEA); l.addView(sobra, Ui.todo(c, 6)); textos = l; addView(l, new LayoutParams(Ui.dp(c, 560), -2, Gravity.BOTTOM | Gravity.START)); addOnLayoutChangeListener((v, a, b, x, d, e, f, g, h) -> { int q = Math.min(Ui.dp(c, 560), x - a); if (q > 0 && l.getLayoutParams().width != q) post(() -> { l.getLayoutParams().width = q; l.requestLayout(); }); }); setVisibility(GONE);
    }
    void limpa(String s) { nome.setText(s); nome.setVisibility(VISIBLE); logo.setVisibility(GONE); fundo.setAlpha(0f); fundo.setImageDrawable(null); linha.setText(""); linha.setVisibility(GONE); tem = false; }
    void poe(Dados d) {
        if (d.nome != null) nome.setText(d.nome); linha.setText(d.linha); linha.setVisibility(d.linha.isEmpty() ? GONE : VISIBLE); if (d.logo != null) { logo.setImageBitmap(d.logo); logo.setContentDescription(d.nome); logo.setVisibility(VISIBLE); nome.setVisibility(GONE); logo.setAlpha(0f); logo.animate().alpha(1).setDuration(400).start(); }
        if (d.fundo != null) { fundo.setImageBitmap(d.fundo); enquadra(); tem = true; if (carrega) entra(); }
    }
    /** Enche o ecrã e, quando tem de cortar, corta mais por baixo do que por cima, que é onde estão as caras. */
    private void enquadra() { android.graphics.drawable.Drawable d = fundo.getDrawable(); int w = fundo.getWidth(), h = fundo.getHeight(); if (d == null || w == 0 || h == 0) return; float iw = d.getIntrinsicWidth(), ih = d.getIntrinsicHeight(), e = Math.max(w / iw, h / ih); android.graphics.Matrix m = new android.graphics.Matrix(); m.setScale(e, e); m.postTranslate((w - iw * e) / 2, (h - ih * e) * .12f); fundo.setImageMatrix(m); }
    private void entra() { fundo.setScaleX(1.06f); fundo.setScaleY(1.06f); fundo.animate().alpha(1).scaleX(1).scaleY(1).setDuration(900).setInterpolator(Ui.MOLA).start(); }
    /** Enquanto o filme não chega. */
    void carregar() { carrega = true; sobra.setVisibility(GONE); veu.setBackground(new GradientDrawable(GradientDrawable.Orientation.BOTTOM_TOP, new int[]{0xE6000000, 0x66000000, 0x33000000})); setBackgroundColor(0xFF000000); if (tem) entra(); mostra(); }
    /** Em pausa, por cima do filme parado. */
    void pausa(String falta) { carrega = false; fundo.animate().cancel(); fundo.setAlpha(0f); setBackgroundColor(0); veu.setBackground(new GradientDrawable(GradientDrawable.Orientation.BL_TR, new int[]{0xE6000000, 0x80000000, 0x33000000})); sobra.setText(falta); sobra.setVisibility(falta.isEmpty() ? GONE : VISIBLE); mostra(); }
    java.util.function.Consumer<Boolean> tapa = t -> { };
    private void mostra() { tapa.accept(true); animate().cancel(); textos.animate().cancel(); textos.setAlpha(1); if (getVisibility() != VISIBLE) setAlpha(carrega ? 1 : 0); setVisibility(VISIBLE); animate().alpha(1).setDuration(500).start(); }
    void sai() { tapa.accept(false); if (getVisibility() != VISIBLE) return; animate().cancel(); animate().alpha(0).setDuration(carrega ? 600 : 220).withEndAction(() -> setVisibility(GONE)).start(); carrega = false; }
    /** As letras dão lugar aos botões quando estes aparecem. */
    void letras(boolean s) { textos.animate().alpha(s ? 1 : 0).setDuration(200).start(); }
    boolean aCarregar() { return carrega && getVisibility() == VISIBLE; }

    static Dados busca(Legendas.Nome n) throws Exception {
        String id = Legendas.imdb(n); if (id == null) return null; JSONObject o = new JSONObject(Legendas.pede("https://v3-cinemeta.strem.io/meta/" + (n.eSerie() ? "series/" : "movie/") + id + ".json")).getJSONObject("meta"); Dados d = new Dados(); d.nome = o.optString("name", n.titulo); StringBuilder s = new StringBuilder();
        if (n.eSerie()) s.append("Temporada ").append(n.serie).append(", episódio ").append(n.episodio); else { s.append(o.optString("year")); java.util.regex.Matcher m = java.util.regex.Pattern.compile("(\\d+) min").matcher(o.optString("runtime")); if (m.find()) { int t = Integer.parseInt(m.group(1)); s.append(s.length() > 0 ? "   " : "").append(t >= 60 ? t / 60 + " h " + (t % 60 == 0 ? "" : t % 60 + " min") : t + " min"); } }
        String r = o.optString("imdbRating"); if (!r.isEmpty() && !r.equals("null")) s.append("   IMDb ").append(r.replace('.', ',')); d.linha = s.toString().trim(); d.fundo = imagem(o.optString("background").replace("/medium/", "/large/"), o.optString("background")); d.logo = imagem(o.optString("logo")); return d;
    }
    private static Bitmap imagem(String... u) { for (String s : u) if (s.startsWith("http")) try { byte[] b = Legendas.traz(s); BitmapFactory.Options o = new BitmapFactory.Options(); o.inJustDecodeBounds = true; BitmapFactory.decodeByteArray(b, 0, b.length, o); int k = 1; while (o.outWidth / k > 4000) k *= 2; o = new BitmapFactory.Options(); o.inSampleSize = k; Bitmap i = BitmapFactory.decodeByteArray(b, 0, b.length, o); if (i != null) return i; } catch (IOException | RuntimeException x) { /* tenta a seguinte */ } return null; }

    /** Brilho e volume, enquanto o dedo desliza. */
    static final class Medidor extends View {
        private float v; private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG); private android.graphics.drawable.Drawable i; private final float d;
        Medidor(Context c) { super(c); d = c.getResources().getDisplayMetrics().density; setVisibility(GONE); }
        void poe(int icone, float v, String diz) { this.v = v; i = getContext().getDrawable(icone).mutate(); i.setTint(Ui.BRANCO); setContentDescription(diz); setVisibility(VISIBLE); setAlpha(1); animate().cancel(); invalidate(); }
        void vai() { animate().alpha(0).setStartDelay(500).setDuration(220).withEndAction(() -> setVisibility(GONE)).start(); }
        @Override protected void onDraw(Canvas c) {
            float w = getWidth(), h = getHeight(), r = w / 2, b = 5 * d, y0 = 18 * d, y1 = h - 56 * d; p.setColor(0xCC10151E); c.drawRoundRect(0, 0, w, h, r, r, p); p.setColor(0x40FFFFFF); c.drawRoundRect(r - b / 2, y0, r + b / 2, y1, b, b, p); p.setColor(Ui.AZUL); c.drawRoundRect(r - b / 2, y1 - (y1 - y0) * v, r + b / 2, y1, b, b, p);
            if (i != null) { int s = Math.round(24 * d), x = Math.round(r - s / 2f), y = Math.round(h - 42 * d); i.setBounds(x, y, x + s, y + s); i.draw(c); }
        }
    }
}
