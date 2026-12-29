package pt.fortyplanner.plateia;

import android.annotation.SuppressLint;
import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.content.res.ColorStateList;
import android.view.Gravity;
import android.view.HapticFeedbackConstants;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.accessibility.AccessibilityNodeInfo;
import android.view.animation.PathInterpolator;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

import java.util.Locale;
import java.util.function.Consumer;
import java.util.function.IntConsumer;

/** As peças do ecrã, iguais em toda a aplicação. */
final class Ui {
    /** As cores do tema: a de destaque, a das letras, a das explicações, a dos cartões, a dos campos, a do fundo, a das letras em cima do destaque e a das folhas do leitor. */
    static int AZUL, BRANCO, SUAVE, CARTAO, CAMPO, FUNDO, SOBRE, FOLHA; static boolean relevo, claro;
    static { cores(false, false); }
    static boolean emRelevo(Gosto g) { return g.p.getInt("tema", 0) == 0; }
    /** O painel usa o tema tal como é; por cima do filme, o «Relevo» veste-se de grafite, para não encandear às escuras. */
    static void cores(boolean r, boolean c) {
        relevo = r; claro = c; int[] q = !r ? new int[]{0xFF7CC8FF, 0xFFFFFFFF, 0xFFA9B5C6, 0xFF10151E, 0xFF1C2431, 0xFF04060A, 0xFF04121F, 0xFA0C111A} : c ? new int[]{0xFFEA5A1F, 0xFF1E2126, 0xFF565C67, 0xFFECEEF2, 0xFFE6E8ED, 0xFFE9EBEF, 0xFFFFFFFF, 0xFFE9EBEF} : new int[]{0xFFFF7A3D, 0xFFF6F7F9, 0xFFAEB3BC, 0xFF222429, 0xFF26282E, 0xFF17181B, 0xFF17181B, 0xFC1D1F23};
        AZUL = q[0]; BRANCO = q[1]; SUAVE = q[2]; CARTAO = q[3]; CAMPO = q[4]; FUNDO = q[5]; SOBRE = q[6]; FOLHA = q[7];
    }
    static final Locale PT = Locale.forLanguageTag("pt-PT");
    static final PathInterpolator MOLA = new PathInterpolator(.2f, .9f, .2f, 1);
    static int dp(Context c, float x) { return Math.round(x * c.getResources().getDisplayMetrics().density); }

    private static final android.util.SparseArray<android.graphics.Typeface> LETRAS = new android.util.SparseArray<>();
    /** A letra com o peso pedido. Prepará-la demora, por isso cada peso só se prepara uma vez. */
    static android.graphics.Typeface letra(Context c, int peso) {
        android.graphics.Typeface t = LETRAS.get(peso); if (t != null) return t;
        android.graphics.Paint p = new android.graphics.Paint(); p.setTypeface(c.getResources().getFont(R.font.letra)); p.setFontVariationSettings("'wght' " + peso); LETRAS.put(peso, p.getTypeface()); return p.getTypeface();
    }
    static TextView texto(Context c, CharSequence s, float sp, int peso, int cor) {
        TextView t = new TextView(c); t.setText(s); t.setTextSize(sp); t.setTextColor(cor); t.setTypeface(letra(c, peso));
        t.setLineSpacing(0, 1.12f); t.setIncludeFontPadding(false); t.setBreakStrategy(android.graphics.text.LineBreaker.BREAK_STRATEGY_BALANCED); return t;
    }
    static Drawable forma(Context c, int cor, float raio) { return relevo && cor == CARTAO ? new Relevo(c, Relevo.ALTO, cor, raio, false, false) : relevo && cor == CAMPO ? new Relevo(c, Relevo.BAIXO, claro ? 0xFFDFE2E8 : 0xFF191B1F, raio, false, false) : lisa(c, cor, raio); }
    static GradientDrawable lisa(Context c, int cor, float raio) { GradientDrawable g = new GradientDrawable(); g.setColor(cor); g.setCornerRadius(dp(c, raio)); return g; }
    static Drawable toque(Context c, int cor, float raio) { if (relevo && (cor == CAMPO || cor == AZUL)) return new Relevo(c, cor == AZUL ? Relevo.FORTE : Relevo.ALTO, cor == AZUL && claro ? 0xFFD24A12 : cor, raio, true, false); return new RippleDrawable(ColorStateList.valueOf(claro ? 0x1F1E2126 : 0x33FFFFFF), cor == 0 ? null : forma(c, cor, raio), forma(c, 0xFFFFFFFF, raio)); }
    static LinearLayout coluna(Context c) { LinearLayout l = new LinearLayout(c); solta(l); l.setOrientation(LinearLayout.VERTICAL); return l; }
    /** As sombras do relevo passam um pouco para fora das peças. */
    static void solta(ViewGroup v) { if (relevo) { v.setClipChildren(false); v.setClipToPadding(false); } }
    static LinearLayout fila(Context c) { LinearLayout l = new LinearLayout(c); solta(l); l.setGravity(Gravity.CENTER_VERTICAL); return l; }
    static LinearLayout.LayoutParams lp(int w, int h) { return new LinearLayout.LayoutParams(w, h); }
    static LinearLayout.LayoutParams todo(Context c, float cima) { LinearLayout.LayoutParams l = lp(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT); l.topMargin = dp(c, cima); return l; }

