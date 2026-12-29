package pt.fortyplanner.mare;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.PixelFormat;
import android.opengl.GLES20;
import android.opengl.GLSurfaceView;
import android.opengl.GLUtils;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.view.Display;
import android.view.Surface;
import android.view.SurfaceHolder;
import android.view.SurfaceControl;

import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.FloatBuffer;
import java.util.Calendar;
import java.util.function.Consumer;

import javax.microedition.khronos.egl.EGL10;
import javax.microedition.khronos.egl.EGLConfig;
import javax.microedition.khronos.egl.EGLContext;
import javax.microedition.khronos.egl.EGLDisplay;
import javax.microedition.khronos.egl.EGLSurface;
import javax.microedition.khronos.opengles.GL10;

/** Um cenário em que a natureza mostra a bateria. As medidas são as de um ecrã com 1272 pontos de largura. */
abstract class Cena extends GLSurfaceView implements GLSurfaceView.Renderer {
    static final String[] NOMES = {"Mar", "Lua", "Sol", "Chuva", "Lareira", "Lisboa à noite", "Aurora boreal", "Cascata", "Mar de nuvens", "Neve", "Fogo de artifício", "Vulcão", "Fundo do mar", "Medusas", "Sporting"};
    static final String[] SONS = {"O mar", "A lua", "O mar ao sol", "A chuva", "A lareira", "Lisboa à noite", "A aurora boreal", "A cascata", "O vento nas nuvens", "A neve", "O fogo de artifício", "O vulcão", "O fundo do mar", "As medusas", "O coração do Sporting"};
    static final int[] GRAVACOES = {R.raw.ondas, R.raw.lua_musica, R.raw.sol_ondas, R.raw.chuva_som, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, R.raw.scp_um};
    /** Uma segunda gravação, que se ouve tanto mais quanto mais carga houver. */
    static final int[] CARREGADAS = {0, 0, 0, R.raw.chuva_trovoada, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0};
    /** Segundos de uma volta do filme, nos cenários em que as ondas caem com o som: a gravação dura um número certo de voltas. */
    static final float[] VOLTAS = {11.011f, 0, 23.5736f, 0, 13.6f, Lisboa.VOLTA, Aurora.VOLTA, 0, 0, 0, Fogo.VOLTA, Vulcao.VOLTA, 0, 0, 0};
    static final int[] CORES = {0xFF0B4F60, 0xFF000000, 0xFF1C182C, 0xFF0B0E1E, 0xFF040306, 0xFF05070E, 0xFF030A10, 0xFF0A0F10, 0xFF1A2240, 0xFF090D19, 0xFF050409, 0xFF060102, 0xFF06203A, 0xFF030818, 0xFF00150D};
    /** Os cenários que se descarregam, com o nome dos ficheiros do som: o primeiro ouve-se sempre, o segundo cresce com a carga. */
    static final Pacote[] PACOTES = {null, null, null, null, new Pacote("lareira", "1d82b977455d350ded2abca233f7b3e00e1ffd5f", 25830949, "b02dcecee13b54702517c0332424eab285cf58d573d4fec5e91c8771da804e9b"),
            new Pacote("lisboa", "f79b51f00f3f412e758ef8a6f26b0b21993f2a7b", 5881543, "05fe1b30646914de35a2b5f577f1475f4133a65155c423e040bbdbacdaf09db4"),
            new Pacote("aurora", "1d82b977455d350ded2abca233f7b3e00e1ffd5f", 36593853, "1b93a90479315e544409d56cc754f572291134e5857713b893d869926a0d5838"),
            new Pacote("cascata", "a4ea73a707b06e1c76359218659ceb14dd325ec4", 70817102, "f7125ac70e83190adb5c437f9a1b22e7e274788cd77d2135c04495bbdde7ed5e"),
            new Pacote("nuvens", "a4ea73a707b06e1c76359218659ceb14dd325ec4", 34845004, "060dbb14d3d86850071f81bed6d639143edbef071380a38813546e36703cd16a"),
            new Pacote("neve", "3a9560aebfc6589dda5e898b84bcb3a046bfb36b", 15175048, "f18a24dcdb552a06952360a44aa6a130a36f5817c132561d9cb29765752f0406"),
            new Pacote("fogo", "7b28e2c54888b30874cb097efd9dcb94af3a84a9", 81015186, "c73a138559613cd3bb4e2126d3b1dfe3dc6a327ee2ecf153b5e812f4f76a4f42").mais(new Pacote("fogo-2", "7b28e2c54888b30874cb097efd9dcb94af3a84a9", 85946473, "7d1cde865055e442d764f32889bba85b9d9cf04d0d188a2985da2aa7bc39c5f7")),
            new Pacote("vulcao", "a4ea73a707b06e1c76359218659ceb14dd325ec4", 21216761, "02e833add2d55ff2b105b60004114ed72ed017d8b1fe7ba7069233b9dbf881b4"),
            new Pacote("mergulho", "6f4e28512b8ea2192f27633ed2877bb3f0c74a71", 85502491, "94c51846d9874b546e05ee6b61a35c66ad11e79863b740a5a2249195602405ff"),
            new Pacote("medusas", "6f4e28512b8ea2192f27633ed2877bb3f0c74a71", 27766194, "08539d49d06c213e87c8470a86db8a1c42d277e2a8a3d6a43f952221cf1ad2eb"), null};
    static final String[][] SONS_DO_PACOTE = {null, null, null, null, {"estalos.ogg", "fogo.ogg"}, {"rio.ogg", "cidade.ogg"}, {"noite.ogg", "aurora.ogg"}, {"fio.ogg", "caudal.ogg"}, {"brisa.ogg", "cumes.ogg"}, {"abrigo.ogg", "tempestade.ogg"}, {"s0.ogg"}, {"rugido.ogg", "erupcao.ogg"}, {"fundo.ogg", "ondas.ogg"}, {"noite.ogg", "luz.ogg"}, null}; // o Fogo escolhe a gravação pela carga (Som.leitor)
    /** A carga verdadeira logo ao abrir, para nenhum cenário começar a 100% e só depois ir para o sítio. */
    static float bateria(Context c) {
        android.content.Intent i = c.getApplicationContext().registerReceiver(null, new android.content.IntentFilter(android.content.Intent.ACTION_BATTERY_CHANGED)); if (i == null) return 1;
        int n = i.getIntExtra(android.os.BatteryManager.EXTRA_LEVEL, 100), d = i.getIntExtra(android.os.BatteryManager.EXTRA_SCALE, 100); return d > 0 ? n / (float) d : 1;
    }
    /** Os mesmos filmes a 120 imagens por segundo (dobra.py). Vêm à parte e sozinhos quando o cenário está à vista; até lá, e com pouca bateria, passa o de 60. */
    static final Pacote[] ALTAS = new Pacote[NOMES.length];
    static {
        ALTAS[0] = new Pacote("alta-mar", "d23892b756d93b5dc1edac31adaffc0de0a98e15", 67541979, "33abefbf7e6c5821bc37a3feab97a40ec119838ac9e89cfdd6327f83060a5b1b");
        ALTAS[2] = new Pacote("alta-sol", "c998d68e86c8fdfe8adf53668399ea118f78f1f8", 33238576, "0b533999d8a12d7e755283c044c97754c121882627cae123d9763ae9131eb06e");
        ALTAS[3] = new Pacote("alta-chuva", "960a6ecb909d35d1fcd047ba8c27d57e02dd0104", 38829010, "17903367fd1202f9c7833645238f5f1d42678331ddc43acd9af46b1032eaa295");
        ALTAS[4] = new Pacote("alta-lareira", "c084149cdf1b0ac60934e68246164715d7c8b53c", 22708711, "7d7de62065f9dbf9248ff4eb3013b389f8acf0d1995f5100cffa6f1bcd7ab26c");
        ALTAS[5] = new Pacote("guitarra", "bf7062b65aeb7b24e4cfcd9c9dae25de55963f7c", 44449032, "ef9b53683da31f10622c9d51d4ffc8791b366a3872fede5f664de587ffc836a6"); // Lisboa é desenhada a 120: o que vem à parte é a música
        ALTAS[6] = new Pacote("alta-aurora", "7d593669d6b1f8ca94c1b018f99e83dad90d0076", 28660901, "f63394980655982bdb8555397f7dd80a0be03471658869e080a61c7681b6eeae");
        ALTAS[7] = new Pacote("alta-cascata", "b3fa7f2d3ec27ccead6dac1e30f3881d75f21132", 71116601, "0e6540f42b0d88a190b071ad0a59e17d7669632446710497af89d5c1cb425295");
        ALTAS[8] = new Pacote("alta-nuvens", "26eb9e4cbd5fd485a59db229ecfd707a40562ba0", 55894445, "850f49567b275ea6860de6ad4673142fc5f7bb4f78f70d1ef6e4c94198721466");
        ALTAS[10] = new Pacote("alta-fogo", "7a6d735fb801b691e3fda9a9702b79ab2ce399b7", 85345755, "5e2d4cb80f6631e6fc595666346082095f60ef96395e2a9e87dd751d7be2935b").mais(new Pacote("alta-fogo-2", "7a6d735fb801b691e3fda9a9702b79ab2ce399b7", 81498794, "008735feb6e308e0691454d900c8497478adce1e7a413eb58b044c89a91d4f69").mais(new Pacote("alta-fogo-3", "697b2c78077ec28e712229694fc034268deda050", 57014316, "6f13e1ec872433d3d705fdfb6921739cf65aa2e3655d21a171eb09dc5db75449")));
        ALTAS[11] = new Pacote("alta-vulcao", "8fd28555a6439a8de2dfdb79583fe1f637370477", 39142056, "a2a3512cde8b1af228a851e25abe6ff52242d3da673a77d0a34ba784bf739ec7");
        ALTAS[12] = new Pacote("alta-mergulho", "bfe6cf1ba5aeef5cfe206a6bdef40e2048842225", 85406759, "3b05700d76d927ff73d0b70164f1fff24a35f4a2efa2abff91c94227cb923e79");
        ALTAS[13] = new Pacote("alta-medusas", "8fabe6814e3acc8ee1cf782e6a1290a1b2fdcfe1", 49204278, "841e12c308d0b64906c8ec44dc2a2829ad69965a6b2b013d7c01edc29cb04222");
    }
    static boolean faltaAlta(Context c, int qual) { return ALTAS[qual] != null && ha(c, qual) && !ALTAS[qual].ha(c); }
    static boolean ha(Context c, int qual) { return qual >= 0 && qual < NOMES.length && (PACOTES[qual] == null || PACOTES[qual].ha(c)); }
    /** O cenário escolhido, ou o Mar enquanto os ficheiros dele não chegam. */
    static int escolhida(Context c) { if (Ano.agora(c) && ha(c, Fogo.CENA)) return Fogo.CENA; if (Sozinho.ligado(c)) return Sozinho.qual(c); int q = c.getSharedPreferences("mare", 0).getInt("cena", 0); return ha(c, q) ? q : 0; }
    static Cena nova(Context c, int qual) { return qual == 1 ? new Lua(c) : qual == 2 ? new Sol(c) : qual == 3 ? new Chuva(c) : qual == 4 ? new Lareira(c) : qual == 5 ? new Lisboa(c) : qual == 6 ? new Aurora(c) : qual == 7 ? new Cascata(c) : qual == 8 ? new Nuvens(c) : qual == 9 ? new Neve(c) : qual == 10 ? new Fogo(c) : qual == 11 ? new Vulcao(c) : qual == 12 ? new Mergulho(c) : qual == 13 ? new Medusas(c) : qual == Sporting.CENA ? new Sporting(c) : new Mar(c); }

