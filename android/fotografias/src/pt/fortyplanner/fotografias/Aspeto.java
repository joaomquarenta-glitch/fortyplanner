package pt.fortyplanner.fotografias;

import android.content.Context;
import android.content.res.ColorStateList;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

/** As peças dos dois ecrãs desta app (Principal e Ligar). */
final class Aspeto {
    private static final int AZUL = 0xFF0071E3, TEXTO = 0xFF1D1D1F, SUAVE = 0xFF5B5F6B;

    static TextView texto(Context c, int sp, boolean titulo) {
        TextView t = new TextView(c);
        t.setTextSize(sp); t.setTextColor(titulo ? TEXTO : SUAVE);
        if (titulo) t.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL)); else t.setLineSpacing(0, 1.25f);
        return t;
    }
    static Button botao(Context c, boolean cheio) {
        Button b = new Button(c);
        b.setAllCaps(false); b.setTextSize(17); b.setTextColor(cheio ? 0xFFFFFFFF : AZUL); b.setStateListAnimator(null);
        GradientDrawable g = new GradientDrawable();
        g.setCornerRadius(px(c, 18)); g.setColor(cheio ? AZUL : 0x140071E3);
        b.setBackground(new RippleDrawable(ColorStateList.valueOf(0x33000000), g, null));
        b.setMinHeight(px(c, 56));
        return b;
    }
    static LinearLayout.LayoutParams margem(Context c, int cima) { LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-1, -2); p.topMargin = px(c, cima); return p; }
    static int px(Context c, int dp) { return Math.round(dp * c.getResources().getDisplayMetrics().density); }

    private Aspeto() { }
}
