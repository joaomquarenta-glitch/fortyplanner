package pt.fortyplanner.plateia;

import android.content.Context;
import android.graphics.SurfaceTexture;
import android.opengl.EGL14;
import android.opengl.EGLConfig;
import android.opengl.EGLContext;
import android.opengl.EGLDisplay;
import android.opengl.EGLExt;
import android.opengl.EGLSurface;
import android.opengl.GLES11Ext;
import android.opengl.GLES30;
import android.os.Build;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.Looper;
import android.util.Log;
import android.view.Surface;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

/**
 * Trata cada imagem do filme na placa gráfica: limpa, amplia (Lanczos) e afina a nitidez. Tem uma linha de trabalho só sua.
 * Cada imagem segue com a hora a que o leitor a quer no ecrã, por isso a cadência do filme mantém-se.
 */
final class Pintor {
    interface Ouve { void pronto(Surface entrada); void naoDa(); void atrasado(); }
    static final boolean EMULADOR = Build.HARDWARE.equals("ranchu"); // sem placa gráfica anda sempre atrasado: aí não se desiste
    private final HandlerThread linha = new HandlerThread("pintor", android.os.Process.THREAD_PRIORITY_DISPLAY); private final Handler g; private final Handler h = new Handler(Looper.getMainLooper());
    private final Context c; private final Ouve ouve;
    private EGLDisplay ed; private EGLContext ec; private EGLConfig cfg; private EGLSurface nada, es = EGL14.EGL_NO_SURFACE; private boolean dez; private Surface jan;
    private int W, H, vw, vh, tw, th, tW, tH, limpa, amplia, fim, oes, formato; private final int[] tex = new int[3], fbo = new int[3];
    private final int[] rede = new int[7], rt = new int[14], rf = new int[5]; private int junta, rw, rh; private volatile boolean temRede; private volatile boolean querRede; // rt: três grupos de quatro camadas, o resultado e a imagem a dobrar
    private SurfaceTexture st; Surface entrada; private final float[] m = new float[16]; private boolean tem; private volatile boolean fechado; private long n, contadas, tarde, t0, conta0; private float fps, posto;
    private volatile float nitidez, limpar, corte; volatile long pintadas; volatile float medeFps;

    Pintor(Context c, Ouve o) { this.c = c; ouve = o; linha.start(); g = new Handler(linha.getLooper()); g.post(() -> { try { abre(); h.post(() -> { if (!fechado) ouve.pronto(entrada); }); } catch (RuntimeException | IOException x) { Log.w("Plateia", "sem filtros", x); h.post(() -> { if (!fechado) ouve.naoDa(); }); } }); }
    void gosto(float nitidez, float limpar, float corte, boolean rede) { querRede = rede; this.nitidez = nitidez; this.limpar = limpar; this.corte = corte; g.post(() -> { if (tem) pinta(0); }); }
    void filme(int w, int h) { g.post(() -> { vw = w; vh = h; }); }
    void cadencia(float f) { g.post(() -> { fps = f; acerta(); }); }
    /** Só volta quando a linha de trabalho largou a janela antiga: o Android exige-o. */
    void janela(Surface s, int w, int a) {
        CountDownLatch l = new CountDownLatch(1);
        g.post(() -> { try { if (ed != null) { if (s != jan || s == null) { larga(); if (s != null && s.isValid()) { es = EGL14.eglCreateWindowSurface(ed, cfg, s, new int[]{EGL14.EGL_NONE}, 0); if (es == null) es = EGL14.EGL_NO_SURFACE; } jan = s; posto = 0; } W = w; H = a; acerta(); if (tem) pinta(0); } } catch (RuntimeException x) { Log.w("Plateia", x); } finally { l.countDown(); } });
        try { l.await(800, TimeUnit.MILLISECONDS); } catch (InterruptedException x) { Thread.currentThread().interrupt(); }
    }
    void fecha() {
        fechado = true;
        g.post(() -> { larga(); if (entrada != null) entrada.release(); if (st != null) st.release(); if (ed != null) { EGL14.eglMakeCurrent(ed, EGL14.EGL_NO_SURFACE, EGL14.EGL_NO_SURFACE, EGL14.EGL_NO_CONTEXT); if (nada != null) EGL14.eglDestroySurface(ed, nada); if (ec != null) EGL14.eglDestroyContext(ed, ec); EGL14.eglReleaseThread(); ed = null; } linha.quitSafely(); });
    }
    private void larga() { if (es != EGL14.EGL_NO_SURFACE) { EGL14.eglMakeCurrent(ed, nada, nada, ec); EGL14.eglDestroySurface(ed, es); es = EGL14.EGL_NO_SURFACE; } jan = null; }
    boolean comRede() { return temRede && querRede; }
    /** Diz ao ecrã a cadência do filme: 24 imagens por segundo pedem 24, 48, 72 ou 120 Hz certos, nunca 60. */
    private void acerta() { if (jan != null && jan.isValid() && fps > 0 && fps != posto) { posto = fps; jan.setFrameRate(fps, Surface.FRAME_RATE_COMPATIBILITY_FIXED_SOURCE, Surface.CHANGE_FRAME_RATE_ONLY_IF_SEAMLESS); } }

