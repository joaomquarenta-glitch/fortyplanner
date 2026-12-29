package pt.fortyplanner.timbre;

import android.annotation.SuppressLint;
import android.content.Context;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.opengl.EGL14;
import android.opengl.EGLConfig;
import android.opengl.EGLContext;
import android.opengl.EGLDisplay;
import android.opengl.EGLSurface;
import android.opengl.GLES30;
import android.opengl.Matrix;
import android.os.Build;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.PowerManager;
import android.util.Log;
import android.view.Choreographer;
import android.view.MotionEvent;
import android.view.Surface;
import android.view.SurfaceControl;
import android.view.SurfaceHolder;
import android.view.SurfaceView;

import java.io.IOException;
import java.io.InputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.FloatBuffer;
import java.nio.charset.StandardCharsets;

/** A placa de som: centenas de milhares de grãos de luz que formam as figuras de Chladni da música. Tudo na placa gráfica, ao ritmo do ecrã. */
@SuppressLint("ViewConstructor") final class Placa extends SurfaceView implements SurfaceHolder.Callback, SensorEventListener {
    static volatile boolean lento; /* sem placa gráfica a sério, como num simulador: poucas imagens */ static final int MAXIMO = 1_200_000, MINIMO = 60_000;
    static final float[][] TINTAS = {{.20f, 1, .68f}, {.27f, .60f, 1}, {.72f, .60f, 1}, {.62f, .66f, .74f}}, VIVAS = {{.86f, 1.12f, 1}, {.90f, 1.02f, 1.12f}, {1.05f, 1, 1.12f}, {1, 1, 1}};
    /** Vidros por cima da cena, em pontos do ecrã: x, y, largura, altura, raio, força. */
    final float[][] vidros = new float[8][6];
    /** No tema claro, onde fica a figura: meio x, meio y e metade do lado, em pontos do ecrã. */
    final float[] figura = new float[3]; private final boolean claro = Ui.claro;
    volatile int cor = 1; volatile boolean solta, calma; volatile float imagens, teto = 1; volatile int graos; volatile boolean hdr;
    private HandlerThread fio; private Handler h; private Pinta pinta; private final Gosto s; private volatile float tocaX, tocaY, tocaF, incX, incY; private float hz = 60; private float base0 = Float.NaN, base1;

    Placa(Context c) { super(c); setBackgroundColor(Ui.FUNDO); s = new Gosto(c); getHolder().addCallback(this); if (Build.VERSION.SDK_INT >= 35) setRequestedFrameRate(REQUESTED_FRAME_RATE_CATEGORY_HIGH); }
    void ritmo(float hz) { this.hz = hz; Surface f = getHolder().getSurface(); if (f != null && f.isValid()) try { f.setFrameRate(hz, Surface.FRAME_RATE_COMPATIBILITY_DEFAULT, Surface.CHANGE_FRAME_RATE_ALWAYS); } catch (RuntimeException x) { /* fica como o sistema quiser */ } }

