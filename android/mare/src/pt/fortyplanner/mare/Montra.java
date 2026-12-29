package pt.fortyplanner.mare;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.os.Handler;
import android.os.Looper;
import android.view.MotionEvent;
import android.view.VelocityTracker;
import android.view.View;
import android.view.ViewConfiguration;
import android.view.ViewGroup;
import android.view.animation.DecelerateInterpolator;
import android.widget.FrameLayout;
import android.widget.ImageView;

import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.function.IntConsumer;

/** Os cenários lado a lado, cada um em imagem no ecrã todo: passa-se com o dedo. Só guarda em memória o que se vê e os dois vizinhos. */
final class Montra extends FrameLayout {
    private final ImageView[] folhas = new ImageView[Cena.NOMES.length];
    private final Handler h = new Handler(Looper.getMainLooper());
    private final ExecutorService fila = Executors.newSingleThreadExecutor();
    private final IntConsumer mudou; private int qual; private float onde; // onde: a posição, em ecrãs
    private android.animation.ValueAnimator anda; private VelocityTracker pressa; private float x0, y0, e0, de; private boolean arrasta;
    private final int folga; private boolean fechada;

    Montra(Context c, int qual, IntConsumer mudou) { super(c); this.qual = qual; onde = qual; this.mudou = mudou; folga = ViewConfiguration.get(c).getScaledTouchSlop(); setBackgroundColor(0xFF000000); if (android.os.Build.VERSION.SDK_INT >= 35) setRequestedFrameRate(REQUESTED_FRAME_RATE_CATEGORY_HIGH); }
    int qual() { return qual; }
    @Override protected void onSizeChanged(int w, int a, int w0, int a0) { super.onSizeChanged(w, a, w0, a0); h.post(this::poe); }

    private void poe() {
        int w = getWidth(); if (w == 0 || fechada) return;
        for (int i = 0; i < folhas.length; i++) {
            float d = i - onde; ImageView v = folhas[i];
            if (Math.abs(i - qual) > 1 && Math.abs(d) >= 1) { if (v != null) { removeView(v); v.setImageDrawable(null); folhas[i] = null; } continue; }
            if (v == null) { v = folhas[i] = new ImageView(getContext()); v.setScaleType(ImageView.ScaleType.CENTER_CROP); v.setBackgroundColor(Cena.CORES[i]); addView(v, 0, new LayoutParams(-1, -1)); traz(i, v); }
            v.setTranslationX(d * w); v.setVisibility(Math.abs(d) < 1 ? VISIBLE : INVISIBLE);
        }
    }
    private void traz(int i, ImageView v) {
        fila.execute(() -> { Bitmap b = null; try (java.io.InputStream f = getContext().getAssets().open("cenas/" + i + (getWidth() > getHeight() ? "d" : "p") + ".webp")) { b = BitmapFactory.decodeStream(f); } catch (java.io.IOException e) { /* fica a cor do cenário */ }
            Bitmap c = b; h.post(() -> { if (folhas[i] == v && c != null) { v.setImageBitmap(c); v.setAlpha(0f); v.animate().alpha(1).setDuration(160); } }); });
    }
    private void vai(int q) {
        q = Math.max(0, Math.min(folhas.length - 1, q)); if (q != qual) { qual = q; performHapticFeedback(android.view.HapticFeedbackConstants.CLOCK_TICK); mudou.accept(q); }
        if (anda != null) anda.cancel(); anda = android.animation.ValueAnimator.ofFloat(onde, q); anda.setDuration(300); anda.setInterpolator(new DecelerateInterpolator(2));
        anda.addUpdateListener(a -> { onde = (float) a.getAnimatedValue(); poe(); }); anda.start();
    }
    /** A imagem anda com o dedo; antes da primeira e depois da última, resiste. */
    private void segue(MotionEvent e) {
        float d = e.getX() - x0; if (!arrasta && Math.abs(d) > folga && Math.abs(d) > Math.abs(e.getY() - y0)) { arrasta = true; x0 += Math.signum(d) * folga; d = e.getX() - x0; }
        if (!arrasta) return; float n = de - d / Math.max(1, getWidth()), fim = folhas.length - 1; if (n < 0) n *= .3f; else if (n > fim) n = fim + (n - fim) * .3f; onde = n; poe();
    }
    @Override public boolean onTouchEvent(MotionEvent e) {
        if (pressa == null) pressa = VelocityTracker.obtain(); pressa.addMovement(e);
        switch (e.getActionMasked()) {
            case MotionEvent.ACTION_DOWN: if (anda != null) anda.cancel(); x0 = e0 = e.getX(); y0 = e.getY(); de = onde; arrasta = false; return true;
            case MotionEvent.ACTION_MOVE: segue(e); return true;
            case MotionEvent.ACTION_UP: case MotionEvent.ACTION_CANCEL:
                if (e.getActionMasked() == MotionEvent.ACTION_UP) segue(e); // num telemóvel ocupado, o último movimento pode vir só aqui
                pressa.computeCurrentVelocity(1000); float v = pressa.getXVelocity(), andou = e.getX() - e0; long t = Math.max(1, e.getEventTime() - e.getDownTime()); pressa.recycle(); pressa = null;
                if (t < 500 && Math.abs(andou) > folga * 2) v = andou * 1000 / t; // um toque de dedo rápido conta sempre
                int perto = Math.round(onde), base = Math.round(de);
                vai(e.getActionMasked() == MotionEvent.ACTION_UP && arrasta && Math.abs(v) > 400 && perto == base ? base + (v < 0 ? 1 : -1) : perto); return true;
            default: return true;
        }
    }
    void fecha() { if (fechada) return; fechada = true; if (anda != null) anda.cancel(); fila.shutdown(); animate().alpha(0).setDuration(260).withEndAction(() -> { ViewGroup p = (ViewGroup) getParent(); if (p != null) p.removeView(this); }); }
}