    private void abre() throws IOException {
        ed = EGL14.eglGetDisplay(EGL14.EGL_DEFAULT_DISPLAY); int[] v = new int[2]; if (!EGL14.eglInitialize(ed, v, 0, v, 1)) throw new IllegalStateException("EGL");
        cfg = config(10, 2); dez = cfg != null; if (!dez) cfg = config(8, 8); if (cfg == null) throw new IllegalStateException("sem configuração");
        ec = EGL14.eglCreateContext(ed, cfg, EGL14.EGL_NO_CONTEXT, new int[]{EGL14.EGL_CONTEXT_CLIENT_VERSION, 3, EGL14.EGL_NONE}, 0); if (ec == null || ec == EGL14.EGL_NO_CONTEXT) throw new IllegalStateException("contexto");
        nada = EGL14.eglCreatePbufferSurface(ed, cfg, new int[]{EGL14.EGL_WIDTH, 1, EGL14.EGL_HEIGHT, 1, EGL14.EGL_NONE}, 0); if (!EGL14.eglMakeCurrent(ed, nada, nada, ec)) throw new IllegalStateException("contexto");
        String e = " " + GLES30.glGetString(GLES30.GL_EXTENSIONS) + " "; if (!e.contains("GL_OES_EGL_image_external_essl3 ")) throw new IllegalStateException("sem imagem externa");
        boolean meio = e.contains("GL_EXT_color_buffer_half_float ") || e.contains("GL_EXT_color_buffer_float "); formato = meio ? GLES30.GL_RGBA16F : GLES30.GL_RGB10_A2;
        limpa = programa(R.raw.limpa); amplia = programa(R.raw.amplia); fim = programa(R.raw.fim); if (meio) try { int[] q = {R.raw.rede0, R.raw.rede1, R.raw.rede2, R.raw.rede3, R.raw.rede4, R.raw.rede5, R.raw.rede6}; for (int i = 0; i < 7; i++) rede[i] = programa(q[i]); junta = programa(R.raw.junta); temRede = true; } catch (RuntimeException x) { Log.w("Plateia", "sem rede", x); }
        int[] t = new int[1]; GLES30.glGenTextures(1, t, 0); oes = t[0]; GLES30.glBindTexture(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, oes); poe(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, GLES30.GL_LINEAR);
        GLES30.glGenFramebuffers(3, fbo, 0);
        st = new SurfaceTexture(oes); st.setOnFrameAvailableListener(x -> chegou(), g); entrada = new Surface(st);
    }
    private EGLConfig config(int cor, int alfa) {
        EGLConfig[] r = new EGLConfig[1]; int[] n = new int[1];
        int[] a = {EGL14.EGL_RED_SIZE, cor, EGL14.EGL_GREEN_SIZE, cor, EGL14.EGL_BLUE_SIZE, cor, EGL14.EGL_ALPHA_SIZE, alfa, EGL14.EGL_RENDERABLE_TYPE, EGLExt.EGL_OPENGL_ES3_BIT_KHR, EGL14.EGL_SURFACE_TYPE, EGL14.EGL_WINDOW_BIT | EGL14.EGL_PBUFFER_BIT, EGL14.EGL_NONE};
        if (!EGL14.eglChooseConfig(ed, a, 0, r, 0, 1, n, 0) || n[0] == 0) return null;
        int[] q = new int[1]; EGL14.eglGetConfigAttrib(ed, r[0], EGL14.EGL_RED_SIZE, q, 0); return q[0] == cor ? r[0] : null;
    }
    private String le(int r) throws IOException { try (InputStream i = c.getResources().openRawResource(r)) { ByteArrayOutputStream b = new ByteArrayOutputStream(); byte[] m = new byte[4096]; for (int k; (k = i.read(m)) > 0; ) b.write(m, 0, k); return b.toString("UTF-8"); } }
    private int programa(int r) throws IOException {
        int p = GLES30.glCreateProgram(); String[] s = {le(R.raw.vertice), (r == R.raw.limpa || r == R.raw.amplia || r == R.raw.fim || r == R.raw.junta ? le(R.raw.cabeca) : le(R.raw.cabeca).replace("out vec4 cor;", "")) + le(r)};
        for (int i = 0; i < 2; i++) { int x = GLES30.glCreateShader(i == 0 ? GLES30.GL_VERTEX_SHADER : GLES30.GL_FRAGMENT_SHADER); GLES30.glShaderSource(x, s[i].replaceFirst("(?s)^(//[^\n]*\n)+", "")); GLES30.glCompileShader(x); int[] ok = new int[1]; GLES30.glGetShaderiv(x, GLES30.GL_COMPILE_STATUS, ok, 0); if (ok[0] == 0) throw new IllegalStateException(GLES30.glGetShaderInfoLog(x)); GLES30.glAttachShader(p, x); }
        GLES30.glLinkProgram(p); int[] ok = new int[1]; GLES30.glGetProgramiv(p, GLES30.GL_LINK_STATUS, ok, 0); if (ok[0] == 0) throw new IllegalStateException(GLES30.glGetProgramInfoLog(p)); return p;
    }
    private void poe(int alvo, int filtro) { GLES30.glTexParameteri(alvo, GLES30.GL_TEXTURE_MIN_FILTER, filtro); GLES30.glTexParameteri(alvo, GLES30.GL_TEXTURE_MAG_FILTER, filtro); GLES30.glTexParameteri(alvo, GLES30.GL_TEXTURE_WRAP_S, GLES30.GL_CLAMP_TO_EDGE); GLES30.glTexParameteri(alvo, GLES30.GL_TEXTURE_WRAP_T, GLES30.GL_CLAMP_TO_EDGE); }
    private void mesas(int mh) {
        if (tw == vw && th == mh && tW == W && tH == H) return;
        if (tex[0] != 0) GLES30.glDeleteTextures(3, tex, 0); GLES30.glGenTextures(3, tex, 0); int[][] t = {{vw, vh}, {W, mh}, {W, H}};
        for (int i = 0; i < 3; i++) {
            GLES30.glBindTexture(GLES30.GL_TEXTURE_2D, tex[i]); GLES30.glTexStorage2D(GLES30.GL_TEXTURE_2D, 1, formato, t[i][0], t[i][1]); poe(GLES30.GL_TEXTURE_2D, i == 1 ? GLES30.GL_NEAREST : GLES30.GL_LINEAR);
            GLES30.glBindFramebuffer(GLES30.GL_FRAMEBUFFER, fbo[i]); GLES30.glFramebufferTexture2D(GLES30.GL_FRAMEBUFFER, GLES30.GL_COLOR_ATTACHMENT0, GLES30.GL_TEXTURE_2D, tex[i], 0);
        }
        tw = vw; th = mh; tW = W; tH = H;
    }

