package pt.fortyplanner.mare;

import android.content.Context;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.opengl.GLES20;
import android.os.SystemClock;

import javax.microedition.khronos.egl.EGLConfig;
import javax.microedition.khronos.opengles.GL10;

/** A Lua verdadeira, com o relevo medido pela NASA. A parte acesa é igual à carga: cheia a 100%, um fio de luz no fim. */
final class Lua extends Cena implements SensorEventListener {
    private static final String PONTO = "precision highp float; varying vec2 q; uniform sampler2D cor, relevo, ceu;"
            + "uniform vec2 tela; uniform float palavras, largo_, forte, tempo, tem; uniform vec4 lugar; uniform vec2 vira; uniform vec3 nota, eco;"
            // lugar: x e y do centro, raio, parte acesa
            // a estrela que acende com um sino da música: um ponto vivo e um halo macio
            + "vec3 acende(vec2 e, vec3 n){ float r=length(e-n.xy); return n.z*(vec3(1.)*exp(-r*r/20.)*1.5+vec3(.62,.76,1.)*(exp(-r/9.)*.55+exp(-r/46.)*.17)); }"
            + "void main(){ vec2 e=q*tela, z=tela.x>tela.y ? vec2(e.y,e.x) : e, d=(e-lugar.xy)/lugar.z; d.y=-d.y; float r=length(d), k=lugar.w, a=acos(clamp(2.*k-1.,-1.,1.)); vec3 L=vec3(-sin(a),0.,cos(a)), o=vec3(0.);"
            // estrelas: só as mais brilhantes, melhores de ver com pouca Lua, e nunca atrás das palavras
            + "vec2 c=vec2((z.x+vira.x*160.)/1272.,(z.y+vira.y*160.)/2772.); vec3 s=texture2D(ceu,c*.94+.03).rgb; float t=.8+.2*sin(tempo*(1.3+2.*fract(floor(c.x*50.)*.37+floor(c.y*90.)*.61))+floor(c.x*50.)*1.7+floor(c.y*90.)*2.3);"
            + "s=max(s-.10,0.)*1.25; o+=s*t*2.1*(1.-.7*k)*smoothstep(1.,1.25,r)*(1.-smoothstep(palavras-300.,palavras-60.,z.y)); o+=acende(e,nota)+acende(e,eco);"
            // clarão no ar à volta da Lua, do lado aceso
            + "float g=k*(.12+.88*smoothstep(-1.2,1.2,-d.x*sin(a)+cos(a))); o+=vec3(.42,.55,.9)*g*(.16*exp(-max(r-1.,0.)*7.)+.075*exp(-max(r-1.,0.)*1.7))*step(1.,r);"
            + "float borda=1.5*tela.x/(lugar.z*largo_); float dentro=1.-smoothstep(1.-borda,1.,r);"
            + "if(r<1.){ vec3 P=vec3(d,sqrt(max(1.-r*r,0.)));"
            + "float cy=cos(vira.x), sy=sin(vira.x), cx=cos(vira.y), sx=sin(vira.y); mat3 R=mat3(cy,0.,-sy, 0.,1.,0., sy,0.,cy)*mat3(1.,0.,0., 0.,cx,sx, 0.,-sx,cx);"
            + "vec3 Q=P*R, l=L*R, V=vec3(0.,0.,1.)*R; float la=asin(clamp(Q.y,-1.,1.)), lo=atan(Q.x,Q.z); vec2 m=vec2(lo/3.14159265+.5,.5-la/3.14159265);"
            + "float A=texture2D(cor,m).r; A=pow(A,1.3); vec3 h=texture2D(relevo,m).rgb; vec2 i=h.rg*2.-1.004; i=sign(i)*i*i*.9*mix(.3,1.,smoothstep(0.,.55,sin(a)));"
            + "vec3 E=vec3(cos(lo),0.,-sin(lo)), U=vec3(-sin(la)*sin(lo),cos(la),-sin(la)*cos(lo)), n=normalize(Q-E*i.x-U*i.y);"
            + "float m0=max(dot(n,l),0.), mv=max(P.z,.04), sombra=mix(1.,clamp((dot(Q,l)-h.b*.5)/.014+.5,0.,1.),smoothstep(.02,.2,sin(a)));"
            + "float I=A*(1.5*m0/(m0+mv+.02)+.35*m0)*sombra*1.75; float b=1.-exp(-1.55*pow(I,.62)); b*=1.12;"
            + "vec3 x=b*mix(vec3(.97,.98,1.04),vec3(1.03,.995,.94),smoothstep(.1,.6,A)); x*=1.+(forte-1.)*smoothstep(.45,1.,b);"
            // a Terra ilumina de leve a parte escura
            + "x+=vec3(.30,.42,.72)*pow(A,.7)*.30*(1.-.75*k)*(1.-smoothstep(0.,.25,b))*(.6+.4*P.z); o=mix(o,x,dentro); }"
            + "o+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.; gl_FragColor=vec4(max(o,0.)*tem,1.); }";