    static ImageView icone(Context c, int r, int cor, float lado) { ImageView i = new ImageView(c); i.setImageResource(r); i.setColorFilter(cor); i.setLayoutParams(lp(dp(c, lado), dp(c, lado))); return i; }
    static ImageView botaoRedondo(Context c, int r, String nome, float lado, float folga, View.OnClickListener o) {
        ImageView i = icone(c, r, BRANCO, lado); int f = dp(c, folga); i.setPadding(f, f, f, f); i.setBackground(toque(c, 0, lado / 2)); i.setContentDescription(nome); i.setOnClickListener(o); return i;
    }
    static TextView botao(Context c, String s, boolean forte, Runnable o) {
        TextView t = texto(c, s, 16, 600, forte ? SOBRE : BRANCO); t.setGravity(Gravity.CENTER); t.setBackground(toque(c, forte ? AZUL : CAMPO, 16)); int v = dp(c, 15), h = dp(c, 18); t.setPadding(h, v, h, v); t.setOnClickListener(x -> o.run()); return t;
    }
    /** Título, explicação e, à direita, um interruptor ou outra peça. */
    static LinearLayout linha(Context c, int icone, CharSequence titulo, CharSequence sub, View direita) {
        LinearLayout l = fila(c); l.setMinimumHeight(dp(c, 56));
        if (icone != 0) { ImageView i = icone(c, icone, AZUL, 26); ((LinearLayout.LayoutParams) i.getLayoutParams()).rightMargin = dp(c, 16); l.addView(i); }
        LinearLayout m = coluna(c); m.addView(texto(c, titulo, 17, 600, BRANCO)); if (sub != null) { TextView s = texto(c, sub, 14, 400, SUAVE); s.setTag("sub"); m.addView(s, todo(c, 5)); }
        l.addView(m, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
        if (direita != null) { LinearLayout.LayoutParams p = direita.getLayoutParams() instanceof LinearLayout.LayoutParams ? (LinearLayout.LayoutParams) direita.getLayoutParams() : lp(-2, -2); p.leftMargin = dp(c, 16); l.addView(direita, p); }
        return l;
    }
    static LinearLayout comInterruptor(Context c, int icone, String titulo, String sub, boolean ligado, Consumer<Boolean> o) {
        Interruptor i = new Interruptor(c, ligado); LinearLayout l = linha(c, icone, titulo, sub, i);
        i.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
        l.setOnClickListener(v -> { i.poe(!i.ligado); v.setStateDescription(i.ligado ? "Ligado" : "Desligado"); v.performHapticFeedback(HapticFeedbackConstants.CONFIRM); o.accept(i.ligado); });
        l.setStateDescription(ligado ? "Ligado" : "Desligado"); return l;
    }

    static final class Interruptor extends View {
        boolean ligado; private float k; private final boolean rel = relevo, cla = claro; private final int forte = AZUL, peca = claro ? 0xFFF3F4F7 : 0xFF34373E; private final android.graphics.Rect r1 = new android.graphics.Rect(), r2 = new android.graphics.Rect(); private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG); private android.animation.ValueAnimator a;
        Interruptor(Context c, boolean l) { super(c); ligado = l; k = l ? 1 : 0; setLayoutParams(lp(dp(c, 52), dp(c, 32))); }
        void poe(boolean l) { ligado = l; if (a != null) a.cancel(); a = android.animation.ValueAnimator.ofFloat(k, l ? 1 : 0); a.setDuration(260); a.setInterpolator(MOLA); a.addUpdateListener(x -> { k = (float) x.getAnimatedValue(); invalidate(); }); a.start(); }
        @Override protected void onDraw(Canvas c) {
            float w = getWidth(), h = getHeight(), r = h / 2; if (rel) { calha(c, 0, 0, w, h, r + (w - h) * k + r, k, forte, cla, p, r1, r2); float d = getResources().getDisplayMetrics().density, m = 3 * d, x = m + (w - h) * k; botaozinho(c, x, m, x + h - 2 * m, h - m, d, peca, cla, mistura(cla ? 0xFFA3A9B4 : 0xFF7B818C, forte, k), p, r1, r2); return; } p.setColor(mistura(0xFF2C3646, AZUL, k)); c.drawRoundRect(0, 0, w, h, r, r, p);
            p.setColor(mistura(0xFFD5DDE8, 0xFF04121F, k)); c.drawCircle(r + (w - h) * k, r, r * .72f, p);
        }
    }
    /** A calha afundada, cheia de laranja até «ate». */
    static void calha(Canvas c, float x0, float y0, float x1, float y1, float ate, float forca, int cor, boolean claro, Paint p, android.graphics.Rect a, android.graphics.Rect b) {
        float d = android.content.res.Resources.getSystem().getDisplayMetrics().density, h = y1 - y0; p.setColor(0xFF000000); Relevo.pinta(c, Math.round(x0), Math.round(y0), Math.round(x1), Math.round(y1), d, Relevo.BAIXO, claro ? 0xFFDFE2E8 : 0xFF191B1F, h / 2 / d, claro, p, a, b); if (forca <= 0) return;
        float m = 2 * d; p.setShader(new android.graphics.LinearGradient(x0, 0, Math.max(x0 + 1, ate), 0, cor == 0xFFD24A12 ? 0xFFE8622C : 0xFFFF9A66, cor, android.graphics.Shader.TileMode.CLAMP)); p.setAlpha(Math.round(255 * Math.min(1, forca * 1.5f))); c.drawRoundRect(x0 + m, y0 + m, Math.max(x0 + h - m, ate - m), y1 - m, h / 2 - m, h / 2 - m, p); p.setShader(null); p.setAlpha(255);
    }
    /** A peça que se arrasta: sai do painel e tem um traço no meio. */
    static void botaozinho(Canvas c, float x0, float y0, float x1, float y1, float d, int cor, boolean claro, int traco, Paint p, android.graphics.Rect a, android.graphics.Rect b) {
        p.setColor(0xFF000000); Relevo.pinta(c, Math.round(x0), Math.round(y0), Math.round(x1), Math.round(y1), d, Relevo.PECA, cor, (y1 - y0) / 2 / d, claro, p, a, b); float x = (x0 + x1) / 2, y = (y0 + y1) / 2, l = Math.min(8 * d, (x1 - x0) * .2f); p.setColor(traco); c.drawRoundRect(x - l, y - 1.4f * d, x + l, y + 1.4f * d, 1.4f * d, 1.4f * d, p);
    }
    static int mistura(int a, int b, float k) { return (int) new android.animation.ArgbEvaluator().evaluate(k, a, b); }