    private void mesasRede() {
        if (rw == vw && rh == vh) return; largaRede(); GLES30.glGenTextures(14, rt, 0); GLES30.glGenFramebuffers(5, rf, 0);
        for (int i = 0; i < 14; i++) { GLES30.glBindTexture(GLES30.GL_TEXTURE_2D, rt[i]); GLES30.glTexStorage2D(GLES30.GL_TEXTURE_2D, 1, GLES30.GL_RGBA16F, i == 13 ? 2 * vw : vw, i == 13 ? 2 * vh : vh); poe(GLES30.GL_TEXTURE_2D, GLES30.GL_NEAREST); }
        for (int f = 0; f < 5; f++) { GLES30.glBindFramebuffer(GLES30.GL_FRAMEBUFFER, rf[f]); int n = f < 3 ? 4 : 1; int[] b = new int[n]; for (int i = 0; i < n; i++) { b[i] = GLES30.GL_COLOR_ATTACHMENT0 + i; GLES30.glFramebufferTexture2D(GLES30.GL_FRAMEBUFFER, b[i], GLES30.GL_TEXTURE_2D, rt[f < 3 ? f * 4 + i : 9 + f], 0); } GLES30.glDrawBuffers(n, b, 0); }
        rw = vw; rh = vh;
    }
    private void largaRede() { if (rw == 0) return; GLES30.glDeleteTextures(14, rt, 0); GLES30.glDeleteFramebuffers(5, rf, 0); rw = rh = 0; }
    /** Uma rede neuronal pequena (ArtCNN) devolve a luz do filme com o dobro dos pontos em cada direção. */
    private void pensa() {
        mesasRede(); passa(rede[0], rf[0], vw, vh); liga(rede[0], "T", 0, GLES30.GL_TEXTURE_2D, tex[0]); GLES30.glDrawArrays(GLES30.GL_TRIANGLES, 0, 3); int e = 0;
        for (int c = 1; c < 7; c++) { int s = c == 6 ? 3 : 1 + c % 2; passa(rede[c], rf[s], vw, vh); for (int i = 0; i < 4; i++) { liga(rede[c], "A" + i, i, GLES30.GL_TEXTURE_2D, rt[e * 4 + i]); if (c == 6) liga(rede[c], "B" + i, 4 + i, GLES30.GL_TEXTURE_2D, rt[i]); } GLES30.glDrawArrays(GLES30.GL_TRIANGLES, 0, 3); e = s; }
        passa(junta, rf[4], 2 * vw, 2 * vh); liga(junta, "T", 0, GLES30.GL_TEXTURE_2D, tex[0]); liga(junta, "R", 1, GLES30.GL_TEXTURE_2D, rt[12]); GLES30.glUniform1f(u(junta, "forca"), 1); GLES30.glDrawArrays(GLES30.GL_TRIANGLES, 0, 3);
    }

