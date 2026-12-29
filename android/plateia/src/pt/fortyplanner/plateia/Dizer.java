package pt.fortyplanner.plateia;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.text.Layout;
import android.text.StaticLayout;
import android.text.TextPaint;
import android.view.View;

/** As legendas: letra larga e limpa, com um contorno fino e uma sombra macia, para se lerem tanto na neve como na noite. */
final class Dizer extends View {
    private final TextPaint p = new TextPaint(Paint.ANTI_ALIAS_FLAG | Paint.SUBPIXEL_TEXT_FLAG); private CharSequence s = ""; private StaticLayout l; private int tapado; private float tamanho = .06f, baixo = .07f, agora = .07f;
    Dizer(Context c) { super(c); p.setTypeface(c.getResources().getFont(R.font.letra)); p.setFontVariationSettings("'wght' 600"); p.setLetterSpacing(.005f); p.setStrokeJoin(Paint.Join.ROUND); setWillNotDraw(false); }
    void poe(CharSequence c) { String t = apura(c.toString()); if (t.contentEquals(s)) return; s = t; l = null; setContentDescription(t); invalidate(); }
    boolean vazio() { return s.length() == 0; }
    boolean diz(String t) { return apura(t).contentEquals(s); }
    /** Quanto do lado direito está tapado por uma folha de opções. */
    void livre(int t) { if (t == tapado) return; tapado = t; l = null; invalidate(); }
    void tamanho(float t) { tamanho = t; l = null; invalidate(); }
    /** Sobem quando os botões aparecem, para nunca ficarem por baixo deles. */
    void baixo(float b) { if (b == baixo) return; baixo = b; android.animation.ValueAnimator a = android.animation.ValueAnimator.ofFloat(agora, b); a.setDuration(260); a.setInterpolator(Ui.MOLA); a.addUpdateListener(x -> { if (baixo == b) { agora = (float) x.getAnimatedValue(); invalidate(); } }); a.start(); }
    @Override protected void onSizeChanged(int w, int h, int a, int b) { l = null; }
    @Override protected void onDraw(Canvas c) {
        if (s.length() == 0 || getHeight() == 0) return; int w = getWidth() - tapado; float t = Math.min(getHeight(), getWidth() * .62f) * tamanho; p.setTextSize(t);
        if (l == null) { l = parte(s, w); if (l.getLineCount() > linhas(s)) { String junto = junta(s.toString()); if (!junto.contentEquals(s)) { StaticLayout m = parte(junto, w); if (m.getLineCount() <= l.getLineCount()) l = m; } } }
        c.save(); c.translate(w * .08f, getHeight() * (1 - agora) - l.getHeight());
        p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(t * .1f); p.setColor(0xD9000000); p.setShadowLayer(t * .22f, 0, t * .05f, 0xE6000000); l.draw(c); p.clearShadowLayer(); p.setStyle(Paint.Style.FILL); p.setColor(0xFFF8F9FB); l.draw(c); c.restore();
    }
    private StaticLayout parte(CharSequence t, int w) { return StaticLayout.Builder.obtain(t, 0, t.length(), p, Math.round(w * .84f)).setAlignment(Layout.Alignment.ALIGN_CENTER).setLineSpacing(0, 1.08f).setIncludePad(false).setBreakStrategy(android.graphics.text.LineBreaker.BREAK_STRATEGY_BALANCED).build(); }
    private static int linhas(CharSequence t) { int n = 1; for (int i = 0; i < t.length(); i++) if (t.charAt(i) == '\n') n++; return n; }
    /** Quando a frase não cabe como vinha partida, junta-a para a repartir por igual. As falas de pessoas diferentes ficam cada uma na sua linha. */
    static String junta(String t) { return t.replaceAll("[ \\t]*\\n(?!\\s*[-–—♪])[ \\t]*", " "); }
    /** Reticências a sério em vez de pontos soltos. */
    static String apura(String t) { return t.replaceAll("\\.[ \u00a0]?\\.[ \u00a0]?\\.", "…"); }
}
