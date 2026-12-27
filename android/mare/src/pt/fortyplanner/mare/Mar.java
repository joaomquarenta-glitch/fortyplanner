package pt.fortyplanner.mare;

import android.content.Context;
import android.content.res.AssetFileDescriptor;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.PixelFormat;
import android.graphics.SurfaceTexture;
import android.media.MediaPlayer;
import android.opengl.GLES11Ext;
import android.opengl.GLES20;
import android.opengl.GLSurfaceView;
import android.opengl.GLUtils;
import android.os.Build;
import android.os.PowerManager;
import android.view.Display;
import android.view.Surface;
import android.view.SurfaceControl;

import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.FloatBuffer;
import java.util.function.Consumer;

import javax.microedition.khronos.egl.EGL10;
import javax.microedition.khronos.egl.EGLConfig;
import javax.microedition.khronos.egl.EGLContext;
import javax.microedition.khronos.egl.EGLDisplay;
import javax.microedition.khronos.egl.EGLSurface;
import javax.microedition.khronos.opengles.GL10;

/** O mar filmado de cima. «sobe» diz quanto a água recuou; a luz é a da hora. */
final class Mar extends GLSurfaceView implements GLSurfaceView.Renderer {
    /** Medidas do vídeo; a espuma nunca passa de ESPUMA (em pontos de um ecrã com 1272 de largura). */
    static final float LARGO = 1272, ALTO = 2262, ESPUMA = 1945, ECRA = 2772;

    private static final String VERTICE = "attribute vec2 p; varying vec2 q; void main(){ q=vec2(p.x*.5+.5,.5-p.y*.5); gl_Position=vec4(p,0.,1.); }";
    private static final String PONTO = "#extension GL_OES_EGL_image_external : require\n"
            + "precision highp float; varying vec2 q; uniform samplerExternalOES filme; uniform sampler2D areia, primeiro; uniform mat4 m;"
            + "uniform float sobe, alto, ha, k, vivo, forte; uniform vec3 ca, cm, cf;"
            + "void main(){ float Y=q.y*alto, y=(Y+sobe)/2262.; vec2 e=vec2(q.x,min(y,.999));"
            + "vec3 c= ha>.5 ? texture2D(filme,(m*vec4(e.x,1.-e.y,0.,1.)).xy).rgb : texture2D(primeiro,e).rgb;"
            + "float s=(y*2262.-2036.)/2100.; if(s>1.) s=2.-s;"
            + "c=mix(c,texture2D(areia,vec2(q.x,clamp(s,0.,1.))).rgb,smoothstep(.9,.995,y));"
            + "float L=(c.r+c.g+c.b)/3., a=clamp((c.r-c.b-.055)/.243,0.,1.);"
            + "vec3 chao=clamp(L*.62+.361,0.,.973)*ca, agua=(c*.88+L*.12)*cm; float b=pow(clamp((L-.588)/.353,0.,1.),1.15)*.92;"
            + "agua=mix(vec3(dot(agua,vec3(.2126,.7152,.0722))),agua,1.+.14*vivo); agua=mix(agua,cf*L,b); vec3 o=mix(agua,chao,a)*k;"
            + "o*=1.+(forte-1.)*(1.-a)*smoothstep(.74,1.02,dot(o,vec3(.2126,.7152,.0722))); o*=1.-(.3-.25*a)*pow(clamp(1.-Y/942.,0.,1.),1.3);"
            + "o+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.; gl_FragColor=vec4(o,1.); }";

    private final FloatBuffer quadro = ByteBuffer.allocateDirect(32).order(ByteOrder.nativeOrder()).asFloatBuffer();
    private final float[] m = new float[16];
    private final int[] tex = new int[3];
    private int prog, largura = 1, altura = 1;
    private SurfaceTexture st;
    private volatile boolean chegou, ha;
    private volatile float sobe;
    private volatile float[] luz = Luz.DIA;
    private MediaPlayer filme;
    private boolean pronto, visivel;

    // ---------- Brilho e cor do ecrã ----------
    /** Quanto a espuma pode passar do branco normal, em ecrãs HDR. */
    private static final float BRILHO = 2f;
    private volatile boolean hdr;   // o ecrã aceita cores e brilho acima do normal
    private volatile float forte = 1;
    private boolean querForte = true;
    private Consumer<Display> ouvinte;