    private void chegou() {
        if (ed == null || fechado) return;
        st.updateTexImage(); st.getTransformMatrix(m); acertaCorte(); long t = st.getTimestamp(); tem = true; pintadas++; mede(t); pinta(t);
        if (es != EGL14.EGL_NO_SURFACE && ++contadas > 24) { if (System.nanoTime() > t + 8_000_000L) tarde++; if (contadas >= 264) { boolean mau = tarde > 24; contadas = 24; tarde = 0; if (mau && !EMULADOR) h.post(() -> { if (!fechado) ouve.atrasado(); }); } }
    }
    /** Sem cadência escrita no ficheiro, mede-se em 48 imagens seguidas. */
    private void mede(long t) {
        if (t0 == 0 || t <= t0 || t - t0 > 4_000_000_000L) { t0 = t; conta0 = 0; return; }
        if (++conta0 < 48) return;
        float f = conta0 * 1e9f / (t - t0); t0 = t; conta0 = 0; for (float x : new float[]{23.976f, 25, 29.97f, 50, 59.94f}) if (Math.abs(f - x) < x * .012f) { medeFps = x; if (fps == 0) { fps = x; acerta(); } return; }
    }
    /** O Android encolhe meio ponto a cada lado quando o descodificador deixa margens, e isso desfoca. Volta-se à medida certa. */
    private void acertaCorte() { if (vw > 0 && Math.abs(m[1]) < 1e-6 && Math.abs(m[4]) < 1e-6) { inteiro(0, 12, vw); inteiro(5, 13, vh); } }
    private void inteiro(int e, int d, int n) {
        float s = Math.abs(m[e]); if (s >= .99999f || s < .3f) return;
        for (float k : new float[]{2, 1}) { float w = (n - k) / s; if (Math.abs(w - Math.round(w)) < .03f && Math.round(w) % 2 == 0 && w >= n) { float novo = m[e] * n / (n - k); m[d] += (m[e] - novo) / 2; m[e] = novo; return; } }
    }