    /** Duas a quatro escolhas lado a lado. */
    static LinearLayout escolha(Context c, String[] nomes, int qual, IntConsumer o) {
        LinearLayout l = fila(c); if (!relevo) l.setBackground(forma(c, CAMPO, 16)); int m = dp(c, relevo ? 0 : 4); l.setPadding(m, m, m, m); TextView[] t = new TextView[nomes.length];
        for (int i = 0; i < nomes.length; i++) {
            int k = i; t[i] = texto(c, nomes[i], 15, 600, BRANCO); t[i].setGravity(Gravity.CENTER); t[i].setPadding(relevo ? dp(c, 6) : 0, dp(c, 13), relevo ? dp(c, 20) : 0, dp(c, 13)); LinearLayout.LayoutParams q = new LinearLayout.LayoutParams(0, -2, 1); if (relevo && i > 0) q.leftMargin = dp(c, 10); if (relevo) { t[i].setBackground(new Relevo(c, Relevo.ALTO, CARTAO, 16, true, true)); t[i].setSingleLine(true); t[i].setAutoSizeTextTypeUniformWithConfiguration(10, 15, 1, android.util.TypedValue.COMPLEX_UNIT_SP); } l.addView(t[i], q);
            t[i].setOnClickListener(v -> { v.performHapticFeedback(HapticFeedbackConstants.CONFIRM); marca(c, t, k); o.accept(k); });
        }
        marca(c, t, qual); return l;
    }
    private static void marca(Context c, TextView[] t, int q) { for (int i = 0; i < t.length; i++) { boolean s = i == q; if (relevo) { t[i].setTextColor(s ? BRANCO : SUAVE); t[i].setSelected(s); continue; } t[i].setBackground(toque(c, s ? AZUL : 0, 12)); t[i].setTextColor(s ? 0xFF04121F : SUAVE); t[i].setSelected(s); } }

