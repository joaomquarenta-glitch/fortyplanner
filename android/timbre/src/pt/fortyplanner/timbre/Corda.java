package pt.fortyplanner.timbre;

import android.annotation.SuppressLint;
import android.content.Context;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.Shader;
import android.os.Bundle;
import android.view.HapticFeedbackConstants;
import android.view.MotionEvent;
import android.view.View;
import android.view.accessibility.AccessibilityNodeInfo;

import java.util.function.Consumer;

/** Um ajuste em forma de corda: vibra com a parte da música que lhe toca, e a conta de vidro sobe e desce para a afinar. */
@SuppressLint("ViewConstructor") final class Corda extends View {
    final int zona; final boolean dois; float valor; int cor = Ui.AZUL; boolean viva = true; private final String nome; private final Consumer<Float> ouve; private final float d; private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG), t = new Paint(Paint.ANTI_ALIAS_FLAG); private final Path c = new Path();
    private float mostra, y0, v0, pega, balanco; private long antes, toque; private double fase; private boolean mexe; private int degrau;
    /** dois: tem meio, com menos para baixo e mais para cima. */
    Corda(Context x, String nome, int zona, boolean dois, float v, Consumer<Float> o) { super(x); this.nome = nome; this.zona = zona; this.dois = dois; ouve = o; d = getResources().getDisplayMetrics().density; mostra = valor = v; t.setTextAlign(Paint.Align.CENTER); setContentDescription(nome); setFocusable(true); diz(); }
    void poe(float v) { valor = v; diz(); invalidate(); }
    private String escrito() { int q = Math.round(valor * 10); return q == 0 ? dois ? "0" : "Desligado" : (dois && q > 0 ? "+" : dois ? "−" : "") + Math.abs(q); }
    private void segue() { if (viva && isShown()) if (Placa.lento) postInvalidateDelayed(600); else postInvalidateOnAnimation(); }
    private void diz() { setStateDescription(escrito()); }
    private float alto() { return 44 * d; }
    private float fundo() { return getHeight() - 42 * d; }
    private float y(float v) { float k = dois ? (v + 1) / 2 : v; return fundo() + (alto() - fundo()) * k; }

    /** No tema claro: uma calha com o enchimento laranja e um botão branco, e as marcas da escala a mexer com o som. */
    private void calha(Canvas g) {
        float w = getWidth(), h = getHeight(), f = 4 * d, b = 60 * d, r = h / 2 - f, k = dois ? (mostra + 1) / 2 : mostra, x = f + k * (w - 2 * f - b), sp = getResources().getDisplayMetrics().scaledDensity; String nm = nome.toUpperCase(Ui.PT);
        t.setTypeface(android.graphics.Typeface.create(android.graphics.Typeface.MONOSPACE, 600, false)); t.setTextSize(12.5f * sp); t.setLetterSpacing(.1f); t.setTextAlign(Paint.Align.LEFT); float lar = t.measureText(nm), dentro = Math.max(0, Math.min(1, (x - f - lar - 26 * d) / (14 * d))), base = h / 2 - (t.ascent() + t.descent()) / 2, fim = x + b + 12 * d;
        p.setStyle(Paint.Style.FILL); if (isEnabled()) { p.setShader(new LinearGradient(f, 0, x + b, 0, 0xFFF9955C, 0xFFEE6322, Shader.TileMode.CLAMP)); p.setAlpha(255); } else { p.setShader(null); p.setColor(0xFFB9BECA); } g.drawRoundRect(f, f, x + b - 2 * d, h - f, r, r, p); p.setShader(null);
        for (int i = 0; i <= 30; i++) { float tx = f + b / 2 + i / 30f * (w - 2 * f - b); if (tx < fim + (1 - dentro) * (lar + 12 * d) || tx > w - 16 * d) continue; boolean g5 = i % 5 == 0; float a = (g5 ? 7 : 4) * d + Ouve.zona[zona] * 6 * d * (.55f + .45f * (float) Math.sin(fase * .35 - i * .7)); p.setColor(g5 ? 0x88707684 : 0x55707684); g.drawRoundRect(tx - .7f * d, h / 2 - a, tx + .7f * d, h / 2 + a, d, d, p); }
        t.setColor(0xFFFFFFFF); t.setAlpha((int) (255 * dentro)); g.drawText(nm, f + 16 * d, base, t); t.setColor(0xFF4A4F5B); t.setAlpha((int) (255 * (1 - dentro))); g.drawText(nm, fim, base, t);
        float c = 1.5f * d * pega; p.setColor(0xFFF7F8FB); p.setShadowLayer(7 * d, -1 * d, 3 * d, 0x55434A5E); g.drawRoundRect(x - c, f - c, x + b + c, h - f + c, r + c, r + c, p); p.clearShadowLayer(); p.setShader(new LinearGradient(0, f, 0, h - f, 0xFFFFFFFF, 0xFFE9EBF1, Shader.TileMode.CLAMP)); g.drawRoundRect(x + d - c, f + d - c, x + b - d + c, h - f - d + c, r, r, p); p.setShader(null);
        float m = x + b / 2; int q = Math.round(valor * 10); if (q == 0) { p.setColor(isEnabled() ? Ui.LARANJA : 0xFF9AA0AD); g.drawRoundRect(m - 9 * d, h / 2 - 1.7f * d, m + 9 * d, h / 2 + 1.7f * d, 2 * d, 2 * d, p); } else { t.setTextAlign(Paint.Align.CENTER); t.setLetterSpacing(0); t.setTypeface(Ui.letra(getContext(), 600)); t.setTextSize(17 * sp); t.setColor(0xFF1D1F24); g.drawText(escrito(), m, h / 2 - (t.ascent() + t.descent()) / 2, t); }
    }

    @Override protected void onDraw(Canvas g) {
        long a = System.nanoTime(); float dt = antes == 0 ? .008f : Math.min(.05f, (a - antes) / 1e9f); antes = a; mostra += (valor - mostra) * (1 - (float) Math.exp(-26 * dt)); pega += ((mexe ? 1 : 0) - pega) * (1 - (float) Math.exp(-18 * dt)); balanco *= (float) Math.exp(-4.5 * dt); fase += dt * (34 + zona * 13);
        if (Ui.claro) { calha(g); segue(); return; }
        float x = getWidth() / 2f, y = y(mostra), cima = alto() - 10 * d, baixo = fundo() + 10 * d, zero = y(0), am = (Ouve.zona[zona] * (6.5f - zona) + balanco) * d; float s = (float) Math.sin(fase);
        p.setStyle(Paint.Style.STROKE); p.setStrokeCap(Paint.Cap.ROUND);
        // a conta prende a corda: de cada lado dela vibra um pedaço
        c.rewind(); c.moveTo(x, cima); float m1 = (y - cima) / (baixo - cima); c.quadTo(x + 2 * am * m1 * s, (cima + y) / 2, x, y); c.quadTo(x - 2 * am * (1 - m1) * s, (y + baixo) / 2, x, baixo);
        p.setStrokeWidth(1.4f * d); p.setShader(null); p.setColor(0x66DCE8FA); g.drawPath(c, p);
        if (am > .8f * d) { c.rewind(); c.moveTo(x, cima); c.quadTo(x - 1.6f * am * m1 * s, (cima + y) / 2, x, y); c.quadTo(x + 1.6f * am * (1 - m1) * s, (y + baixo) / 2, x, baixo); p.setColor(0x2ADCE8FA); g.drawPath(c, p); }
        if (dois) { p.setColor(0x55DCE8FA); p.setStrokeWidth(1.4f * d); g.drawLine(x - 7 * d, zero, x + 7 * d, zero, p); }
        if (Math.abs(y - zero) > 2 * d) { p.setShader(new LinearGradient(x, zero, x, y, Ui.mistura(cor & 0xFFFFFF, cor, .25f), cor, Shader.TileMode.CLAMP)); p.setStrokeWidth(3.2f * d); g.drawLine(x, zero, x, y, p); p.setShader(null); }
        p.setStyle(Paint.Style.FILL); float r = (10.5f + 3 * pega) * d; p.setColor(cor & 0xFFFFFF | 0x30000000); g.drawCircle(x, y, r + (5 + 4 * pega) * d, p); p.setColor(0xFFF4F8FF); g.drawCircle(x, y, r, p); p.setColor(cor); g.drawCircle(x, y, r * .42f, p);
        t.setTypeface(Ui.letra(getContext(), 600)); t.setTextSize(13 * getResources().getDisplayMetrics().scaledDensity); t.setColor(Math.round(valor * 10) == 0 ? Ui.SUAVE : 0xFFFFFFFF); g.drawText(escrito(), x, 18 * d, t); t.setTypeface(Ui.letra(getContext(), 500)); t.setTextSize(14 * getResources().getDisplayMetrics().scaledDensity); t.setColor(0xFFE4EBF5); g.drawText(nome, x, getHeight() - 8 * d, t);
        segue();
    }
    @SuppressLint("ClickableViewAccessibility") @Override public boolean onTouchEvent(MotionEvent e) {
        if (!isEnabled()) return false;
        switch (e.getActionMasked()) {
            case MotionEvent.ACTION_DOWN: if (e.getEventTime() - toque < 280) { muda(0, true); balanco = 7; toque = 0; return true; } toque = e.getEventTime(); y0 = Ui.claro ? -e.getX() : e.getY(); v0 = valor; mexe = true; getParent().requestDisallowInterceptTouchEvent(true); performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK); return true;
            case MotionEvent.ACTION_MOVE: if (mexe) muda(v0 + (y0 - (Ui.claro ? -e.getX() : e.getY())) / (Ui.claro ? getWidth() - 68 * d : fundo() - alto()) * (dois ? 2 : 1), false); return true;
            case MotionEvent.ACTION_UP: case MotionEvent.ACTION_CANCEL: if (mexe) balanco = 5; mexe = false; return true;
            default: return true;
        }
    }
    private void muda(float v, boolean ja) {
        v = Math.max(dois ? -1 : 0, Math.min(1, v)); if (Math.abs(v) < .045f) v = 0; int q = Math.round(v * 10); if (q != degrau || ja) { performHapticFeedback(q == 0 ? HapticFeedbackConstants.CONFIRM : HapticFeedbackConstants.CLOCK_TICK); degrau = q; } if (v != valor) { valor = v; diz(); ouve.accept(v); }
    }
    @Override public void onInitializeAccessibilityNodeInfo(AccessibilityNodeInfo i) { super.onInitializeAccessibilityNodeInfo(i); i.setClassName("android.widget.SeekBar"); i.addAction(AccessibilityNodeInfo.AccessibilityAction.ACTION_SCROLL_FORWARD); i.addAction(AccessibilityNodeInfo.AccessibilityAction.ACTION_SCROLL_BACKWARD); }
    @Override public boolean performAccessibilityAction(int a, Bundle b) { if (a == AccessibilityNodeInfo.ACTION_SCROLL_FORWARD || a == AccessibilityNodeInfo.ACTION_SCROLL_BACKWARD) { muda(valor + (a == AccessibilityNodeInfo.ACTION_SCROLL_FORWARD ? .1f : -.1f), false); return true; } return super.performAccessibilityAction(a, b); }
}