    Mar(Context c) {
        super(c);
        quadro.put(new float[]{-1, -1, 1, -1, -1, 1, 1, 1}).position(0);
        hdr = Build.VERSION.SDK_INT >= 34 && c.getDisplay() != null && c.getDisplay().isHdrSdrRatioAvailable() && aceita("EGL_EXT_pixel_format_float", "EGL_EXT_gl_colorspace_scrgb");
        setEGLContextClientVersion(2);
        if (hdr) {
            getHolder().setFormat(PixelFormat.RGBA_F16);
            setEGLConfigChooser((e, d) -> {
                EGLConfig[] r = new EGLConfig[1]; int[] n = new int[1];
                // 16 bits por cor, em vírgula flutuante; se não houver, a cor normal de 8 bits.
                if (e.eglChooseConfig(d, new int[]{0x3024, 16, 0x3023, 16, 0x3022, 16, 0x3021, 16, 0x3339, 0x333B, 0x3040, 4, 0x3038}, r, 1, n) && n[0] > 0) return r[0];
                hdr = false; e.eglChooseConfig(d, new int[]{0x3024, 8, 0x3023, 8, 0x3022, 8, 0x3021, 8, 0x3040, 4, 0x3038}, r, 1, n); return r[0];
            });
            setEGLWindowSurfaceFactory(new EGLWindowSurfaceFactory() {
                @Override public EGLSurface createWindowSurface(EGL10 e, EGLDisplay d, EGLConfig k, Object janela) {
                    EGLSurface s = null;
                    if (hdr) try { s = e.eglCreateWindowSurface(d, k, janela, new int[]{0x309D, 0x3351, 0x3038}); } catch (IllegalArgumentException x) { /* segue para a cor normal */ }
                    if (s == null || s == EGL10.EGL_NO_SURFACE) { hdr = false; s = e.eglCreateWindowSurface(d, k, janela, null); }
                    return s;
                }
                @Override public void destroySurface(EGL10 e, EGLDisplay d, EGLSurface s) { e.eglDestroySurface(d, s); }
            });
        }
        setPreserveEGLContextOnPause(true);
        setRenderer(this);
        setRenderMode(RENDERMODE_WHEN_DIRTY);
    }

    private static boolean aceita(String... quais) {
        EGL10 e = (EGL10) EGLContext.getEGL(); EGLDisplay d = e.eglGetDisplay(EGL10.EGL_DEFAULT_DISPLAY);
        if (!e.eglInitialize(d, new int[2])) return false;
        String t = " " + e.eglQueryString(d, EGL10.EGL_EXTENSIONS) + " ";
        for (String q : quais) if (!t.contains(" " + q + " ")) return false;
        return true;
    }
    boolean temForte() { return hdr; }
    void querForte(boolean q) { querForte = q; mede(); }
    /** O sistema diz a cada momento quanto brilho extra há; sem folga, a espuma fica no branco normal. */
    private void mede() {
        if (!hdr || Build.VERSION.SDK_INT < 34 || getDisplay() == null) { forte = 1; return; }
        boolean sim = querForte && !getContext().getSystemService(PowerManager.class).isPowerSaveMode();
        forte = sim ? (float) Math.pow(Math.max(1, Math.min(BRILHO, getDisplay().getHdrSdrRatio())), 1 / 2.2) : 1;
        SurfaceControl sc = getSurfaceControl(); float pede = sim ? BRILHO : 1;
        if (sc != null && sc.isValid()) new SurfaceControl.Transaction().setExtendedRangeBrightness(sc, pede, pede).apply();
        requestRender();
    }
    private void escuta(boolean liga) {
        if (Build.VERSION.SDK_INT < 34 || !hdr || getDisplay() == null) return;
        if (ouvinte != null) { getDisplay().unregisterHdrSdrRatioChangedListener(ouvinte); ouvinte = null; }
        if (liga) { ouvinte = d -> mede(); getDisplay().registerHdrSdrRatioChangedListener(getContext().getMainExecutor(), ouvinte); mede(); }
    }
    /** 120 imagens por segundo enquanto a água se move com o dedo ou com a maré; 60, as do filme, em repouso. */
    void ritmo(boolean depressa) {
        Surface s = getHolder().getSurface();
        if (s != null && s.isValid()) try { s.setFrameRate(depressa ? 120 : 60, Surface.FRAME_RATE_COMPATIBILITY_DEFAULT); } catch (RuntimeException e) { /* fica ao critério do sistema */ }
    }
    @Override public void surfaceChanged(android.view.SurfaceHolder h, int f, int w, int a) { super.surfaceChanged(h, f, w, a); post(() -> { if (visivel) { escuta(true); ritmo(false); } }); }

    void sobe(float s) { sobe = s; requestRender(); }
    void luz(float[] l) { luz = l; requestRender(); }

    void mostra() { visivel = true; onResume(); toca(); requestRender(); }
    void esconde() { visivel = false; escuta(false); if (pronto) try { filme.pause(); } catch (IllegalStateException e) { solta(); } onPause(); }
    private void toca() { if (pronto && visivel) try { filme.start(); } catch (IllegalStateException e) { solta(); } }

    /** Larga o leitor de vídeo quando o sistema precisa de memória; volta a abri-lo sozinho. */
    void solta() { if (filme != null) { filme.release(); filme = null; pronto = false; } }
    void garante() { if (filme == null && st != null) abre(st); }