    @Override public void surfaceCreated(SurfaceHolder o) { ritmo(hz); }
    @Override public void surfaceChanged(SurfaceHolder o, int f, int l, int a) {
        para(); boolean alto = !claro && Build.VERSION.SDK_INT >= 34 && getDisplay() != null && getDisplay().isHdrSdrRatioAvailable() && s.p.getBoolean("hdr", true);
        fio = new HandlerThread("placa", android.os.Process.THREAD_PRIORITY_DISPLAY); fio.start(); h = new Handler(fio.getLooper()); Pinta p = pinta = new Pinta(o.getSurface(), l, a, alto); h.post(p::abre);
        getContext().getSystemService(SensorManager.class).registerListener(this, getContext().getSystemService(SensorManager.class).getDefaultSensor(Sensor.TYPE_GRAVITY), SensorManager.SENSOR_DELAY_GAME);
    }
    @Override public void surfaceDestroyed(SurfaceHolder o) { para(); setBackgroundColor(Ui.FUNDO); }
    private void para() { getContext().getSystemService(SensorManager.class).unregisterListener(this); if (fio == null) return; Pinta p = pinta; p.vive = false; h.post(p::fecha); fio.quitSafely(); try { fio.join(1500); } catch (InterruptedException x) { Thread.currentThread().interrupt(); } fio = null; pinta = null; }
    /** Quanto brilho acima do branco o ecrã tem para dar agora. */
    void brilho(float r) {
        teto = Math.max(1, Math.min(4, r)); if (Build.VERSION.SDK_INT < 34 || !hdr) return; SurfaceControl c = getSurfaceControl(); if (c != null && c.isValid()) try (SurfaceControl.Transaction t = new SurfaceControl.Transaction()) { t.setExtendedRangeBrightness(c, teto, 4).apply(); } catch (RuntimeException x) { Log.w("Timbre", "brilho", x); }
    }
    @Override public void onSensorChanged(SensorEvent e) { float x = e.values[0] / 9.81f, y = e.values[1] / 9.81f; if (Float.isNaN(base0)) { base0 = x; base1 = y; } base0 += (x - base0) * .004f; base1 += (y - base1) * .004f; incX += (Math.max(-.6f, Math.min(.6f, x - base0)) - incX) * .12f; incY += (Math.max(-.6f, Math.min(.6f, y - base1)) - incY) * .12f; }
    @Override public void onAccuracyChanged(Sensor x, int a) { }
    @SuppressLint("ClickableViewAccessibility") @Override public boolean onTouchEvent(MotionEvent e) { tocaX = e.getX() / getWidth() * 2 - 1; tocaY = 1 - e.getY() / getHeight() * 2; tocaF = e.getActionMasked() == MotionEvent.ACTION_UP || e.getActionMasked() == MotionEvent.ACTION_CANCEL ? 0 : 1; if (e.getActionMasked() == MotionEvent.ACTION_DOWN) performHapticFeedback(android.view.HapticFeedbackConstants.CLOCK_TICK); return true; }

    private static final class Alvo { int t, f, l, a; }
    private final class Pinta implements Choreographer.FrameCallback {
        final Surface janela; final int l, a; final boolean alto; volatile boolean vive = true; private EGLDisplay d; private EGLContext x; private EGLSurface e; private int anda, grao, chapa, baixa, sobe, fim, papel, nada, quadro, tf; private final int[] b = new int[2], va = new int[2]; private int agora, volta; private Alvo cena; private final Alvo[] luz = new Alvo[6], vidro = new Alvo[4];
        private int n; private long antes, conta0; private int conta, boas; private float tempo, energia, solto; private int limite = MAXIMO; private final float[] notas = {2, 4, .5f, 1, 3, 5, .3f, 1, 5, 9, .2f, 1, 9, 13, .1f, 1}, tinta = TINTAS[1].clone(), viva = VIVAS[1].clone(), olho = new float[16], inv = new float[16], dedo = new float[4]; private final PowerManager pm = getContext().getSystemService(PowerManager.class);
        Pinta(Surface j, int l, int a, boolean alto) { janela = j; this.l = l; this.a = a; this.alto = alto; }

