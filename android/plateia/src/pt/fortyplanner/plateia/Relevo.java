package pt.fortyplanner.plateia;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.ColorFilter;
import android.graphics.LinearGradient;
import android.graphics.Outline;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.PixelFormat;
import android.graphics.Rect;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.drawable.Drawable;
import android.util.LruCache;

/**
 * As peças em relevo: umas saem do painel, outras estão afundadas nele. A sombra desenha-se uma só vez para cada tamanho de canto e
 * depois estica-se, para deslizar a página não custar nada ao telemóvel.
 */
final class Relevo extends Drawable {
    static final int ALTO = 0, BAIXO = 1, FORTE = 2, PECA = 3;
    private static final LruCache<String, Bitmap> MOLDES = new LruCache<>(48);
    private final float d, raio; private final int tipo, cor, laranja; private final boolean claro, carrega, ponto; private boolean dentro; private int alfa = 255;
    private final Paint p = new Paint(Paint.FILTER_BITMAP_FLAG), t = new Paint(Paint.ANTI_ALIAS_FLAG); private final Rect de = new Rect(), para = new Rect();

    /** «carrega»: afunda enquanto o dedo lá está. «ponto»: a luz pequena à direita, acesa na opção escolhida. */
    Relevo(Context c, int tipo, int cor, float raio, boolean carrega, boolean ponto) { d = c.getResources().getDisplayMetrics().density; this.raio = raio; this.tipo = tipo; this.cor = cor; this.carrega = carrega; this.ponto = ponto; claro = Ui.claro; laranja = Ui.AZUL; }

    @Override public void draw(Canvas c) { Rect b = getBounds(); pinta(c, b.left, b.top, b.right, b.bottom, d, dentro && tipo != FORTE ? BAIXO : tipo, cor, raio, claro, p, de, para);
        if (tipo == FORTE && dentro) { t.setStyle(Paint.Style.FILL); t.setColor(0x26000000); c.drawRoundRect(b.left, b.top, b.right, b.bottom, raio * d, raio * d, t); }
        if (ponto) { float x = b.right - 15 * d, y = b.exactCenterY(); if (dentro) { t.setStyle(Paint.Style.FILL); t.setColor(laranja & 0x33FFFFFF); c.drawCircle(x, y, 6.5f * d, t); t.setColor(laranja); c.drawCircle(x, y, 3.6f * d, t); } else { t.setStyle(Paint.Style.STROKE); t.setStrokeWidth(1.1f * d); t.setColor(claro ? 0x806B727E : 0x80A6ABB4); c.drawCircle(x, y, 3.2f * d, t); } } }

    static void pinta(Canvas c, int x0, int y0, int x1, int y1, float d, int tipo, int cor, float raio, boolean claro, Paint p, Rect de, Rect para) {
        int w = x1 - x0, h = y1 - y0; if (w <= 0 || h <= 0) return; int r = Math.min(Math.round(raio * d), (Math.min(w, h) - 1) / 2); boolean grande = Math.min(w, h) > 90 * d; int f = tipo == BAIXO ? 0 : Math.round((grande ? 26 : 14) * d); Bitmap m = molde(d, tipo, cor, r, f, grande, claro);
        int k = f + r, l = m.getWidth(); int[] sx = {0, k, l - k, l}, dx = {x0 - f, x0 + r, x1 - r, x1 + f}, dy = {y0 - f, y0 + r, y1 - r, y1 + f};
        for (int i = 0; i < 3; i++) for (int j = 0; j < 3; j++) { de.set(sx[i], sx[j], sx[i + 1], sx[j + 1]); para.set(dx[i], dy[j], dx[i + 1], dy[j + 1]); if (!de.isEmpty() && !para.isEmpty()) c.drawBitmap(m, de, para, p); }
    }
    private static Bitmap molde(float d, int tipo, int cor, int r, int f, boolean grande, boolean claro) {
        String q = tipo + "." + cor + "." + r + "." + grande + "." + claro + "." + d; Bitmap m = MOLDES.get(q); if (m != null) return m;
        int l = 2 * (f + r) + 3; m = Bitmap.createBitmap(l, l, Bitmap.Config.ARGB_8888); Canvas c = new Canvas(m); Paint p = new Paint(Paint.ANTI_ALIAS_FLAG); RectF b = new RectF(f, f, l - f, l - f);
        if (tipo == BAIXO) {
            Path q1 = new Path(); q1.addRoundRect(b, r, r, Path.Direction.CW); p.setColor(cor); c.drawPath(q1, p); c.save(); c.clipPath(q1);
            Path anel = new Path(); anel.setFillType(Path.FillType.EVEN_ODD); anel.addRect(-40 * d, -40 * d, l + 40 * d, l + 40 * d, Path.Direction.CW); anel.addRoundRect(b, r, r, Path.Direction.CW); p.setColor(cor);
            p.setShadowLayer(4 * d, -1.5f * d, -1.5f * d, claro ? 0xE6FFFFFF : 0x1FFFFFFF); c.drawPath(anel, p); p.setShadowLayer(5 * d, 2 * d, 2.5f * d, claro ? 0x59707C90 : 0xB3000000); c.drawPath(anel, p); c.restore();
            p.clearShadowLayer(); p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(Math.max(1, .7f * d)); p.setShader(new LinearGradient(0, 0, l, l, claro ? 0x33707C90 : 0x66000000, claro ? 0xCCFFFFFF : 0x1AFFFFFF, Shader.TileMode.CLAMP)); b.inset(.35f * d, .35f * d); c.drawRoundRect(b, r, r, p);
        } else {
            float s = grande ? 1.7f : 1; p.setColor(cor); if (tipo != PECA) { p.setShadowLayer(6 * s * d, -3 * s * d, -3 * s * d, claro ? 0xD9FFFFFF : 0x0DFFFFFF); c.drawRoundRect(b, r, r, p); } p.setShadowLayer(6.5f * s * d, 3 * s * d, 4 * s * d, tipo == FORTE ? claro ? 0x66C2481A : 0x80000000 : claro ? tipo == PECA ? 0x73505A6E : 0x4D8792A6 : 0x99000000); c.drawRoundRect(b, r, r, p); p.clearShadowLayer(); c.drawRoundRect(b, r, r, p);
            p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(Math.max(1, d)); p.setShader(new LinearGradient(0, f, l * .3f, l - f, tipo == FORTE ? 0x59FFFFFF : claro ? 0xFFFFFFFF : 0x24FFFFFF, 0x00FFFFFF, Shader.TileMode.CLAMP)); b.inset(.5f * d, .5f * d); c.drawRoundRect(b, r, r, p);
        }
        MOLDES.put(q, m); return m;
    }
    @Override public boolean isStateful() { return carrega || ponto; }
    @Override protected boolean onStateChange(int[] s) { boolean n = false; for (int x : s) if (carrega && x == android.R.attr.state_pressed || ponto && x == android.R.attr.state_selected) n = true; if (n == dentro) return false; dentro = n; invalidateSelf(); return true; }
    @Override public void getOutline(Outline o) { o.setRoundRect(getBounds(), raio * d); o.setAlpha(0); }
    @Override public void setAlpha(int a) { alfa = a; p.setAlpha(a); t.setAlpha(a); invalidateSelf(); }
    @Override public int getAlpha() { return alfa; }
    @Override public void setColorFilter(ColorFilter f) { p.setColorFilter(f); }
    @Override public int getOpacity() { return PixelFormat.TRANSLUCENT; }
}
