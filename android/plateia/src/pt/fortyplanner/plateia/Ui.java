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
    static final int AZUL = 0xFF7CC8FF, BRANCO = 0xFFFFFFFF, SUAVE = 0xFFA9B5C6, CARTAO = 0xFF10151E, CAMPO = 0xFF1C2431, FUNDO = 0xFF04060A;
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
    static GradientDrawable forma(Context c, int cor, float raio) { GradientDrawable g = new GradientDrawable(); g.setColor(cor); g.setCornerRadius(dp(c, raio)); return g; }
    static Drawable toque(Context c, int cor, float raio) { return new RippleDrawable(ColorStateList.valueOf(0x33FFFFFF), cor == 0 ? null : forma(c, cor, raio), forma(c, 0xFFFFFFFF, raio)); }
    static LinearLayout coluna(Context c) { LinearLayout l = new LinearLayout(c); l.setOrientation(LinearLayout.VERTICAL); return l; }
    static LinearLayout fila(Context c) { LinearLayout l = new LinearLayout(c); l.setGravity(Gravity.CENTER_VERTICAL); return l; }
    static LinearLayout.LayoutParams lp(int w, int h) { return new LinearLayout.LayoutParams(w, h); }
    static LinearLayout.LayoutParams todo(Context c, float cima) { LinearLayout.LayoutParams l = lp(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT); l.topMargin = dp(c, cima); return l; }

    static ImageView icone(Context c, int r, int cor, float lado) { ImageView i = new ImageView(c); i.setImageResource(r); i.setColorFilter(cor); i.setLayoutParams(lp(dp(c, lado), dp(c, lado))); return i; }
    static ImageView botaoRedondo(Context c, int r, String nome, float lado, float folga, View.OnClickListener o) {
        ImageView i = icone(c, r, BRANCO, lado); int f = dp(c, folga); i.setPadding(f, f, f, f); i.setBackground(toque(c, 0, lado / 2)); i.setContentDescription(nome); i.setOnClickListener(o); return i;
    }
    static TextView botao(Context c, String s, boolean forte, Runnable o) {
        TextView t = texto(c, s, 16, 600, forte ? 0xFF04121F : BRANCO); t.setGravity(Gravity.CENTER); t.setBackground(toque(c, forte ? AZUL : CAMPO, 16)); int v = dp(c, 15), h = dp(c, 18); t.setPadding(h, v, h, v); t.setOnClickListener(x -> o.run()); return t;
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
        boolean ligado; private float k; private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG); private android.animation.ValueAnimator a;
        Interruptor(Context c, boolean l) { super(c); ligado = l; k = l ? 1 : 0; setLayoutParams(lp(dp(c, 52), dp(c, 32))); }
        void poe(boolean l) { ligado = l; if (a != null) a.cancel(); a = android.animation.ValueAnimator.ofFloat(k, l ? 1 : 0); a.setDuration(260); a.setInterpolator(MOLA); a.addUpdateListener(x -> { k = (float) x.getAnimatedValue(); invalidate(); }); a.start(); }
        @Override protected void onDraw(Canvas c) {
            float w = getWidth(), h = getHeight(), r = h / 2; p.setColor(mistura(0xFF2C3646, AZUL, k)); c.drawRoundRect(0, 0, w, h, r, r, p);
            p.setColor(mistura(0xFFD5DDE8, 0xFF04121F, k)); c.drawCircle(r + (w - h) * k, r, r * .72f, p);
        }
    }
    static int mistura(int a, int b, float k) { return (int) new android.animation.ArgbEvaluator().evaluate(k, a, b); }

    /** Duas a quatro escolhas lado a lado. */
    static LinearLayout escolha(Context c, String[] nomes, int qual, IntConsumer o) {
        LinearLayout l = fila(c); l.setBackground(forma(c, CAMPO, 16)); int m = dp(c, 4); l.setPadding(m, m, m, m); TextView[] t = new TextView[nomes.length];
        for (int i = 0; i < nomes.length; i++) {
            int k = i; t[i] = texto(c, nomes[i], 15, 600, BRANCO); t[i].setGravity(Gravity.CENTER); t[i].setPadding(0, dp(c, 13), 0, dp(c, 13)); l.addView(t[i], new LinearLayout.LayoutParams(0, -2, 1));
            t[i].setOnClickListener(v -> { v.performHapticFeedback(HapticFeedbackConstants.CONFIRM); marca(c, t, k); o.accept(k); });
        }
        marca(c, t, qual); return l;
    }
    private static void marca(Context c, TextView[] t, int q) { for (int i = 0; i < t.length; i++) { boolean s = i == q; t[i].setBackground(toque(c, s ? AZUL : 0, 12)); t[i].setTextColor(s ? 0xFF04121F : SUAVE); t[i].setSelected(s); } }

    interface Diz { String diz(float v); }
    /** Nome à esquerda, valor à direita, e a régua por baixo. */
    static LinearLayout regua(Context c, String nome, float min, float max, float passo, float v, Diz d, Consumer<Float> o) {
        LinearLayout l = coluna(c), f = fila(c); TextView n = texto(c, nome, 15, 500, BRANCO), q = texto(c, d.diz(v), 15, 600, AZUL);
        f.addView(n, new LinearLayout.LayoutParams(0, -2, 1)); f.addView(q); l.addView(f);
        Regua r = new Regua(c, (v - min) / (max - min)); r.setContentDescription(nome); r.setStateDescription(d.diz(v)); float[] tem = {v};
        r.ouve = (k, fim) -> { float x = min + Math.round(k * (max - min) / passo) * passo; if (x != tem[0]) { tem[0] = x; q.setText(d.diz(x)); r.setStateDescription(d.diz(x)); o.accept(x); } return (x - min) / (max - min); };
        l.addView(r, lp(-1, dp(c, 40))); return l;
    }
    interface Mexeu { float mexeu(float k, boolean fim); }
    static final class Regua extends View {
        float k, cheio; Mexeu ouve; boolean mexe; private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG); private float x0; private final float d;
        Regua(Context c, float k) { super(c); this.k = k; d = c.getResources().getDisplayMetrics().density; setFocusable(true); }
        @Override protected void onDraw(Canvas c) {
            float r = 10 * d, w = getWidth() - 2 * r, y = getHeight() / 2f, h = (mexe ? 4 : 3) * d;
            p.setColor(0x40FFFFFF); c.drawRoundRect(0, y - h, getWidth(), y + h, h, h, p); if (cheio > 0) c.drawRoundRect(0, y - h, getWidth() * Math.min(1, cheio), y + h, h, h, p);
            p.setColor(AZUL); c.drawRoundRect(0, y - h, r + w * k, y + h, h, h, p); p.setColor(BRANCO); c.drawCircle(r + w * k, y, (mexe ? 11 : 9) * d, p);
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
    static String por100(float v) { return v < .005f ? "Desligado" : Math.round(v * 100) + "%"; }
    static String horas(long ms) { long s = Math.max(0, ms) / 1000; return s >= 3600 ? String.format(PT, "%d:%02d:%02d", s / 3600, s / 60 % 60, s % 60) : String.format(PT, "%d:%02d", s / 60, s % 60); }
}