    private void abre(SurfaceTexture s) {
        solta();
        try {
            filme = new MediaPlayer();
            AssetFileDescriptor f = getResources().openRawResourceFd(R.raw.mar);
            filme.setDataSource(f.getFileDescriptor(), f.getStartOffset(), f.getLength()); f.close();
            Surface sup = new Surface(s); filme.setSurface(sup); sup.release();
            filme.setLooping(true); filme.setVolume(0, 0);
            filme.setOnPreparedListener(p -> { if (p == filme) { pronto = true; toca(); } });
            filme.setOnErrorListener((p, a, b) -> { if (p == filme) solta(); return true; }); // fica a primeira imagem
            filme.prepareAsync();
        } catch (Exception e) { solta(); }
    }

    @Override public void onSurfaceCreated(GL10 g, EGLConfig cfg) {
        prog = GLES20.glCreateProgram();
        for (int i = 0; i < 2; i++) {
            int s = GLES20.glCreateShader(i == 0 ? GLES20.GL_VERTEX_SHADER : GLES20.GL_FRAGMENT_SHADER);
            GLES20.glShaderSource(s, i == 0 ? VERTICE : PONTO); GLES20.glCompileShader(s);
            int[] ok = new int[1]; GLES20.glGetShaderiv(s, GLES20.GL_COMPILE_STATUS, ok, 0);
            if (ok[0] == 0) android.util.Log.e("Mare", GLES20.glGetShaderInfoLog(s));
            GLES20.glAttachShader(prog, s);
        }
        GLES20.glLinkProgram(prog); GLES20.glUseProgram(prog);
        GLES20.glGenTextures(3, tex, 0);
        for (int i = 0; i < 3; i++) {
            int t = i == 0 ? GLES11Ext.GL_TEXTURE_EXTERNAL_OES : GLES20.GL_TEXTURE_2D;
            GLES20.glActiveTexture(GLES20.GL_TEXTURE0 + i); GLES20.glBindTexture(t, tex[i]);
            GLES20.glTexParameteri(t, GLES20.GL_TEXTURE_MIN_FILTER, GLES20.GL_LINEAR); GLES20.glTexParameteri(t, GLES20.GL_TEXTURE_MAG_FILTER, GLES20.GL_LINEAR);
            GLES20.glTexParameteri(t, GLES20.GL_TEXTURE_WRAP_S, GLES20.GL_CLAMP_TO_EDGE); GLES20.glTexParameteri(t, GLES20.GL_TEXTURE_WRAP_T, GLES20.GL_CLAMP_TO_EDGE);
            if (i == 0) continue;
            BitmapFactory.Options o = new BitmapFactory.Options(); o.inScaled = false;
            Bitmap b = BitmapFactory.decodeResource(getResources(), i == 1 ? R.raw.areia : R.raw.primeiro, o);
            GLUtils.texImage2D(GLES20.GL_TEXTURE_2D, 0, b, 0); b.recycle();
        }
        String[] n = {"filme", "areia", "primeiro"};
        for (int i = 0; i < 3; i++) GLES20.glUniform1i(GLES20.glGetUniformLocation(prog, n[i]), i);
        int p = GLES20.glGetAttribLocation(prog, "p");
        GLES20.glEnableVertexAttribArray(p); GLES20.glVertexAttribPointer(p, 2, GLES20.GL_FLOAT, false, 0, quadro);
        ha = chegou = false;
        SurfaceTexture nova = new SurfaceTexture(tex[0]);
        nova.setOnFrameAvailableListener(x -> { chegou = true; requestRender(); });
        st = nova; post(() -> abre(nova));
    }

    @Override public void onSurfaceChanged(GL10 g, int w, int h) { largura = w; altura = h; GLES20.glViewport(0, 0, w, h); }

    @Override public void onDrawFrame(GL10 g) {
        GLES20.glActiveTexture(GLES20.GL_TEXTURE0); // o vídeo entra na unidade que estiver ativa
        if (chegou) { chegou = false; try { st.updateTexImage(); st.getTransformMatrix(m); ha = true; } catch (RuntimeException e) { ha = false; } }
        float[] l = luz;
        GLES20.glUniform1f(u("ha"), ha ? 1 : 0); GLES20.glUniform1f(u("sobe"), sobe * ECRA); GLES20.glUniform1f(u("alto"), LARGO * altura / largura);
        GLES20.glUniform3f(u("ca"), l[0], l[1], l[2]); GLES20.glUniform3f(u("cm"), l[3], l[4], l[5]); GLES20.glUniform3f(u("cf"), l[6], l[7], l[8]); GLES20.glUniform1f(u("k"), l[9]); GLES20.glUniform1f(u("vivo"), hdr ? 1 : 0); GLES20.glUniform1f(u("forte"), forte);
        GLES20.glUniformMatrix4fv(u("m"), 1, false, m, 0);
        GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4);
    }
    private int u(String n) { return GLES20.glGetUniformLocation(prog, n); }
}
