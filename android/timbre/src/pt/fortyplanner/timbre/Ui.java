package pt.fortyplanner.timbre;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.content.res.ColorStateList;
import android.view.Gravity;
import android.view.HapticFeedbackConstants;
import android.view.View;
import android.view.ViewGroup;
import android.view.animation.PathInterpolator;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

import java.util.Locale;
import java.util.function.Consumer;

/** As peças do ecrã, iguais em toda a aplicação. */
final class Ui {
    static final int LARANJA = 0xFFF26B2B;
    /** As cores do tema em uso: a de realce, a das letras, a das letras secundárias, e os fundos. */
    static int AZUL, BRANCO, SUAVE, CARTAO, CAMPO, FUNDO, SOBRE; static boolean claro;
    static { cores(false); }
    private static void cores(boolean c) { claro = c; AZUL = c ? LARANJA : 0xFF8CC4FF; BRANCO = c ? 0xFF1D1F24 : 0xFFFFFFFF; SUAVE = c ? 0xFF555A66 : 0xFFB4BFCE; CARTAO = c ? 0xFFF3F4F8 : 0xFF0E131C; CAMPO = c ? 0xFFDDE0E8 : 0xFF1B2330; FUNDO = c ? 0xFFE6E8EE : 0xFF030509; SOBRE = c ? 0xFF14161B : 0xFF04121F; }
    static void tema(android.app.Activity a, boolean c) { cores(c); a.getWindow().setBackgroundDrawable(new android.graphics.drawable.ColorDrawable(FUNDO)); int b = android.view.WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | android.view.WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS; a.getWindow().getDecorView().getWindowInsetsController().setSystemBarsAppearance(c ? b : 0, b); }
    /** As etiquetas pequenas do tema claro: letra de máquina, maiúsculas e espaçadas. */
    static TextView etiqueta(Context c, String s) { TextView t = texto(c, s, 12, 400, SUAVE); t.setTypeface(android.graphics.Typeface.MONOSPACE); t.setLetterSpacing(.12f); t.setAllCaps(true); return t; }
    static final Locale PT = Locale.forLanguageTag("pt-PT");
    static final PathInterpolator MOLA = new PathInterpolator(.2f, .9f, .2f, 1);
    static int dp(Context c, float x) { return Math.round(x * c.getResources().getDisplayMetrics().density); }

    private static final android.util.SparseArray<android.graphics.Typeface> LETRAS = new android.util.SparseArray<>();
    /** A letra com o peso pedido. Prepará-la demora, por isso cada peso só se prepara uma vez. */
    static android.graphics.Typeface letra(Context c, int peso) {
        android.graphics.Typeface t = LETRAS.get(peso); if (t != null) return t;
        android.graphics.Paint p = new android.graphics.Paint(); p.setTypeface(c.getResources().getFont(R.font.letra)); p.setFontVariationSettings("'wght' " + peso); LETRAS.put(peso, p.getTypeface()); return p.getTypeface();
    }
    /** A letra dos títulos: a mesma, mais estreita. */
    static android.graphics.Typeface estreita(Context c, int peso) { android.graphics.Typeface t = LETRAS.get(-peso); if (t != null) return t; android.graphics.Paint p = new android.graphics.Paint(); p.setTypeface(c.getResources().getFont(R.font.letra)); p.setFontVariationSettings("'wght' " + peso + ", 'wdth' 82"); LETRAS.put(-peso, p.getTypeface()); return p.getTypeface(); }
    static TextView texto(Context c, CharSequence s, float sp, int peso, int cor) {
        TextView t = new TextView(c); t.setText(s); t.setTextSize(sp); t.setTextColor(cor); t.setTypeface(letra(c, peso));
        t.setLineSpacing(0, 1.12f); t.setIncludeFontPadding(false); t.setBreakStrategy(android.graphics.text.LineBreaker.BREAK_STRATEGY_BALANCED); return t;
    }
    static GradientDrawable forma(Context c, int cor, float raio) { GradientDrawable g = new GradientDrawable(); g.setColor(cor); g.setCornerRadius(dp(c, raio)); return g; }
    static Drawable toque(Context c, int cor, float raio) { return new RippleDrawable(ColorStateList.valueOf(claro ? 0x1F1D1F24 : 0x33FFFFFF), cor == 0 ? null : forma(c, cor, raio), forma(c, 0xFFFFFFFF, raio)); }
    static LinearLayout coluna(Context c) { LinearLayout l = new LinearLayout(c); l.setOrientation(LinearLayout.VERTICAL); return l; }
    static LinearLayout fila(Context c) { LinearLayout l = new LinearLayout(c); l.setGravity(Gravity.CENTER_VERTICAL); return l; }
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
        boolean ligado; private float k; private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG); private android.animation.ValueAnimator a;
        Interruptor(Context c, boolean l) { super(c); ligado = l; k = l ? 1 : 0; setLayoutParams(lp(dp(c, 52), dp(c, 32))); }
        void poe(boolean l) { ligado = l; if (a != null) a.cancel(); a = android.animation.ValueAnimator.ofFloat(k, l ? 1 : 0); a.setDuration(260); a.setInterpolator(MOLA); a.addUpdateListener(x -> { k = (float) x.getAnimatedValue(); invalidate(); }); a.start(); }
        @Override protected void onDraw(Canvas c) {
            float w = getWidth(), h = getHeight(), r = h / 2; p.setColor(mistura(claro ? 0xFFC3C8D4 : 0xFF2C3646, AZUL, k)); c.drawRoundRect(0, 0, w, h, r, r, p);
            p.setColor(claro ? 0xFFFFFFFF : mistura(0xFFD5DDE8, 0xFF04121F, k)); c.drawCircle(r + (w - h) * k, r, r * .72f, p);
        }
    }
    static int mistura(int a, int b, float k) { return (int) new android.animation.ArgbEvaluator().evaluate(k, a, b); }

}