    interface Diz { String diz(float v); }
    /** Nome à esquerda, valor à direita, e a régua por baixo. */
    static LinearLayout regua(Context c, String nome, float min, float max, float passo, float v, Diz d, Consumer<Float> o) {
        LinearLayout l = coluna(c), f = fila(c); TextView n = texto(c, nome, 15, 500, BRANCO), q = texto(c, d.diz(v), 15, 600, claro ? BRANCO : AZUL);
        f.addView(n, new LinearLayout.LayoutParams(0, -2, 1)); f.addView(q); l.addView(f);
        Regua r = new Regua(c, (v - min) / (max - min)); r.rel = relevo; r.setContentDescription(nome); r.setStateDescription(d.diz(v)); float[] tem = {v};
        r.ouve = (k, fim) -> { float x = min + Math.round(k * (max - min) / passo) * passo; if (x != tem[0]) { tem[0] = x; q.setText(d.diz(x)); r.setStateDescription(d.diz(x)); o.accept(x); } return (x - min) / (max - min); };
        l.addView(r, lp(-1, dp(c, 40))); return l;
    }
    interface Mexeu { float mexeu(float k, boolean fim); }
    static final class Regua extends View {
        float k, cheio; Mexeu ouve; boolean mexe, rel; private final boolean cla = claro; private final int forte = AZUL, branco = 0xFFFFFFFF, peca = claro ? 0xFFF3F4F7 : 0xFF34373E; private final android.graphics.Rect r1 = new android.graphics.Rect(), r2 = new android.graphics.Rect(); private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG); private float x0; private final float d;
        Regua(Context c, float k) { super(c); this.k = k; d = c.getResources().getDisplayMetrics().density; setFocusable(true); }
        @Override protected void onDraw(Canvas c) {
            if (rel) { float w = getWidth(), y = getHeight() / 2f, x = 10 * d + (w - 20 * d) * k, m = 17 * d, x0 = Math.max(0, Math.min(w - 2 * m, x - m)); calha(c, 0, y - 10 * d, w, y + 10 * d, x0 + m, 1, forte, cla, p, r1, r2); p.setColor(cla ? 0x40404A5C : 0x40FFFFFF); for (int i = 1; i < 20; i++) { float t = 10 * d + (w - 20 * d) * i / 20; if (t > x0 + 2 * m + 3 * d) c.drawRect(t - .5f * d, y - (i % 5 == 0 ? 5 : 3) * d, t + .5f * d, y + (i % 5 == 0 ? 5 : 3) * d, p); } botaozinho(c, x0, y - 13 * d, x0 + 2 * m, y + 13 * d, d, peca, cla, forte, p, r1, r2); return; }
            float r = 10 * d, w = getWidth() - 2 * r, y = getHeight() / 2f, h = (mexe ? 4 : 3) * d;
            p.setColor(0x40FFFFFF); c.drawRoundRect(0, y - h, getWidth(), y + h, h, h, p); if (cheio > 0) c.drawRoundRect(0, y - h, getWidth() * Math.min(1, cheio), y + h, h, h, p);
            p.setColor(forte); c.drawRoundRect(0, y - h, r + w * k, y + h, h, h, p); p.setColor(branco); c.drawCircle(r + w * k, y, (mexe ? 11 : 9) * d, p);
        }
        @SuppressLint("ClickableViewAccessibility") @Override public boolean onTouchEvent(MotionEvent e) {
            switch (e.getActionMasked()) {
                case MotionEvent.ACTION_DOWN: x0 = e.getX(); mexe = false; if (getParent() != null && Math.abs(e.getX() - 10 * d - k * (getWidth() - 20 * d)) < 28 * d) { mexe = true; getParent().requestDisallowInterceptTouchEvent(true); invalidate(); } return true;
                case MotionEvent.ACTION_MOVE: if (!mexe && Math.abs(e.getX() - x0) > 8 * d) { mexe = true; getParent().requestDisallowInterceptTouchEvent(true); } if (mexe) vai(e.getX(), false); return true;
                case MotionEvent.ACTION_UP: vai(e.getX(), true); mexe = false; invalidate(); return true;
                case MotionEvent.ACTION_CANCEL: if (mexe) { mexe = false; if (ouve != null) k = ouve.mexeu(k, true); } invalidate(); return true;
                default: return true;
            }
        }
        private void vai(float x, boolean fim) { float n = Math.max(0, Math.min(1, (x - 10 * d) / (getWidth() - 20 * d))); k = ouve == null ? n : ouve.mexeu(n, fim); invalidate(); }
        void passo(float q) { float n = Math.max(0, Math.min(1, k + q)); k = ouve == null ? n : ouve.mexeu(n, true); invalidate(); }
        @Override public void onInitializeAccessibilityNodeInfo(AccessibilityNodeInfo i) { super.onInitializeAccessibilityNodeInfo(i); i.setClassName("android.widget.SeekBar"); i.addAction(AccessibilityNodeInfo.AccessibilityAction.ACTION_SCROLL_FORWARD); i.addAction(AccessibilityNodeInfo.AccessibilityAction.ACTION_SCROLL_BACKWARD); }
        @Override public boolean performAccessibilityAction(int a, android.os.Bundle b) { if (a == AccessibilityNodeInfo.ACTION_SCROLL_FORWARD || a == AccessibilityNodeInfo.ACTION_SCROLL_BACKWARD) { passo(a == AccessibilityNodeInfo.ACTION_SCROLL_FORWARD ? .1f : -.1f); return true; } return super.performAccessibilityAction(a, b); }
    }
    /** O modo, numa calha grande: arrasta-se ou toca-se no sítio. */
    static final class Deslize extends View {
        private final String[] nomes; private final IntConsumer ouve; private int qual; private float k, x0; private boolean mexe; private final float d; private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG), m = new Paint(Paint.ANTI_ALIAS_FLAG); private final android.graphics.Rect r1 = new android.graphics.Rect(), r2 = new android.graphics.Rect(); private android.animation.ValueAnimator a;
        Deslize(Context c, String[] nomes, int qual, IntConsumer o) { super(c); this.nomes = nomes; this.qual = qual; ouve = o; k = qual / (nomes.length - 1f); d = c.getResources().getDisplayMetrics().density; m.setTypeface(c.getResources().getFont(R.font.mono)); m.setLetterSpacing(.06f); m.setTextSize(12.5f * d); m.setColor(0xFFFFFFFF); m.setFakeBoldText(true); setFocusable(true); setContentDescription("Modo"); setStateDescription(nomes[qual]); }
        private float min() { return 112 * d; } private float peca() { return 58 * d; } private float x(float k) { return min() + (getWidth() - min() - peca() - 3 * d) * k; }
        @Override protected void onDraw(Canvas c) {
            float w = getWidth(), h = getHeight(), x = x(k); calha(c, 0, 0, w, h, x + peca() / 2, 1, 0xFFD24A12, true, p, r1, r2); p.setColor(0x4D404A5C); for (float t = x + peca() + 9 * d, i = 0; t < w - 16 * d; t += 7 * d, i++) { float q = (i % 5 == 4 ? 7 : 4) * d; c.drawRect(t, h / 2 - q, t + d, h / 2 + q, p); }
            c.drawText(nomes[qual].toUpperCase(PT), 18 * d, h / 2 + 4.5f * d, m); botaozinho(c, x, 3 * d, x + peca(), h - 3 * d, d, 0xFFF3F4F7, true, 0xFFEA5A1F, p, r1, r2);
        }
        @SuppressLint("ClickableViewAccessibility") @Override public boolean onTouchEvent(MotionEvent e) {
            switch (e.getActionMasked()) {
                case MotionEvent.ACTION_DOWN: x0 = e.getX(); mexe = false; return true;
                case MotionEvent.ACTION_MOVE: if (!mexe && Math.abs(e.getX() - x0) > 8 * d) { mexe = true; getParent().requestDisallowInterceptTouchEvent(true); if (a != null) a.cancel(); } if (mexe) { k = perto(e.getX()); int q = Math.round(k * (nomes.length - 1)); if (q != qual) { qual = q; performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK); } invalidate(); } return true;
                case MotionEvent.ACTION_UP: escolhe(Math.round((mexe ? k : perto(e.getX())) * (nomes.length - 1))); return true;
                case MotionEvent.ACTION_CANCEL: escolhe(qual); return true;
                default: return true;
            }
        }
        private float perto(float x) { return Math.max(0, Math.min(1, (x - min() - peca() / 2) / (getWidth() - min() - peca() - 3 * d))); }
        private void escolhe(int q) { qual = q; mexe = false; setStateDescription(nomes[q]); performHapticFeedback(HapticFeedbackConstants.CONFIRM); ouve.accept(q); if (a != null) a.cancel(); a = android.animation.ValueAnimator.ofFloat(k, q / (nomes.length - 1f)); a.setDuration(380); a.setInterpolator(MOLA); a.addUpdateListener(x -> { k = (float) x.getAnimatedValue(); invalidate(); }); a.start(); }
        @Override public void onInitializeAccessibilityNodeInfo(AccessibilityNodeInfo i) { super.onInitializeAccessibilityNodeInfo(i); i.setClassName("android.widget.SeekBar"); i.addAction(AccessibilityNodeInfo.AccessibilityAction.ACTION_SCROLL_FORWARD); i.addAction(AccessibilityNodeInfo.AccessibilityAction.ACTION_SCROLL_BACKWARD); }
        @Override public boolean performAccessibilityAction(int q, android.os.Bundle b) { int n = q == AccessibilityNodeInfo.ACTION_SCROLL_FORWARD ? qual + 1 : q == AccessibilityNodeInfo.ACTION_SCROLL_BACKWARD ? qual - 1 : -9; if (n == -9) return super.performAccessibilityAction(q, b); if (n >= 0 && n < nomes.length) escolhe(n); return true; }
    }
    static String por100(float v) { return v < .005f ? "Desligado" : Math.round(v * 100) + "%"; }
    static String horas(long ms) { long s = Math.max(0, ms) / 1000; return s >= 3600 ? String.format(PT, "%d:%02d:%02d", s / 3600, s / 60 % 60, s % 60) : String.format(PT, "%d:%02d", s / 60, s % 60); }
}
