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
            + "uniform float alto, palavras, largo_, forte, tempo, tem; uniform vec4 lugar; uniform vec2 vira;"
            // lugar: x e y do centro, raio, parte acesa
            + "void main(){ vec2 e=vec2(q.x*1272.,q.y*alto), d=(e-lugar.xy)/lugar.z; d.y=-d.y; float r=length(d), k=lugar.w, a=acos(clamp(2.*k-1.,-1.,1.)); vec3 L=vec3(-sin(a),0.,cos(a)), o=vec3(0.);"
            // estrelas: só as mais brilhantes, melhores de ver com pouca Lua, e nunca atrás das palavras
            + "vec2 c=vec2((e.x+vira.x*160.)/1272.,(e.y+vira.y*160.)/2772.); vec3 s=texture2D(ceu,c*.94+.03).rgb; float t=.8+.2*sin(tempo*(1.3+2.*fract(floor(c.x*50.)*.37+floor(c.y*90.)*.61))+floor(c.x*50.)*1.7+floor(c.y*90.)*2.3);"
            + "s=max(s-.10,0.)*1.25; o+=s*t*2.1*(1.-.7*k)*smoothstep(1.,1.25,r)*(1.-smoothstep(palavras-300.,palavras-60.,e.y));"
            // clarão no ar à volta da Lua, do lado aceso
            + "float g=k*(.12+.88*smoothstep(-1.2,1.2,-d.x*sin(a)+cos(a))); o+=vec3(.42,.55,.9)*g*(.16*exp(-max(r-1.,0.)*7.)+.075*exp(-max(r-1.,0.)*1.7))*step(1.,r);"
            + "float borda=1.5*1272./(lugar.z*largo_); float dentro=1.-smoothstep(1.-borda,1.,r);"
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

    Lua(Context c) {
        super(c); sensores = c.getSystemService(SensorManager.class); inclina = sensores.getDefaultSensor(Sensor.TYPE_GRAVITY);
    }

    @Override float[] alvo(float alto, float repouso, float topo, float carga, boolean aberta) {
        float k = Math.max(.012f, Math.min(1, carga));
        if (!aberta) { float fim = Math.min(repouso, topo), r = Math.min(556, (fim - 190) / 2 - 40); return new float[]{636, 190 + (fim - 190) / 2, r, k, fim}; }
        // Com uma lista aberta, a Lua sobe para o espaço livre; se não houver, sai por cima e fica só a parte de baixo.
        float livre = topo - 150, r = Math.max(330, Math.min(520, livre / 2 - 40));
        return new float[]{636, Math.min(150 + livre / 2, topo - 60 - r), r, k, topo};
    }
    @Override float[] fechadura(float alto, float carga) { return new float[]{636, alto * .56f, 540, Math.max(.012f, Math.min(1, carga)), 9999}; }
    @Override void estado(float[] e) { lugar = e.clone(); requestRender(); }
    /** Ao acender, a luz avança sobre a Lua até à carga que há. */
    @Override float[] chega(float[] a) { return new float[]{a[0], a[1] + 26, a[2] * .97f, a[3] * .72f, a[4]}; }
    @Override float fundo() { return lugar[1] + lugar[2]; }
    @Override String[] frases() { return new String[]{"da Lua"}; }

    // ---------- A Lua vira-se com o telemóvel ----------
    private final Runnable pulsa = new Runnable() { @Override public void run() {
        if (!visivel) return;
        vx += (qx - vx) * .12f; vy += (qy - vy) * .12f; requestRender();
        mao.postDelayed(this, Math.abs(qx - vx) + Math.abs(qy - vy) > .002f ? 16 : 50); // em repouso só cintilam as estrelas
    } };
    @Override protected void toca() { tenho = false; if (inclina != null) sensores.registerListener(this, inclina, SensorManager.SENSOR_DELAY_GAME); mao.removeCallbacks(pulsa); mao.post(pulsa); }
    @Override protected void pausa() { sensores.unregisterListener(this); mao.removeCallbacks(pulsa); }
    @Override public void onSensorChanged(SensorEvent e) {
        float x = e.values[0] / 9.81f, y = e.values[1] / 9.81f;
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
        GLES20.glUniform1f(u("alto"), LARGO * altura / largura); GLES20.glUniform1f(u("largo_"), largura); GLES20.glUniform1f(u("forte"), forte);
        GLES20.glUniform1f(u("tempo"), (t % 600000) / 1000f); GLES20.glUniform1f(u("tem"), Math.min(1, (t - nasceu) / 400f));
        GLES20.glUniform1f(u("palavras"), l[4]); GLES20.glUniform4f(u("lugar"), l[0], l[1], l[2], l[3]); GLES20.glUniform2f(u("vira"), vx, vy);
        GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4);
    }
}