    private int u(int p, String s) { return GLES30.glGetUniformLocation(p, s); }
    private void passa(int p, int alvo, int w, int a) { GLES30.glUseProgram(p); GLES30.glBindFramebuffer(GLES30.GL_FRAMEBUFFER, alvo); GLES30.glViewport(0, 0, w, a); }
    private void liga(int p, String nome, int lugar, int alvo, int t) { GLES30.glActiveTexture(GLES30.GL_TEXTURE0 + lugar); GLES30.glBindTexture(alvo, t); GLES30.glUniform1i(u(p, nome), lugar); }
    private void pinta(long t) {
        if (es == EGL14.EGL_NO_SURFACE || W == 0 || vw == 0 || !EGL14.eglMakeCurrent(ed, es, es, ec)) return;
        boolean r = temRede && querRede; if (!r) largaRede(); int mh = r ? 2 * vh : vh; mesas(mh); float tempo = n++ % 64; float amp = Math.max(1, (float) W / vw);
        passa(limpa, fbo[0], vw, vh); liga(limpa, "T", 0, GLES11Ext.GL_TEXTURE_EXTERNAL_OES, oes); GLES30.glUniformMatrix4fv(u(limpa, "M"), 1, false, m, 0); GLES30.glUniform2f(u(limpa, "px"), 1f / vw, 1f / vh);
        GLES30.glUniform1f(u(limpa, "limpar"), vw > 1400 ? limpar * .5f : limpar); GLES30.glUniform1f(u(limpa, "tempo"), tempo); GLES30.glDrawArrays(GLES30.GL_TRIANGLES, 0, 3);
        if (r) pensa(); passa(amplia, fbo[1], W, mh); liga(amplia, "T", 0, GLES30.GL_TEXTURE_2D, r ? rt[13] : tex[0]); GLES30.glUniform2i(u(amplia, "eixo"), 1, 0); GLES30.glDrawArrays(GLES30.GL_TRIANGLES, 0, 3);
        passa(amplia, fbo[2], W, H); liga(amplia, "T", 0, GLES30.GL_TEXTURE_2D, tex[1]); GLES30.glUniform2i(u(amplia, "eixo"), 0, 1); GLES30.glDrawArrays(GLES30.GL_TRIANGLES, 0, 3);
        passa(fim, 0, W, H); liga(fim, "T", 0, GLES30.GL_TEXTURE_2D, tex[2]); liga(fim, "O", 1, GLES11Ext.GL_TEXTURE_EXTERNAL_OES, oes); GLES30.glUniformMatrix4fv(u(fim, "M"), 1, false, m, 0);
        GLES30.glUniform2f(u(fim, "px"), 1f / W, 1f / H); GLES30.glUniform1f(u(fim, "nitidez"), r ? nitidez * .5f : nitidez); GLES30.glUniform1f(u(fim, "raio"), Math.max(1, amp * .6f)); GLES30.glUniform1f(u(fim, "tempo"), tempo);
        GLES30.glUniform1f(u(fim, "degrau"), dez ? 1 / 1023f : 1 / 255f); GLES30.glUniform1f(u(fim, "corte"), corte); GLES30.glDrawArrays(GLES30.GL_TRIANGLES, 0, 3);
        if (t > 0) EGLExt.eglPresentationTimeANDROID(ed, es, t); EGL14.eglSwapBuffers(ed, es);
    }
}