    private final SensorManager sensores;
    private final Sensor inclina;
    private final int[] tex = new int[3];
    private volatile float[] lugar = {636, 1060, 520, 1, 9999}; // x, y, raio, carga e onde começam as palavras
    private volatile float vx, vy; private float qx, qy, x0, y0; private boolean tenho;
    private long nasceu;

    // ---------- Cada sino acende uma estrela ----------
    /** Segundo e força de cada sino da música, um a seguir ao outro (som.py). */
    private final float[] notas;
    private static final float MUSICA = 183.038f;
    /** As estrelas mais vivas da fotografia do céu, em fração da largura e da altura. */
    private static final float[] ESTRELAS = {
            0.5330f, 0.4568f, 0.1784f, 0.2653f, 0.1826f, 0.5271f, 0.6418f, 0.3977f, 0.4711f, 0.7005f, 0.4695f, 0.3340f, 0.3465f, 0.7401f, 0.8935f, 0.7293f, 0.1843f, 0.4948f, 0.3164f, 0.1275f,
            0.8124f, 0.1989f, 0.6418f, 0.2008f, 0.3917f, 0.3563f, 0.6008f, 0.4768f, 0.8600f, 0.1145f, 0.5999f, 0.6621f, 0.5882f, 0.1268f, 0.6284f, 0.0727f, 0.3817f, 0.0919f, 0.7764f, 0.5079f,
            0.2637f, 0.3762f, 0.8876f, 0.4472f, 0.3432f, 0.4280f, 0.3582f, 0.3033f, 0.8726f, 0.5950f, 0.3256f, 0.6433f, 0.4544f, 0.4914f, 0.3842f, 0.1275f, 0.5665f, 0.1817f, 0.9161f, 0.6729f,
            0.5799f, 0.2868f, 0.0546f, 0.6905f, 0.6744f, 0.1034f, 0.4402f, 0.7470f, 0.6225f, 0.7105f, 0.7806f, 0.4035f, 0.1701f, 0.3866f, 0.5079f, 0.6015f, 0.4862f, 0.4146f, 0.5263f, 0.2235f,
            0.2621f, 0.6053f, 0.3181f, 0.3313f, 0.6058f, 0.7404f, 0.5481f, 0.6691f, 0.8525f, 0.5382f, 0.2612f, 0.4288f, 0.9261f, 0.6491f, 0.1006f, 0.3843f, 0.7120f, 0.7224f};
    /** Põe em «uniforme» a estrela do sino i: a primeira, a partir de um ponto que muda, que não esteja atrás da Lua nem das palavras. */
    private void acende(String uniforme, int i, float s, float[] l) {
        float t = (s - notas[2 * i] + MUSICA) % MUSICA, f = Math.min(1, t / .06f) * (float) Math.exp(-t / 1.9f) * notas[2 * i + 1], x = 0, y = -9999; int n = ESTRELAS.length / 2; boolean d = largura > altura; float cx = d ? l[1] : l[0], cy = d ? l[0] : l[1];
        for (int k = 0; k < n; k++) {
            int e = (i * 11 + k) % n; float a = ESTRELAS[2 * e] * LARGO - vx * 160, b = ESTRELAS[2 * e + 1] * ECRA - vy * 160;
            if (Math.hypot(a - cx, b - cy) < l[2] * 1.10f || b > Math.min(l[4], 2000) - 150) continue;
            x = a; y = b; break;
        }
        GLES20.glUniform3f(u(uniforme), d ? y : x, d ? x : y, t > 9 ? 0 : f);
    }

    Lua(Context c) {
        super(c); sensores = c.getSystemService(SensorManager.class); inclina = sensores.getDefaultSensor(Sensor.TYPE_GRAVITY);
        String[] v = programa(R.raw.lua_notas).trim().split("\\s+"); notas = new float[v.length]; for (int i = 0; i < v.length; i++) notas[i] = Float.parseFloat(v[i]);
    }

    @Override float[] alvo(float alto, float repouso, float topo, float carga, boolean aberta) {
        float k = Math.max(.012f, Math.min(1, carga));
        if (!aberta) { float fim = Math.min(repouso, topo), r = Math.min(556, (fim - 190) / 2 - 40); return new float[]{636, 190 + (fim - 190) / 2, r, k, fim}; }
        // Com uma lista aberta, a Lua sobe para o espaço livre; se não houver, sai por cima e fica só a parte de baixo.
        float livre = topo - 150, r = Math.max(330, Math.min(520, livre / 2 - 40));
        return new float[]{636, Math.min(150 + livre / 2, topo - 60 - r), r, k, topo};
    }
    @Override float[] deitado(float largo, float carga) { return new float[]{largo / 2 - 640, 580, 480, Math.max(.012f, Math.min(1, carga)), largo - 1200}; }
    @Override float[] fechadura(float alto, float carga) { return new float[]{636, alto * .56f, 540, Math.max(.012f, Math.min(1, carga)), 9999}; }
    @Override void estado(float[] e) { lugar = e.clone(); requestRender(); }
    /** Ao acender, a luz avança sobre a Lua até à carga que há. */
    @Override float[] chega(float[] a) { return new float[]{a[0], a[1] + 26, a[2] * .97f, a[3] * .72f, a[4]}; }
    @Override float fundo() { return lugar[1] + lugar[2]; }
    @Override String[] frases() { return new String[]{"da Lua", "Ouvir a Lua", "Calar a Lua", "Toca na Lua para a ouvires"}; }