    static final float LARGO = 1272, ECRA = 2772;
    static final String VERTICE = "attribute vec2 p; varying vec2 q; uniform vec4 olha; void main(){ q=vec2(.5)+vec2(p.x,-p.y)*(.5-olha.zw)+olha.xy; gl_Position=vec4(p,0.,1.); }";
    /** Um cenário que desenha noutra superfície, a do fundo animado. */
    static Cena fora(Context c, int qual, SurfaceHolder s) { emprestada = s; try { return nova(c, qual); } finally { emprestada = null; } }
    private static SurfaceHolder emprestada; // só durante a construção, que já pede a superfície
    private final SurfaceHolder outra;
    @Override public SurfaceHolder getHolder() { return outra != null ? outra : emprestada != null ? emprestada : super.getHolder(); }
    void acaba() { solta(); onDetachedFromWindow(); }
    protected final Handler mao = new Handler(Looper.getMainLooper());
    private final FloatBuffer quadro = ByteBuffer.allocateDirect(32).order(ByteOrder.nativeOrder()).asFloatBuffer();
    protected int prog, largura = 1, altura = 1;
    protected boolean visivel;

    /** Onde o cenário assenta: «topo» é o que fica livre por cima das palavras; «carga» vai de 0 a 1. */
    abstract float[] alvo(float alto, float repouso, float topo, float carga, boolean aberta);
    /** Onde assenta com o telemóvel deitado: as palavras ficam à direita, em 1272 dos «largo» pontos. */
    abstract float[] deitado(float largo, float carga);
    /** Onde assenta no ecrã bloqueado, sem palavras e com a hora do sistema em cima. */
    abstract float[] fechadura(float alto, float carga);
    abstract void estado(float[] e);
    /** De onde parte a animação quando o ecrã acende. */
    abstract float[] chega(float[] alvo);
    /** Até onde se pode tocar para ouvir. */
    abstract float fundo();
    /** A luz da hora, para os cenários que mudam com ela. */
    void luz(Calendar c) { }
    /** Os ícones do sistema, em cima, ficam sobre um fundo claro. */
    boolean claro(float[] alvo) { return false; }
    /** o nome do brilho e, nos cenários com som, ouvir, calar e o convite */
    abstract String[] frases();
    /** Em que segundo vai o filme, para o som começar no mesmo ponto. */
    float momento() { return 0; }
    void solta() { }
    void garante() { }
    protected void toca() { }
    protected void pausa() { }

