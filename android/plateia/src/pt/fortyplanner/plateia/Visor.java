package pt.fortyplanner.plateia;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapShader;
import android.graphics.Canvas;
import android.graphics.DashPathEffect;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.PathMeasure;
import android.graphics.Rect;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.view.View;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;

/** O visor do tema «Relevo»: o telemóvel agora, a temperatura das últimas horas e o que os filmes gastam. Só mostra números medidos. */
final class Visor extends View {
    static final int AGORA = 0, CALOR = 1, GASTO = 2;
    private static final int TINTA = 0xFF1E2126, LEVE = 0xFF5C626D, RISCO = 0x26404A5C, LARANJA = 0xFFEA5A1F;
    private final float d; private final Paint fino = new Paint(Paint.ANTI_ALIAS_FLAG), mono = new Paint(Paint.ANTI_ALIAS_FLAG), letra = new Paint(Paint.ANTI_ALIAS_FLAG), p = new Paint(Paint.ANTI_ALIAS_FLAG), rede = new Paint(), b = new Paint(Paint.FILTER_BITMAP_FLAG);
    private final Rect r1 = new Rect(), r2 = new Rect(); private final Gosto g; private Vigia v; private int qual; private float k = 1; private android.animation.ValueAnimator anda; private String dito = "";

    Visor(Context c, Gosto g, int qual) {
        super(c); this.g = g; this.qual = qual; d = c.getResources().getDisplayMetrics().density; fino.setTypeface(c.getResources().getFont(R.font.fino)); mono.setTypeface(c.getResources().getFont(R.font.mono)); mono.setLetterSpacing(.06f);
        Bitmap m = Bitmap.createBitmap(Math.max(2, Math.round(2 * d)), Math.max(2, Math.round(2 * d)), Bitmap.Config.ARGB_8888); m.setPixel(0, 0, 0x1A5A6478); rede.setShader(new BitmapShader(m, Shader.TileMode.REPEAT, Shader.TileMode.REPEAT)); setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_YES);
    }
    void poe(Vigia v) { boolean primeira = this.v == null; this.v = v; if (primeira) entra(); conta(); invalidate(); }
    void mostra(int q) { qual = q; entra(); conta(); }
    private void entra() { if (anda != null) anda.cancel(); k = 0; anda = android.animation.ValueAnimator.ofFloat(0, 1); anda.setDuration(1100); anda.setInterpolator(new android.view.animation.PathInterpolator(.25f, .8f, .25f, 1)); anda.addUpdateListener(a -> { k = (float) a.getAnimatedValue(); invalidate(); }); anda.start(); }
    @Override protected void onDetachedFromWindow() { super.onDetachedFromWindow(); if (anda != null) anda.cancel(); k = 1; }

    static String estado(Vigia v) { return v.corte == 2 ? "Filtros em pausa" : v.corte == 1 ? "Filtros reduzidos" : v.graus <= 0 ? "Pronto" : v.graus < 36 ? "Fresco" : v.graus < 40 ? "Morno" : "Quente"; }
    private String sub() { return v.corte > 0 ? v.poupa ? "Poupança de energia ligada" : v.bateria <= 20 && !v.carrega ? "Pouca bateria" : "Telemóvel quente" : v.carrega ? "A carregar" : v.watts > 0 ? "A gastar " + um(v.watts) + " W" : "Com a bateria"; }
    private static String um(float x) { return String.format(Ui.PT, "%.1f", x); }
    private float media(String o) { float n = g.p.getFloat("wn:" + o, 0); return n >= 6 ? g.p.getFloat("w:" + o, 0) / n : 0; }
    /** Para quem ouve o ecrã em vez de o ver. */
    private void conta() {
        if (v == null) return; String s = qual == AGORA ? Math.round(v.graus) + " graus, " + estado(v) + ". " + sub() + ". Bateria a " + v.bateria + "%." : qual == CALOR ? "Temperatura: " + falaHistoria() : "Com filtros " + w(media("com")) + ", sem filtros " + w(media("sem")) + ", " + g.p.getInt("ult:perdidas", 0) + " imagens falhadas no último filme.";
        if (!s.equals(dito)) { dito = s; setContentDescription(s); }
    }
    private static String w(float x) { return x > 0 ? um(x) + " W" : "por medir"; }
    private String falaHistoria() { StringBuilder s = new StringBuilder(); for (double[] h : historia(g)) s.append(Math.round(h[1])).append(" graus às ").append(hora((long) h[0])).append(". "); return s.toString(); }

    // ---- a história da temperatura: uma medição de quinze em quinze minutos, as últimas sete ----
    /** Cada medição: minutos desde 1970, graus, bateria. */
    static List<double[]> historia(Gosto g) { List<double[]> l = new ArrayList<>(); for (String s : g.p.getString("historia", "").split(";")) { String[] q = s.split(":"); if (q.length == 3) try { l.add(new double[]{Integer.parseInt(q[0]), Double.parseDouble(q[1]), Double.parseDouble(q[2])}); } catch (NumberFormatException x) { /* estragada: fica de fora */ } } return l; }
    static String junta(String antes, int minuto, float graus, int bateria) {
        String[] a = antes.isEmpty() ? new String[0] : antes.split(";"); int n = a.length; boolean nova = true; if (n > 0) try { int t = Integer.parseInt(a[n - 1].split(":")[0]); nova = minuto - t >= 15 || minuto < t; if (!nova) { minuto = t; n--; } } catch (NumberFormatException x) { n--; }
        StringBuilder s = new StringBuilder(); for (int i = Math.max(0, n - 6); i < n; i++) s.append(a[i]).append(';'); return s.append(minuto).append(':').append(Math.round(graus * 10) / 10f).append(':').append(bateria).toString();
    }
    private static String hora(long min) { return new SimpleDateFormat("HH:mm", Ui.PT).format(new Date(min * 60000L)); }

    // ---- desenhar ----
    private float x0, x1;
    @Override protected void onDraw(Canvas c) {
        int w = getWidth(), h = getHeight(); Relevo.pinta(c, 0, 0, w, h, d, Relevo.BAIXO, 0xFFDFE2E8, 22, true, b, r1, r2); c.drawRoundRect(3 * d, 3 * d, w - 3 * d, h - 3 * d, 20 * d, 20 * d, rede); if (v == null) return; x0 = 20 * d; x1 = w - 20 * d;
        if (qual == AGORA) agora(c, h); else if (qual == CALOR) calor(c, h); else gasto(c, h);
    }
    private void diz(Canvas c, Paint q, String s, float t, int cor, float x, float y, Paint.Align a) { q.setTextSize(t * d); q.setColor(cor); q.setTextAlign(a); c.drawText(s, x, y, q); }
    private void m(Canvas c, String s, float t, int cor, float x, float y, Paint.Align a) { diz(c, mono, s, t, cor, x, y, a); }
    private void l(Canvas c, String s, float t, int peso, int cor, float x, float y, Paint.Align a) { letra.setTypeface(Ui.letra(getContext(), peso)); diz(c, letra, s, t, cor, x, y, a); }
    private void barra(Canvas c, float x, float y, float larg, float quanto, int cor) { p.setStyle(Paint.Style.FILL); p.setColor(RISCO); c.drawRoundRect(x, y, x + larg, y + 3 * d, 2 * d, 2 * d, p); if (quanto <= 0) return; p.setColor(cor); c.drawRoundRect(x, y, x + Math.max(3 * d, larg * Math.min(1, quanto) * k), y + 3 * d, 2 * d, 2 * d, p); }
    private void bateria(Canvas c, float y) {
        float x = x1 - 24 * d; p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(1.2f * d); p.setColor(LEVE); c.drawRoundRect(x, y - 9 * d, x + 21 * d, y + 1.5f * d, 3 * d, 3 * d, p); p.setStyle(Paint.Style.FILL); c.drawRoundRect(x + 22 * d, y - 6 * d, x + 24 * d, y - 1.5f * d, d, d, p); p.setColor(v.bateria <= 20 ? LARANJA : TINTA); c.drawRoundRect(x + 2.2f * d, y - 6.8f * d, x + 2.2f * d + 16.6f * d * v.bateria / 100, y - .7f * d, 1.4f * d, 1.4f * d, p); m(c, v.bateria + "%", 12, LEVE, x - 7 * d, y, Paint.Align.RIGHT);
    }
    private void agora(Canvas c, int h) {
        m(c, "PLATEIA · " + new SimpleDateFormat("EEE d", Ui.PT).format(new Date()).replace(".", "").toUpperCase(Ui.PT), 12, LEVE, x0, 32 * d, Paint.Align.LEFT); bateria(c, 32 * d);
        // o número rola até parar, como num contador
        String s = v.graus > 0 ? "" + Math.round(v.graus) : "—"; fino.setTextSize(92 * d); fino.setColor(TINTA); fino.setTextAlign(Paint.Align.LEFT); float y = 126 * d, x = x0 - 4 * d, passo = 84 * d; c.save(); c.clipRect(0, y - 74 * d, getWidth(), y + 6 * d);
        for (int i = 0; i < s.length(); i++) { char q = s.charAt(i); float larg = fino.measureText("0"); if (Character.isDigit(q)) { float alvo = q - '0' + 10 * i, onde = alvo * k; int base = (int) Math.floor(onde); float resto = onde - base; c.drawText("" + base % 10, x, y - resto * passo, fino); if (resto > .001f) c.drawText("" + (base + 1) % 10, x, y + (1 - resto) * passo, fino); } else { p.setStyle(Paint.Style.FILL); p.setColor(TINTA); c.drawRect(x + 6 * d, y - 33 * d, x + 44 * d, y - 30 * d, p); } x += larg; }
        c.restore(); if (v.graus > 0) { p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(3 * d); p.setColor(TINTA); c.drawCircle(x + 13 * d, y - 52 * d, 7 * d, p); } sol(c, x1 - 40 * d, 92 * d);
        l(c, estado(v), 20, 600, TINTA, x0, 162 * d, Paint.Align.LEFT); m(c, sub(), 12.5f, LEVE, x0, 184 * d, Paint.Align.LEFT); p.setStyle(Paint.Style.FILL); p.setColor(RISCO); c.drawRect(x0, 204 * d, x1, 205 * d, p);
        String[] n = {"NITIDEZ", "LIMPEZA", "VOZES", "SALA"}, o = {"nitidez", "limpar", "vozes", "sala"}; float q = (x1 - x0) / 4, larg = q - 12 * d; for (int i = 0; i < 4; i++) { boolean liga = g.liga(i < 2 ? "video" : "som"); float z = liga ? g.quanto(o[i]) : 0, a = x0 + i * (q + 4 * d) ; m(c, n[i], 11, LEVE, a, 228 * d, Paint.Align.LEFT); l(c, liga ? Math.round(z * 100) + "%" : "—", 18, 500, TINTA, a, 251 * d, Paint.Align.LEFT); barra(c, a, 262 * d, larg, z, i == 0 ? LARANJA : TINTA); }
    }
    /** O sinal da Plateia: um sol com o botão de tocar. */
    private void sol(Canvas c, float x, float y) {
        p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(2.2f * d); p.setStrokeCap(Paint.Cap.ROUND); p.setStrokeJoin(Paint.Join.ROUND); p.setColor(TINTA); c.drawCircle(x, y, 19 * d, p);
        for (int i = 0; i < 12; i++) { float q = Math.max(0, Math.min(1, k * 1.6f - i * .05f)); if (q <= 0) continue; double a = Math.PI * 2 * i / 12 - Math.PI / 2; float de = 26 * d, ate = de + 8 * d * q, u = (float) Math.cos(a), t = (float) Math.sin(a); c.drawLine(x + u * de, y + t * de, x + u * ate, y + t * ate, p); }
        Path f = new Path(); f.moveTo(x - 5 * d, y - 8 * d); f.lineTo(x + 8.5f * d, y); f.lineTo(x - 5 * d, y + 8 * d); f.close(); p.setStyle(Paint.Style.FILL_AND_STROKE); p.setColor(LARANJA); c.drawPath(f, p); p.setStrokeCap(Paint.Cap.BUTT);
    }
    private void calor(Canvas c, int h) {
        m(c, "PLATEIA · TEMPERATURA", 12, LEVE, x0, 32 * d, Paint.Align.LEFT); m(c, "°C", 12, LEVE, x1, 32 * d, Paint.Align.RIGHT); l(c, "Últimas medições", 22, 600, TINTA, x0, 62 * d, Paint.Align.LEFT); List<double[]> t = historia(g); int n = t.size(); if (n == 0) { m(c, "A medir", 12.5f, LEVE, x0, 90 * d, Paint.Align.LEFT); return; }
        float a = x0 + 21 * d, z = x1 - 21 * d, cima = 112 * d, baixo = 160 * d, passo = (z - a) / 6, min = 99, max = 0; for (double[] q : t) { min = Math.min(min, (float) q[1]); max = Math.max(max, (float) q[1]); } if (max - min < 4) { float m = (max + min) / 2; min = m - 2; max = m + 2; }
        p.setStyle(Paint.Style.FILL); p.setColor(RISCO); for (float y : new float[]{80 * d, baixo + 12 * d, 226 * d}) c.drawRect(x0, y, x1, y + d, p);
        float[] x = new float[n], y = new float[n], b = new float[n]; for (int i = 0; i < n; i++) { x[i] = a + i * passo; y[i] = baixo - ((float) t.get(i)[1] - min) / (max - min) * (baixo - cima); b[i] = 221 * d - (float) t.get(i)[2] / 100 * 21 * d; }
        linha(c, x, y, 2.6f, TINTA, false); linha(c, x, b, 1.6f, LEVE, true); if (n < 3) m(c, "UMA A CADA 15 MINUTOS", 11, LEVE, x1, 190 * d, Paint.Align.RIGHT); m(c, "BATERIA", 11, LEVE, x0, 190 * d, Paint.Align.LEFT);
        for (int i = 0; i < n; i++) { boolean ult = i == n - 1; float q = Math.max(0, Math.min(1, k * (n + 1) - i)); if (q <= 0) continue; int alfa = Math.round(255 * q); p.setStyle(Paint.Style.FILL); p.setColor(ult ? LARANJA : 0xFFDFE2E8); p.setAlpha(alfa); c.drawCircle(x[i], y[i], (ult ? 6 : 4.6f) * d, p); if (!ult) { p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(2 * d); p.setColor(TINTA); p.setAlpha(alfa); c.drawCircle(x[i], y[i], 4.6f * d, p); }
            l(c, Math.round(t.get(i)[1]) + "°", 15, 600, (alfa << 24) | (TINTA & 0xFFFFFF), x[i], y[i] - 13 * d, Paint.Align.CENTER); String s = hora((long) t.get(i)[0]); if (ult) { p.setStyle(Paint.Style.FILL); p.setColor(0xFFD24A12); c.drawRoundRect(x[i] - 21 * d, 240 * d, x[i] + 21 * d, 262 * d, 11 * d, 11 * d, p); } m(c, s, 10.5f, ult ? 0xFFFFFFFF : LEVE, x[i], 255 * d, Paint.Align.CENTER); }
    }
    private void linha(Canvas c, float[] x, float[] y, float g, int cor, boolean tracos) {
        if (x.length < 2) return; Path q = new Path(); q.moveTo(x[0], y[0]); for (int i = 1; i < x.length; i++) { float m = (x[i] + x[i - 1]) / 2; q.cubicTo(m, y[i - 1], m, y[i], x[i], y[i]); } PathMeasure m = new PathMeasure(q, false); Path s = new Path(); m.getSegment(0, m.getLength() * k, s, true);
        p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(g * d); p.setColor(cor); if (tracos) p.setPathEffect(new DashPathEffect(new float[]{3 * d, 4 * d}, 0)); c.drawPath(s, p); p.setPathEffect(null);
    }
    private void gasto(Canvas c, int h) {
        m(c, "PLATEIA · CONSUMO", 12, LEVE, x0, 32 * d, Paint.Align.LEFT); boolean vivo = v.watts > 0; m(c, vivo ? "AGORA " + um(v.watts) + " W" : v.carrega ? "A CARREGAR" : "", 12, LEVE, x1, 32 * d, Paint.Align.RIGHT); if (vivo) { float larg = mono.measureText("AGORA " + um(v.watts) + " W"); p.setStyle(Paint.Style.FILL); p.setColor(LARANJA); c.drawCircle(x1 - larg - 9 * d, 28 * d, 3.4f * d, p); }
        float a = media("com"), s = media("sem"); int im = g.p.getInt("ult:imagens", 0), pe = g.p.getInt("ult:perdidas", 0);
        fila(c, 58, "FILME COM FILTROS", a > 0 ? "O telemóvel inteiro" : "Ainda por medir", a > 0 ? um(a) : "—", "W", a / 10, true); fila(c, 110, "FILME SEM FILTROS", s > 0 ? "O telemóvel inteiro" : "Ainda por medir", s > 0 ? um(s) : "—", "W", s / 10, false);
        fila(c, 162, "IMAGENS FALHADAS", im > 0 ? String.format(Ui.PT, "Em %,d", im) : "Nenhum filme ainda", im > 0 ? "" + pe : "—", "", im > 0 ? (float) pe / im : 0, false); fila(c, 214, "BATERIA", v.carrega ? "A carregar" : "Sem carregador", "" + v.bateria, "%", v.bateria / 100f, false);
    }
    private void fila(Canvas c, float y, String nome, String diz, String valor, String uni, float quanto, boolean cor) {
        m(c, nome, 11, LEVE, x0, y * d + 4 * d, Paint.Align.LEFT); l(c, diz, 15, 600, TINTA, x0, y * d + 23 * d, Paint.Align.LEFT); float larg = (x1 - x0) * .56f; barra(c, x0, y * d + 33 * d, larg, quanto, cor ? LARANJA : TINTA);
        m(c, uni, 12, LEVE, x1, y * d + 28 * d, Paint.Align.RIGHT); float u = 16 * d; if (valor.equals("—")) { p.setStyle(Paint.Style.FILL); p.setColor(TINTA); c.drawRect(x1 - u - 22 * d, y * d + 17 * d, x1 - u - 4 * d, y * d + 18.6f * d, p); } else diz(c, fino, valor, 38, TINTA, x1 - u, y * d + 28 * d, Paint.Align.RIGHT);
    }
}