        void abre() {
            try { inicia(); } catch (RuntimeException | IOException z) { Log.e("Timbre", "a placa não abriu", z); fecha(); return; }
            post(() -> brilho(Build.VERSION.SDK_INT >= 34 && getDisplay() != null ? getDisplay().getHdrSdrRatio() : 1)); Choreographer.getInstance().postFrameCallback(this);
        }
        private void inicia() throws IOException {
            d = EGL14.eglGetDisplay(EGL14.EGL_DEFAULT_DISPLAY); int[] v = new int[2]; if (!EGL14.eglInitialize(d, v, 0, v, 1)) throw new IllegalStateException("EGL"); String ex = " " + EGL14.eglQueryString(d, EGL14.EGL_EXTENSIONS) + " ";
            EGLConfig c = null; int[] at = {EGL14.EGL_NONE}; boolean largo = alto && ex.contains(" EGL_EXT_gl_colorspace_scrgb ") && ex.contains(" EGL_EXT_pixel_format_float ");
            if (largo) { c = escolhe(16, 0x333B); if (c != null) at = new int[]{0x309D, 0x3351, EGL14.EGL_NONE}; } // 16 bits por cor, em sRGB alargado: acima de 1 é mais brilhante do que o branco
            if (c == null) { largo = false; c = escolhe(8, 0x333A); }
            x = EGL14.eglCreateContext(d, c, EGL14.EGL_NO_CONTEXT, new int[]{EGL14.EGL_CONTEXT_CLIENT_VERSION, 3, EGL14.EGL_NONE}, 0); e = EGL14.eglCreateWindowSurface(d, c, janela, at, 0);
            if ((e == null || e == EGL14.EGL_NO_SURFACE) && largo) { EGL14.eglDestroyContext(d, x); largo = false; c = escolhe(8, 0x333A); x = EGL14.eglCreateContext(d, c, EGL14.EGL_NO_CONTEXT, new int[]{EGL14.EGL_CONTEXT_CLIENT_VERSION, 3, EGL14.EGL_NONE}, 0); e = EGL14.eglCreateWindowSurface(d, c, janela, new int[]{EGL14.EGL_NONE}, 0); }
            if (!EGL14.eglMakeCurrent(d, e, e, x)) throw new IllegalStateException("sem superfície"); hdr = largo; EGL14.eglSwapInterval(d, 1);
            String pl = le(R.raw.placa); anda = liga(pl + le(R.raw.anda), "out vec4 o; void main() { o = vec4(0.); }", true); grao = liga(pl + le(R.raw.grao), le(R.raw.graof), false); chapa = liga(le(R.raw.chapa), pl + le(R.raw.chapaf), false); String ec = le(R.raw.ecra); baixa = liga(ec, le(R.raw.baixa), false); sobe = liga(ec, le(R.raw.sobe), false); fim = liga(ec, le(R.raw.fim), false); papel = liga(ec, le(R.raw.claro), false);
            FloatBuffer g = ByteBuffer.allocateDirect(MAXIMO * 16).order(ByteOrder.nativeOrder()).asFloatBuffer(); java.util.SplittableRandom r = new java.util.SplittableRandom(11); for (int i = 0; i < MAXIMO; i++) { g.put((float) r.nextDouble() * 1.96f - .98f).put((float) r.nextDouble() * 1.96f - .98f).put(0).put(0); } g.position(0);
            GLES30.glGenBuffers(2, b, 0); GLES30.glGenVertexArrays(2, va, 0); for (int i = 0; i < 2; i++) { GLES30.glBindVertexArray(va[i]); GLES30.glBindBuffer(GLES30.GL_ARRAY_BUFFER, b[i]); GLES30.glBufferData(GLES30.GL_ARRAY_BUFFER, MAXIMO * 16, g, GLES30.GL_DYNAMIC_COPY); GLES30.glEnableVertexAttribArray(0); GLES30.glVertexAttribPointer(0, 4, GLES30.GL_FLOAT, false, 0, 0); }
            int[] o = new int[3]; GLES30.glGenVertexArrays(2, o, 0); nada = o[0]; quadro = o[1]; GLES30.glGenBuffers(1, o, 2); GLES30.glBindVertexArray(quadro); GLES30.glBindBuffer(GLES30.GL_ARRAY_BUFFER, o[2]); FloatBuffer q = ByteBuffer.allocateDirect(32).order(ByteOrder.nativeOrder()).asFloatBuffer(); q.put(new float[]{-1, -1, 1, -1, -1, 1, 1, 1}).position(0); GLES30.glBufferData(GLES30.GL_ARRAY_BUFFER, 32, q, GLES30.GL_STATIC_DRAW); GLES30.glEnableVertexAttribArray(0); GLES30.glVertexAttribPointer(0, 2, GLES30.GL_FLOAT, false, 0, 0); GLES30.glBindBuffer(GLES30.GL_ARRAY_BUFFER, 0);
            GLES30.glGenTransformFeedbacks(1, o, 0); tf = o[0]; cena = alvo(l, a); if (!claro) for (int i = 0; i < 6; i++) luz[i] = alvo(l >> i + 1, a >> i + 1); if (!claro) for (int i = 0; i < 4; i++) vidro[i] = alvo(l >> i + 1, a >> i + 1);
            n = Math.max(MINIMO, Math.min(MAXIMO, s.p.getInt("graos", 500_000))); int er = GLES30.glGetError(); if (er != 0) throw new IllegalStateException("GL " + er);
            lento = String.valueOf(GLES30.glGetString(GLES30.GL_RENDERER)).contains("SwiftShader"); if (lento) n = MINIMO;
            Log.i("Timbre", GLES30.glGetString(GLES30.GL_RENDERER) + ", " + l + "x" + a + ", hdr " + largo);
        }
        private EGLConfig escolhe(int bits, int tipo) {
            EGLConfig[] c = new EGLConfig[1]; int[] k = new int[1]; int[] q = bits == 16 ? new int[]{EGL14.EGL_RENDERABLE_TYPE, 0x40, EGL14.EGL_SURFACE_TYPE, EGL14.EGL_WINDOW_BIT, 0x3339, tipo, EGL14.EGL_RED_SIZE, 16, EGL14.EGL_GREEN_SIZE, 16, EGL14.EGL_BLUE_SIZE, 16, EGL14.EGL_ALPHA_SIZE, 16, EGL14.EGL_NONE} : new int[]{EGL14.EGL_RENDERABLE_TYPE, 0x40, EGL14.EGL_SURFACE_TYPE, EGL14.EGL_WINDOW_BIT, EGL14.EGL_RED_SIZE, 8, EGL14.EGL_GREEN_SIZE, 8, EGL14.EGL_BLUE_SIZE, 8, EGL14.EGL_NONE};
            return EGL14.eglChooseConfig(d, q, 0, c, 0, 1, k, 0) && k[0] > 0 ? c[0] : null;
        }
        private String le(int r) throws IOException { try (InputStream i = getResources().openRawResource(r)) { return new String(i.readAllBytes(), StandardCharsets.UTF_8); } }
        private int liga(String v, String f, boolean grava) {
            int p = GLES30.glCreateProgram(); for (int i = 0; i < 2; i++) { int q = GLES30.glCreateShader(i == 0 ? GLES30.GL_VERTEX_SHADER : GLES30.GL_FRAGMENT_SHADER); GLES30.glShaderSource(q, "#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D;\n" + (i == 0 ? v : f)); GLES30.glCompileShader(q); int[] ok = new int[1]; GLES30.glGetShaderiv(q, GLES30.GL_COMPILE_STATUS, ok, 0); if (ok[0] == 0) throw new IllegalStateException(GLES30.glGetShaderInfoLog(q)); GLES30.glAttachShader(p, q); GLES30.glDeleteShader(q); }
            if (grava) GLES30.glTransformFeedbackVaryings(p, new String[]{"s"}, GLES30.GL_INTERLEAVED_ATTRIBS); GLES30.glLinkProgram(p); int[] ok = new int[1]; GLES30.glGetProgramiv(p, GLES30.GL_LINK_STATUS, ok, 0); if (ok[0] == 0) throw new IllegalStateException(GLES30.glGetProgramInfoLog(p)); return p;
        }
        private Alvo alvo(int l, int a) {
            Alvo r = new Alvo(); int[] o = new int[2]; GLES30.glGenTextures(1, o, 0); GLES30.glGenFramebuffers(1, o, 1); r.t = o[0]; r.f = o[1]; r.l = Math.max(2, l); r.a = Math.max(2, a); GLES30.glBindTexture(GLES30.GL_TEXTURE_2D, r.t); GLES30.glTexStorage2D(GLES30.GL_TEXTURE_2D, 1, GLES30.GL_RGBA16F, r.l, r.a);
            for (int k : new int[]{GLES30.GL_TEXTURE_MIN_FILTER, GLES30.GL_TEXTURE_MAG_FILTER}) GLES30.glTexParameteri(GLES30.GL_TEXTURE_2D, k, GLES30.GL_LINEAR); for (int k : new int[]{GLES30.GL_TEXTURE_WRAP_S, GLES30.GL_TEXTURE_WRAP_T}) GLES30.glTexParameteri(GLES30.GL_TEXTURE_2D, k, GLES30.GL_CLAMP_TO_EDGE);
            GLES30.glBindFramebuffer(GLES30.GL_FRAMEBUFFER, r.f); GLES30.glFramebufferTexture2D(GLES30.GL_FRAMEBUFFER, GLES30.GL_COLOR_ATTACHMENT0, GLES30.GL_TEXTURE_2D, r.t, 0); if (GLES30.glCheckFramebufferStatus(GLES30.GL_FRAMEBUFFER) != GLES30.GL_FRAMEBUFFER_COMPLETE) throw new IllegalStateException("alvo"); return r;
        }
        private final java.util.HashMap<String, Integer> moradas = new java.util.HashMap<>();
        private int u(int p, String n) { return moradas.computeIfAbsent(p + n, k -> GLES30.glGetUniformLocation(p, n)); }