    // ---------- Brilho e cor do ecrã ----------
    /** Quantas vezes a luz mais forte pode passar do branco normal, em ecrãs HDR. O ecrã dá o que tiver de folga. */
    float brilho() { return 2; }
    protected volatile boolean hdr;   // o ecrã aceita cores e brilho acima do normal
    protected volatile float forte = 1;
    private boolean querForte = true;
    private Consumer<Display> ouvinte;
    /** Se está desenhado noutro sítio que não o ecrã inicial, como o ecrã bloqueado. */
    protected boolean outra() { return outra != null; }


    Cena(Context c) {
        super(c); outra = emprestada;
        quadro.put(new float[]{-1, -1, 1, -1, -1, 1, 1, 1}).position(0);
        hdr = Build.VERSION.SDK_INT >= 34 && outra == null && c.getDisplay() != null && c.getDisplay().isHdrSdrRatioAvailable() && aceita("EGL_EXT_pixel_format_float", "EGL_EXT_gl_colorspace_scrgb");
        setEGLContextClientVersion(3);
        if (hdr) {
            getHolder().setFormat(PixelFormat.RGBA_F16);
            setEGLConfigChooser((e, d) -> {
                EGLConfig[] r = new EGLConfig[1]; int[] n = new int[1];
                // 16 bits por cor, em vírgula flutuante; se não houver, a cor normal de 8 bits.
                if (e.eglChooseConfig(d, new int[]{0x3024, 16, 0x3023, 16, 0x3022, 16, 0x3021, 16, 0x3339, 0x333B, 0x3040, 0x40, 0x3038}, r, 1, n) && n[0] > 0) return r[0];
                hdr = false; e.eglChooseConfig(d, new int[]{0x3024, 8, 0x3023, 8, 0x3022, 8, 0x3021, 8, 0x3040, 0x40, 0x3038}, r, 1, n); return r[0];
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
        forte = sim ? (float) Math.pow(Math.max(1, Math.min(brilho(), getDisplay().getHdrSdrRatio())), 1 / 2.2) : 1;
        SurfaceControl sc = getSurfaceControl(); float pede = sim ? brilho() : 1;
        if (sc != null && sc.isValid()) new SurfaceControl.Transaction().setExtendedRangeBrightness(sc, pede, pede).apply();
        requestRender();
    }
    private void escuta(boolean liga) {
        if (Build.VERSION.SDK_INT < 34 || !hdr || getDisplay() == null) return;
        if (ouvinte != null) { getDisplay().unregisterHdrSdrRatioChangedListener(ouvinte); ouvinte = null; }
        if (liga) { ouvinte = d -> mede(); getDisplay().registerHdrSdrRatioChangedListener(getContext().getMainExecutor(), ouvinte); mede(); }
    }
    /** Se o cenário tem mais para mostrar do que as 60 imagens do filme, mesmo em repouso. */
    boolean fino() { return false; }
    /** Verdade enquanto se desenha a 120 em repouso: só no ecrã inicial, sem poupança de energia e com mais de 20% de bateria. */
    protected volatile boolean fina;
    /** Se tudo nele anda devagar. */
    boolean lento() { return false; }
    protected volatile boolean calma;
    /** 120 imagens por segundo enquanto a água se move com o dedo ou com a maré, e sempre nos cenários finos; 60, as do filme, nos outros em repouso. */
    void ritmo(boolean depressa) {
        fina = fino() && outra == null && visivel && bateria(getContext()) > .2f && !getContext().getSystemService(PowerManager.class).isPowerSaveMode();
        // com pouca bateria ou o telemóvel quente, os cenários vagarosos desenham-se a 30: neles não se nota
        PowerManager en = getContext().getSystemService(PowerManager.class); boolean quente = en.getCurrentThermalStatus() >= PowerManager.THERMAL_STATUS_MODERATE;
        fina &= !quente; calma = lento() && (quente || en.isPowerSaveMode() || bateria(getContext()) <= .2f); depressa |= fina; if (fina) requestRender();
        Surface s = getHolder().getSurface();
        if (s != null && s.isValid()) try { s.setFrameRate(depressa ? 120 : calma ? 30 : 60, Surface.FRAME_RATE_COMPATIBILITY_DEFAULT); } catch (RuntimeException e) { /* fica ao critério do sistema */ }
    }
    @Override public void surfaceChanged(android.view.SurfaceHolder h, int f, int w, int a) { super.surfaceChanged(h, f, w, a); mao.post(() -> { if (visivel) { escuta(true); ritmo(false); } }); }

    // ---------- A mão ----------
    private Vibrator mao() {
        if (outra != null || !visivel || !Som.ligado() || !getContext().getSharedPreferences("mare", 0).getBoolean("vibra", true)) return null;
        Vibrator v = getContext().getSystemService(VibratorManager.class).getDefaultVibrator(); return v.hasVibrator() ? v : null;
    }
    /** Uma onda a rebentar: cresce, rola e desfaz-se. */
    protected void rola(float forca) {
        Vibrator v = mao(); if (v == null || !v.hasAmplitudeControl()) return;
        long[] t = new long[14]; int[] a = new int[14]; java.util.Arrays.fill(t, 70);
        for (int i = 0; i < 14; i++) { float x = i < 3 ? (i + 1) / 3f : (float) Math.exp(-(i - 2) / 4.2f); a[i] = Math.max(1, Math.round(150 * forca * x * (i % 2 == 0 ? 1 : .7f))); }
        treme(v, VibrationEffect.createWaveform(t, a, -1));
    }
    /** Um trovão inteiro: «forcas» diz a força de 80 em 80 ms, de 0 a 9. */
    protected void ronca(String forcas, float forca) {
        Vibrator v = mao(); if (v == null) return; boolean gradua = v.hasAmplitudeControl(); int n = forcas.length(); long[] t = new long[n]; int[] a = new int[n]; java.util.Arrays.fill(t, 80);
        for (int i = 0; i < n; i++) { float x = (forcas.charAt(i) - '0') / 9f; a[i] = !gradua ? (x * forca > .4f ? VibrationEffect.DEFAULT_AMPLITUDE : 0) : x == 0 ? 0 : Math.max(30, Math.min(255, Math.round(255 * x * forca))); }
        for (int x : a) if (x != 0) { treme(v, VibrationEffect.createWaveform(t, a, -1)); treme = true; return; }
    }
    private volatile boolean treme;
    /** Calou-se o som ou saiu-se do ecrã a meio de um trovão. */
    protected void sossega() { if (treme) { treme = false; getContext().getSystemService(VibratorManager.class).getDefaultVibrator().cancel(); } }
    /** Diz-se ao Android que a vibração faz parte do som. Sem isso, ele toma as curtas por toques nas teclas e corta-as a quem desligou a vibração ao toque. */
    private static void treme(Vibrator v, VibrationEffect e) {
        if (android.os.Build.VERSION.SDK_INT >= 33) v.vibrate(e, android.os.VibrationAttributes.createForUsage(android.os.VibrationAttributes.USAGE_MEDIA)); else v.vibrate(e);
    }
    /** Para se sentir logo, ao ligar a vibração no menu. */
    void prova() { Vibrator v = getContext().getSystemService(VibratorManager.class).getDefaultVibrator(); if (v.hasVibrator()) treme(v, VibrationEffect.createWaveform(new long[]{120, 160, 220, 260}, v.hasAmplitudeControl() ? new int[]{255, 170, 110, 50} : new int[]{-1, 0, -1, 0}, -1)); }
    /** Um toque na mão, de 0 a 1, no instante em que se ouve um trovão, um estouro ou uma onda. Só no ecrã inicial e com o som ligado. */
    protected void bate(float forca) {
        Vibrator v = mao(); if (v == null) return;
        float f = Math.max(.05f, Math.min(1, forca)); VibrationEffect e;
        if (v.areAllPrimitivesSupported(VibrationEffect.Composition.PRIMITIVE_THUD, VibrationEffect.Composition.PRIMITIVE_LOW_TICK))
            e = VibrationEffect.startComposition().addPrimitive(VibrationEffect.Composition.PRIMITIVE_THUD, f).addPrimitive(VibrationEffect.Composition.PRIMITIVE_LOW_TICK, f * .5f, 40).addPrimitive(VibrationEffect.Composition.PRIMITIVE_LOW_TICK, f * .25f, 70).compose();
        else if (v.hasAmplitudeControl()) { int a = Math.round(255 * f); e = VibrationEffect.createWaveform(new long[]{35, 60, 110}, new int[]{a, Math.max(1, a / 3), Math.max(1, a / 9)}, -1); }
        else e = VibrationEffect.createOneShot(Math.round(15 + 30 * f), VibrationEffect.DEFAULT_AMPLITUDE);
        treme(v, e);
    }
    /** Se este cenário se sente na mão. */
    boolean vibra() { return false; }
    /** Se o instante «quando» ficou entre os dois desenhos; numa volta nova ou depois de um salto não conta. */
    protected static boolean passou(float antes, float agora, float quando) { return antes < quando && quando <= agora && agora - antes < .4f; }

    // ---------- Profundidade ----------
    /** Quanto o cenário pode deslizar por trás das palavras quando se inclina o telemóvel, em partes da largura. A Lua tem a sua maneira. */
    float fundura() { return .014f; }
    private static final float VAI = .055f; // quanto se inclina até ao fim do curso
    private volatile float ix, iy; private float dx, dy, cx, cy; private boolean centro; private long sentiu, olhou; private volatile int vez;
    private final SensorEventListener inclina = new SensorEventListener() {
        @Override public void onAccuracyChanged(Sensor s, int a) { }
        @Override public void onSensorChanged(SensorEvent e) {
            float x = e.values[0] / 9.81f, y = e.values[1] / 9.81f, z = x; // o sensor não roda com o ecrã
            if (vez == 1) { x = -y; y = z; } else if (vez == 3) { x = y; y = -z; } else if (vez == 2) { x = -x; y = -y; }
            if (!centro) { centro = true; cx = x; cy = y; sentiu = e.timestamp; }
            float volta = 1 - (float) Math.exp(-Math.max(0, Math.min(.2f, (e.timestamp - sentiu) / 1e9f)) / 7f); sentiu = e.timestamp; // pelo tempo: cada telemóvel manda leituras ao seu ritmo
            cx += (x - cx) * volta; cy += (y - cy) * volta; // a posição em que o seguras passa a ser o centro
            ix = curso((x - cx) * .30f); iy = curso((cy - y) * .30f); if (Math.abs(ix - dx) + Math.abs(iy - dy) > .04f) requestRender();
        }
    };
    private static float curso(float v) { v /= VAI * 2; return v / (float) Math.sqrt(1 + v * v); } // nunca bate no fim, abranda até lá
    private void sente(boolean liga) {
        SensorManager m = getContext().getSystemService(SensorManager.class); m.unregisterListener(inclina); if (!liga || fundura() == 0 || !android.animation.ValueAnimator.areAnimatorsEnabled()) return;
        Sensor s = m.getDefaultSensor(Sensor.TYPE_GRAVITY); centro = false; if (s != null) m.registerListener(inclina, s, SensorManager.SENSOR_DELAY_GAME, mao);
    }
    private void olha() {
        float f = fundura(); if (f == 0) return;
        long t = android.os.SystemClock.uptimeMillis(); float k = 1 - (float) Math.exp(-Math.min(100, t - olhou) / 110f); olhou = t; dx += (ix - dx) * k; dy += (iy - dy) * k;
        float g = f * largura / Math.max(1, altura); GLES20.glUniform4f(u("olha"), dx * f, dy * g, f, g); if (Math.abs(ix - dx) + Math.abs(iy - dy) > .04f) requestRender();
    }

    void mostra() { visivel = true; sente(true); onResume(); toca(); requestRender(); mao.post(() -> { if (visivel) ritmo(false); }); }
    /** No ecrã bloqueado não se manda parar a placa gráfica: isso fica à espera do desenho a meio, e com o ecrã a acender ou a apagar essa espera pode prender o telemóvel. Basta deixar de lhe pedir imagens. */
    void esconde() { visivel = false; fina = false; sente(false); escuta(false); pausa(); if (outra == null) onPause(); }

    protected void compila(String ponto) {
        prog = GLES20.glCreateProgram();
        for (int i = 0; i < 2; i++) {
            int s = GLES20.glCreateShader(i == 0 ? GLES20.GL_VERTEX_SHADER : GLES20.GL_FRAGMENT_SHADER);
            GLES20.glShaderSource(s, i == 0 ? VERTICE : ponto); GLES20.glCompileShader(s);
            int[] ok = new int[1]; GLES20.glGetShaderiv(s, GLES20.GL_COMPILE_STATUS, ok, 0);
            if (ok[0] == 0) android.util.Log.e("Mare", GLES20.glGetShaderInfoLog(s));
            GLES20.glAttachShader(prog, s);
        }
        GLES20.glLinkProgram(prog); GLES20.glUseProgram(prog);
        int p = GLES20.glGetAttribLocation(prog, "p");
        GLES20.glEnableVertexAttribArray(p); GLES20.glVertexAttribPointer(p, 2, GLES20.GL_FLOAT, false, 0, quadro);
        if (u("ruido") >= 0) ruido();
    }
    /** Acasos já feitos, 256 por 256, na unidade 7. Feitos com sin() no ecrã, cada telemóvel arredonda à sua maneira e as névoas saíam aos quadrados. */
    private void ruido() {
        byte[] b = new byte[65536]; new java.util.Random(7).nextBytes(b); int[] id = new int[1]; GLES20.glGenTextures(1, id, 0);
        textura(7, GLES20.GL_TEXTURE_2D, id[0], 0); GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, GLES20.GL_TEXTURE_WRAP_S, GLES20.GL_REPEAT); GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, GLES20.GL_TEXTURE_WRAP_T, GLES20.GL_REPEAT);
        GLES20.glTexImage2D(GLES20.GL_TEXTURE_2D, 0, GLES20.GL_LUMINANCE, 256, 256, 0, GLES20.GL_LUMINANCE, GLES20.GL_UNSIGNED_BYTE, ByteBuffer.wrap(b)); GLES20.glUniform1i(u("ruido"), 7);
    }
    /** Prepara a textura na unidade i; com «imagem» a 0 fica vazia. */
    protected void textura(int i, int tipo, int id, int imagem) {
        GLES20.glActiveTexture(GLES20.GL_TEXTURE0 + i); GLES20.glBindTexture(tipo, id);
        GLES20.glTexParameteri(tipo, GLES20.GL_TEXTURE_MIN_FILTER, GLES20.GL_LINEAR); GLES20.glTexParameteri(tipo, GLES20.GL_TEXTURE_MAG_FILTER, GLES20.GL_LINEAR);
        GLES20.glTexParameteri(tipo, GLES20.GL_TEXTURE_WRAP_S, GLES20.GL_CLAMP_TO_EDGE); GLES20.glTexParameteri(tipo, GLES20.GL_TEXTURE_WRAP_T, GLES20.GL_CLAMP_TO_EDGE);
        if (imagem == 0) return;
        pinta(tipo, imagem, null);
    }
    protected void textura(int i, int tipo, int id, String ficheiro) { textura(i, tipo, id, 0); pinta(tipo, 0, ficheiro); }
    private void pinta(int tipo, int imagem, String ficheiro) {
        BitmapFactory.Options o = new BitmapFactory.Options(); o.inScaled = false;
        Bitmap b = ficheiro == null ? BitmapFactory.decodeResource(getResources(), imagem, o) : BitmapFactory.decodeFile(ficheiro, o); if (b == null) return;
        GLUtils.texImage2D(tipo, 0, b, 0); b.recycle();
    }
    /** Lê um programa de luz guardado em res/raw. */
    protected String programa(int qual) {
        try (java.io.InputStream f = getResources().openRawResource(qual)) { return new String(f.readAllBytes(), java.nio.charset.StandardCharsets.UTF_8); }
        catch (java.io.IOException e) { throw new IllegalStateException(e); }
    }
    /** O tamanho do ecrã nas medidas do cenário: o lado mais curto tem sempre 1272 pontos. */
    protected void poeTela() { float k = LARGO / Math.min(largura, altura); GLES20.glUniform2f(u("tela"), largura * k, altura * k); olha(); }
    protected int u(String n) { return GLES20.glGetUniformLocation(prog, n); }
    @Override public void onSurfaceChanged(GL10 g, int w, int h) { largura = w; altura = h; Display d = getDisplay(); vez = d == null ? 0 : d.getRotation(); centro = false; GLES20.glViewport(0, 0, w, h); }
}