    // ---------- A Lua vira-se com o telemóvel ----------
    private final Runnable pulsa = new Runnable() { @Override public void run() {
        if (!visivel) return;
        requestRender();
        mao.postDelayed(this, Math.abs(qx - vx) + Math.abs(qy - vy) > .002f || Som.relogio(1) >= 0 ? 16 : 50); // em repouso e sem música só cintilam as estrelas
    } };
    private int vez; private long virou;
    @Override boolean fino() { return true; }
    @Override public void onSurfaceChanged(GL10 g, int w, int h) { super.onSurfaceChanged(g, w, h); vez = getDisplay() == null ? 0 : getDisplay().getRotation(); tenho = false; }
    @Override float fundura() { return 0; }
    @Override protected void toca() { tenho = false; if (inclina != null) sensores.registerListener(this, inclina, SensorManager.SENSOR_DELAY_GAME); mao.removeCallbacks(pulsa); mao.post(pulsa); }
    @Override protected void pausa() { sensores.unregisterListener(this); mao.removeCallbacks(pulsa); }
    @Override public void onSensorChanged(SensorEvent e) {
        float x = e.values[0] / 9.81f, y = e.values[1] / 9.81f, z = x; // o sensor não roda com o ecrã
        if (vez == 1) { x = -y; y = z; } else if (vez == 3) { x = y; y = -z; }
        if (!tenho) { tenho = true; x0 = x; y0 = y; }
        x0 += (x - x0) * .004f; y0 += (y - y0) * .004f; // a posição em que o seguras passa a ser o centro
        qx = limite((x0 - x) * .32f); qy = limite((y0 - y) * .32f);
    }
    private static float limite(float v) { return Math.max(-.11f, Math.min(.11f, v)); }
    @Override public void onAccuracyChanged(Sensor s, int a) { }

    @Override public void onSurfaceCreated(GL10 g, EGLConfig cfg) {
        compila(PONTO); GLES20.glGenTextures(3, tex, 0); int[] r = {R.raw.lua_cor, R.raw.lua_relevo, R.raw.ceu};
        for (int i = 0; i < 3; i++) {
            textura(i, GLES20.GL_TEXTURE_2D, tex[i], r[i]); if (i == 2) break;
            GLES20.glGenerateMipmap(GLES20.GL_TEXTURE_2D); GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, GLES20.GL_TEXTURE_MIN_FILTER, GLES20.GL_LINEAR_MIPMAP_LINEAR);
            String x = GLES20.glGetString(GLES20.GL_EXTENSIONS); if (x != null && x.contains("GL_EXT_texture_filter_anisotropic")) GLES20.glTexParameterf(GLES20.GL_TEXTURE_2D, 0x84FE, 8);
        }
        GLES20.glUniform1i(u("cor"), 0); GLES20.glUniform1i(u("relevo"), 1); GLES20.glUniform1i(u("ceu"), 2);
        nasceu = SystemClock.uptimeMillis();
    }
    @Override public void onDrawFrame(GL10 g) {
        float[] l = lugar; long t = SystemClock.uptimeMillis();
        // pelo tempo e não por imagem: a 60 ou a 120, a Lua vira-se com a mesma calma
        float z = 1 - (float) Math.exp(-Math.min(100, t - virou) / 125f); virou = t; vx += (qx - vx) * z; vy += (qy - vy) * z; if (fina) requestRender();
        poeTela(); GLES20.glUniform1f(u("largo_"), largura); GLES20.glUniform1f(u("forte"), forte);
        GLES20.glUniform1f(u("tempo"), (t % 600000) / 1000f); GLES20.glUniform1f(u("tem"), Math.min(1, (t - nasceu) / 400f));
        GLES20.glUniform1f(u("palavras"), l[4]); GLES20.glUniform4f(u("lugar"), l[0], l[1], l[2], l[3]); GLES20.glUniform2f(u("vira"), vx, vy);
        float s = Som.relogio(1);
        if (s < 0) { GLES20.glUniform3f(u("nota"), 0, -9999, 0); GLES20.glUniform3f(u("eco"), 0, -9999, 0); }
        else { s %= MUSICA; int n = notas.length / 2, i = n - 1; for (int k = 0; k < n; k++) if (notas[2 * k] <= s) i = k; acende("nota", i, s, l); acende("eco", (i + n - 1) % n, s, l); }
        GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4);
    }
}