        @Override public void doFrame(long t) {
            if (!vive) return; if (lento) Choreographer.getInstance().postFrameCallbackDelayed(this, 300); else Choreographer.getInstance().postFrameCallback(this);
            float dt = antes == 0 ? 1 / 60f : Math.min(.05f, (t - antes) / 1e9f); antes = t; tempo += dt; mede(t); mexe(dt); passo(dt); desenha(); if (!EGL14.eglSwapBuffers(d, e)) vive = false; if (volta == 2) post(() -> setBackground(null)); // até haver imagem, a cor do tema e não um clarão preto
        }
        /** Conta as imagens e acerta a quantidade de grãos: tantos quantos o telemóvel aguente sem falhar uma imagem. */
        private void mede(long t) {
            if (conta0 == 0) { conta0 = t; return; } conta++; if (t - conta0 < 1_000_000_000L) return; imagens = conta * 1e9f / (t - conta0); conta = 0; conta0 = t; graos = n;
            int c = pm.isPowerSaveMode() ? 2 : pm.getCurrentThermalStatus() >= PowerManager.THERMAL_STATUS_MODERATE ? 1 : 0; int maximo = c == 2 ? 200_000 : c == 1 ? 350_000 : limite;
            if (volta < 90) return; if (imagens < hz * .93f) { boas = 0; if (n > 500_000) limite = Math.max(500_000, (int) (n * .85f)); n = Math.max(MINIMO, (int) (n * .78f)); s.p.edit().putInt("graos", n).apply(); } else if (++boas >= 3 && n < maximo) { boas = 0; n = Math.min(maximo, (int) (n * 1.2f)); s.p.edit().putInt("graos", n).apply(); } if (n > maximo) n = maximo;
        }
        private float perto(float a, float b, float v, float dt) { return a + (b - a) * (1 - (float) Math.exp(-v * dt)); }
        private void mexe(float dt) {
            boolean toca = Ouve.forca > .03f; float r = tempo * .11f; float[] centro = {2.2f, 4.2f, 7, 11}, abre = {1.1f, 1.8f, 2.6f, 4};
            for (int i = 0; i < 4; i++) { // cada zona do som é uma nota da placa: quanto mais forte, mais finas ficam as linhas
                float z = toca ? Ouve.zona[i] : .34f + .22f * (float) Math.sin(r * (1.3 + i * .61) + i * 2.1), m = centro[i] + abre[i] * (.55f * z + .45f * (float) Math.sin(r * (.7 + i * .37) + i));
                notas[i * 4] = perto(notas[i * 4], m, 1.6f, dt); notas[i * 4 + 1] = perto(notas[i * 4 + 1], m * (1.52f + .16f * (float) Math.sin(r * .5 + i * 1.7)) + .8f, 1.6f, dt); notas[i * 4 + 2] = perto(notas[i * 4 + 2], (toca ? .12f + z : .3f + z) * (.62f - i * .11f), 5, dt);
            }
            float q = calma ? .10f : toca ? .30f + .45f * Ouve.forca + .75f * Ouve.batida : .24f; energia = perto(energia, q, q > energia ? 22 : 5, dt); solto = perto(solto, solta ? 1 : 0, 7, dt);
            int c = Math.max(0, Math.min(3, cor)); for (int i = 0; i < 3; i++) { tinta[i] = perto(tinta[i], TINTAS[c][i], 3, dt); viva[i] = perto(viva[i], VIVAS[c][i], 3, dt); }
            float[] m = new float[16], v = new float[16], p = new float[16]; Matrix.setIdentityM(m, 0); Matrix.rotateM(m, 0, (float) Math.toDegrees(.92 + .10 * Math.sin(tempo * .13) - incY * .35), 1, 0, 0); Matrix.rotateM(m, 0, (float) Math.toDegrees(tempo * .045 + .6 + incX * .5), 0, 1, 0); Matrix.setIdentityM(v, 0); Matrix.translateM(v, 0, 0, 0, -4.35f); Matrix.multiplyMM(p, 0, v, 0, m, 0);
            float[] pr = new float[16]; float f = 3; pr[0] = f; pr[5] = f * l / a; pr[10] = -1.02f; pr[11] = -1; pr[14] = -.2f; Matrix.multiplyMM(m, 0, pr, 0, p, 0); Matrix.setIdentityM(v, 0); v[13] = .27f; Matrix.multiplyMM(olho, 0, v, 0, m, 0);
            if (claro) { float w = 4.35f, sx = figura[2] / l * 2, sy = figura[2] / a * 2; java.util.Arrays.fill(olho, 0); olho[0] = sx * w; olho[4] = incX * .8f * sx * w; olho[5] = (.13f - incY * .4f) * sy * w; olho[6] = .01f * w; olho[9] = -sy * w; olho[12] = (figura[0] / l * 2 - 1) * w; olho[13] = (1 - figura[1] / a * 2) * w; olho[15] = w; } // vista de cima, como num ecrã de tinta
            if (tocaF > 0 && Matrix.invertM(inv, 0, olho, 0)) { float[] a0 = new float[4], a1 = new float[4]; Matrix.multiplyMV(a0, 0, inv, 0, new float[]{tocaX, tocaY, .3f, 1}, 0); Matrix.multiplyMV(a1, 0, inv, 0, new float[]{tocaX, tocaY, .9f, 1}, 0); for (int i = 0; i < 3; i++) { a0[i] /= a0[3]; a1[i] /= a1[3]; } float k = a0[1] / (a0[1] - a1[1]); dedo[0] = a0[0] + (a1[0] - a0[0]) * k; dedo[1] = a0[2] + (a1[2] - a0[2]) * k; }
            dedo[2] = perto(dedo[2], tocaF, 12, dt); dedo[3] = .30f;
        }
        private void passo(float dt) {
            GLES30.glUseProgram(anda); GLES30.glUniform4fv(u(anda, "nota[0]"), 4, notas, 0); GLES30.glUniform1f(u(anda, "dt"), dt); GLES30.glUniform1f(u(anda, "energia"), energia); GLES30.glUniform1f(u(anda, "solto"), solto); GLES30.glUniform1ui(u(anda, "volta"), volta++); GLES30.glUniform4fv(u(anda, "dedo"), 1, dedo, 0);
            GLES30.glBindVertexArray(va[agora]); GLES30.glBindTransformFeedback(GLES30.GL_TRANSFORM_FEEDBACK, tf); GLES30.glBindBufferBase(GLES30.GL_TRANSFORM_FEEDBACK_BUFFER, 0, b[1 - agora]); GLES30.glEnable(GLES30.GL_RASTERIZER_DISCARD); GLES30.glBeginTransformFeedback(GLES30.GL_POINTS); GLES30.glDrawArrays(GLES30.GL_POINTS, 0, n); GLES30.glEndTransformFeedback(); GLES30.glDisable(GLES30.GL_RASTERIZER_DISCARD); GLES30.glBindBufferBase(GLES30.GL_TRANSFORM_FEEDBACK_BUFFER, 0, 0); GLES30.glBindTransformFeedback(GLES30.GL_TRANSFORM_FEEDBACK, 0); agora = 1 - agora;
        }
        private void desenha() {
            if (claro) { papel(); return; }
            GLES30.glBindFramebuffer(GLES30.GL_FRAMEBUFFER, cena.f); GLES30.glViewport(0, 0, l, a); GLES30.glClearColor(0, 0, 0, 1); GLES30.glClear(GLES30.GL_COLOR_BUFFER_BIT); GLES30.glEnable(GLES30.GL_BLEND); GLES30.glBlendFunc(GLES30.GL_ONE, GLES30.GL_ONE);
            GLES30.glUseProgram(chapa); GLES30.glUniformMatrix4fv(u(chapa, "olho"), 1, false, olho, 0); GLES30.glUniform4fv(u(chapa, "nota[0]"), 4, notas, 0); GLES30.glUniform3fv(u(chapa, "tinta"), 1, tinta, 0); GLES30.glUniform1f(u(chapa, "energia"), energia); GLES30.glUniform2f(u(chapa, "brilho"), .2f + incX, -.5f + incY); GLES30.glBindVertexArray(quadro); GLES30.glDrawArrays(GLES30.GL_TRIANGLE_STRIP, 0, 4);
            GLES30.glUseProgram(grao); GLES30.glUniformMatrix4fv(u(grao, "olho"), 1, false, olho, 0); GLES30.glUniform4fv(u(grao, "nota[0]"), 4, notas, 0); GLES30.glUniform3fv(u(grao, "tinta"), 1, tinta, 0); GLES30.glUniform3fv(u(grao, "viva"), 1, viva, 0); GLES30.glUniform1f(u(grao, "ponto"), l / 636f * 4.2f); float k = l / 636f; GLES30.glUniform1f(u(grao, "luz"), .05f * 300_000f / n * Math.min(1.6f, k * k) * (.75f + .5f * energia)); GLES30.glBindVertexArray(va[agora]);
            GLES30.glUniform1f(u(grao, "reflexo"), -1); GLES30.glDrawArrays(GLES30.GL_POINTS, 0, n / 3); GLES30.glUniform1f(u(grao, "reflexo"), 1); GLES30.glDrawArrays(GLES30.GL_POINTS, 0, n); GLES30.glDisable(GLES30.GL_BLEND); GLES30.glBindVertexArray(nada); GLES30.glActiveTexture(GLES30.GL_TEXTURE0);
            cadeia(luz, .5f, .62f); cadeia(vidro, 0, 1);
            GLES30.glBindFramebuffer(GLES30.GL_FRAMEBUFFER, 0); GLES30.glViewport(0, 0, l, a); GLES30.glUseProgram(fim); int[] t = {cena.t, luz[0].t, vidro[0].t}; for (int i = 2; i >= 0; i--) { GLES30.glActiveTexture(GLES30.GL_TEXTURE0 + i); GLES30.glBindTexture(GLES30.GL_TEXTURE_2D, t[i]); GLES30.glUniform1i(u(fim, i == 0 ? "T" : i == 1 ? "B" : "V"), i); }
            vidros(fim); GLES30.glUniform3fv(u(fim, "tinta"), 1, tinta, 0); GLES30.glUniform1f(u(fim, "teto"), hdr ? teto : 1); GLES30.glUniform1f(u(fim, "tempo"), tempo % 64); GLES30.glUniform2f(u(fim, "brilho"), incX * 1.4f, incY); GLES30.glDrawArrays(GLES30.GL_TRIANGLES, 0, 3);
        }
        private void vidros(int p) {
            float[] q = new float[32], r = new float[16]; for (int i = 0; i < 8; i++) { float[] z = vidros[i]; q[i * 4] = z[0]; q[i * 4 + 1] = a - z[1] - z[3]; q[i * 4 + 2] = z[2]; q[i * 4 + 3] = z[3]; r[i * 2] = z[4]; r[i * 2 + 1] = z[5]; }
            int k = p == papel ? 8 : 4; GLES30.glUniform4fv(u(p, "vidro[0]"), k, q, 0); GLES30.glUniform2fv(u(p, "raio[0]"), k, r, 0); GLES30.glUniform2f(u(p, "lado"), l, a);
        }
        /** O tema Porcelana: o vermelho guarda a tinta e o verde os grãos que saltam. */
        private void papel() {
            GLES30.glBindFramebuffer(GLES30.GL_FRAMEBUFFER, cena.f); GLES30.glViewport(0, 0, l, a); GLES30.glClearColor(0, 0, 0, 1); GLES30.glClear(GLES30.GL_COLOR_BUFFER_BIT); GLES30.glEnable(GLES30.GL_BLEND); GLES30.glBlendFunc(GLES30.GL_ONE, GLES30.GL_ONE); float lado = Math.max(1, figura[2] * 2), k = lado / 434;
            GLES30.glUseProgram(grao); GLES30.glUniformMatrix4fv(u(grao, "olho"), 1, false, olho, 0); GLES30.glUniform4fv(u(grao, "nota[0]"), 4, notas, 0); GLES30.glUniform3f(u(grao, "tinta"), 1, 0, 0); GLES30.glUniform3f(u(grao, "viva"), 0, cor == 3 ? 0 : 3.2f, 0); GLES30.glUniform1f(u(grao, "ponto"), 5.2f * k); GLES30.glUniform1f(u(grao, "luz"), .11f * 300_000f / n * Math.min(2, k * k) * (calma ? .5f : 1)); GLES30.glUniform1f(u(grao, "reflexo"), 1); GLES30.glBindVertexArray(va[agora]); GLES30.glDrawArrays(GLES30.GL_POINTS, 0, n);
            GLES30.glDisable(GLES30.GL_BLEND); GLES30.glBindVertexArray(nada); GLES30.glBindFramebuffer(GLES30.GL_FRAMEBUFFER, 0); GLES30.glViewport(0, 0, l, a); GLES30.glUseProgram(papel); GLES30.glActiveTexture(GLES30.GL_TEXTURE0); GLES30.glBindTexture(GLES30.GL_TEXTURE_2D, cena.t); GLES30.glUniform1i(u(papel, "T"), 0); vidros(papel);
            GLES30.glUniform1f(u(papel, "dp"), getResources().getDisplayMetrics().density); GLES30.glUniform1f(u(papel, "tempo"), tempo % 64); GLES30.glUniform2f(u(papel, "brilho"), incX * 1.2f, incY * .8f); GLES30.glDrawArrays(GLES30.GL_TRIANGLES, 0, 3);
        }
        private void cadeia(Alvo[] c, float corte, float quanto) {
            Alvo de = cena; for (int i = 0; i < c.length; i++) { filtra(baixa, c[i], de, i == 0 ? corte : 0, "corte"); de = c[i]; }
            for (int i = c.length - 1; i > 0; i--) { if (corte > 0) GLES30.glEnable(GLES30.GL_BLEND); filtra(sobe, c[i - 1], c[i], quanto, "quanto"); GLES30.glDisable(GLES30.GL_BLEND); }
        }
        private void filtra(int p, Alvo o, Alvo de, float q, String nome) { GLES30.glBindFramebuffer(GLES30.GL_FRAMEBUFFER, o.f); GLES30.glViewport(0, 0, o.l, o.a); GLES30.glUseProgram(p); GLES30.glBindTexture(GLES30.GL_TEXTURE_2D, de.t); GLES30.glUniform2f(u(p, "px"), .5f / de.l, .5f / de.a); GLES30.glUniform1f(u(p, nome), q); GLES30.glDrawArrays(GLES30.GL_TRIANGLES, 0, 3); }
        void fecha() { vive = false; if (d == null) return; EGL14.eglMakeCurrent(d, EGL14.EGL_NO_SURFACE, EGL14.EGL_NO_SURFACE, EGL14.EGL_NO_CONTEXT); if (e != null) EGL14.eglDestroySurface(d, e); if (x != null) EGL14.eglDestroyContext(d, x); EGL14.eglReleaseThread(); d = null; }
    }
}
