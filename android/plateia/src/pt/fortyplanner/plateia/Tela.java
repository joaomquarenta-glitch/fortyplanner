package pt.fortyplanner.plateia;

import android.content.Context;
import android.view.SurfaceHolder;
import android.view.SurfaceView;
import android.view.View;
import android.widget.FrameLayout;

/** O ecrã do filme. Há dois: o direto, onde o descodificador escreve sem ninguém lhe mexer, e o tratado, que passa pelo Pintor. Só um está à vista. */
final class Tela extends FrameLayout {
    final SurfaceView direta, tratada; Pintor pintor; private int vw, vh; private float par = 1; boolean enche;
    Tela(Context c) {
        super(c); direta = new SurfaceView(c); tratada = new SurfaceView(c); addView(direta); addView(tratada); tratada.setVisibility(View.GONE);
        tratada.getHolder().addCallback(new SurfaceHolder.Callback() {
            @Override public void surfaceCreated(SurfaceHolder h) { }
            @Override public void surfaceChanged(SurfaceHolder h, int f, int w, int a) { if (pintor != null) pintor.janela(h.getSurface(), w, a); }
            @Override public void surfaceDestroyed(SurfaceHolder h) { if (pintor != null) pintor.janela(null, 0, 0); }
        });
    }
    void tamanho(int w, int h, float par) { if (w == vw && h == vh && par == this.par) return; vw = w; vh = h; this.par = par > 0 ? par : 1; if (pintor != null) pintor.filme(w, h); requestLayout(); }
    void enche(boolean s) { if (enche != s) { enche = s; requestLayout(); } }
    /** Quantas vezes o filme é ampliado neste ecrã. */
    float ampliado() { if (vh == 0 || getHeight() == 0) return 1; float a = getWidth() / (vw * par), b = getHeight() / (float) vh; return enche ? Math.max(a, b) : Math.min(a, b); }
    void usa(boolean tratado) { tratada.setVisibility(tratado ? VISIBLE : GONE); direta.setVisibility(tratado ? GONE : VISIBLE); }
    void fecha() { if (pintor != null) { pintor.fecha(); pintor = null; } }

    @Override protected void onMeasure(int w, int h) {
        int W = MeasureSpec.getSize(w), H = MeasureSpec.getSize(h); setMeasuredDimension(W, H); int a = W, b = H;
        if (vh > 0) { float s = enche ? Math.max(W / (vw * par), H / (float) vh) : Math.min(W / (vw * par), H / (float) vh); a = Math.round(vw * par * s / 2) * 2; b = Math.round(vh * s / 2) * 2; }
        for (int i = 0; i < getChildCount(); i++) getChildAt(i).measure(MeasureSpec.makeMeasureSpec(a, MeasureSpec.EXACTLY), MeasureSpec.makeMeasureSpec(b, MeasureSpec.EXACTLY));
    }
    @Override protected void onLayout(boolean m, int l, int t, int r, int b) {
        for (int i = 0; i < getChildCount(); i++) { View v = getChildAt(i); int w = v.getMeasuredWidth(), h = v.getMeasuredHeight(), x = (r - l - w) / 2, y = (b - t - h) / 2; v.layout(x, y, x + w, y + h); }
    }
}
