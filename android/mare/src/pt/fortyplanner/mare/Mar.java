package pt.fortyplanner.mare;

import android.content.Context;
import android.content.res.AssetFileDescriptor;
import android.graphics.SurfaceTexture;
import android.media.MediaPlayer;
import android.opengl.GLES11Ext;
import android.opengl.GLES20;
import android.view.Surface;


import javax.microedition.khronos.egl.EGLConfig;
import javax.microedition.khronos.opengles.GL10;
import java.util.Calendar;

/** O mar filmado de cima. «sobe» diz quanto a água recuou; a luz é a da hora. */
final class Mar extends Cena {
    /** Medidas do vídeo; a espuma nunca passa de ESPUMA (em pontos de um ecrã com 1272 de largura). */
    private static final float ESPUMA = 1945;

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
            + "o*=1.+(forte-1.)*(1.-a)*smoothstep(.74,1.02,dot(o,vec3(.2126,.7152,.0722))); o*=1.-(.24-.2*a)*pow(clamp(1.-Y/420.,0.,1.),1.3);"
            + "o+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.; gl_FragColor=vec4(o,1.); }";

    private final float[] m = new float[16];
    private final int[] tex = new int[3];
    private SurfaceTexture st;
    private volatile boolean chegou, ha;
    private volatile float sobe;
    private volatile float[] luz = Luz.DIA;
    private MediaPlayer filme;
    private boolean pronto;

    Mar(Context c) { super(c); }

    // ---------- Maré ----------
    private static final float VAZIA = .36f;
    /** Com a bateria cheia a água chega às palavras; vazia, fica só um fio de espuma em cima. Recua mais quando a lista precisa de areia. */
    @Override float[] alvo(float alto, float repouso, float topo, float carga, boolean aberta) {
        float cheia = Math.max(0, (ESPUMA + 30 - repouso) / ECRA), bateria = cheia + (VAZIA - cheia) * (1 - carga);
        return new float[]{Math.max(bateria, Math.min(.62f, (ESPUMA + 30 - topo) / ECRA))};
    }
    @Override float[] fechadura(float alto, float carga) { return alvo(alto, alto - 420, alto - 420, carga, false); }
    @Override void estado(float[] e) { sobe = e[0]; requestRender(); }
    /** Ao acender, a água chega: vem de mais longe e assenta onde a bateria manda. */
    @Override float[] chega(float[] a) { return new float[]{Math.min(.62f, a[0] + .10f)}; }
    @Override float fundo() { return 1700 - sobe * ECRA; }
    @Override boolean claro(float[] a) { return a[0] > .33f; }
    @Override Luz luz(Calendar c) { Luz l = Luz.agora(c); luz = l.v; requestRender(); return l; }
    @Override String[] frases() { return new String[]{"Ouvir o mar", "Calar o mar", "Toca no mar para o ouvires", "da espuma"}; }

    @Override protected void pausa() { if (pronto) try { filme.pause(); } catch (IllegalStateException e) { solta(); } }
    @Override protected void toca() { if (pronto && visivel) try { filme.start(); } catch (IllegalStateException e) { solta(); } }

    /** Larga o leitor de vídeo quando o sistema precisa de memória; volta a abri-lo sozinho. */
    @Override void solta() { if (filme != null) { filme.release(); filme = null; pronto = false; } }
    @Override void garante() { if (filme == null && st != null) abre(st); }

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
        compila(PONTO); GLES20.glGenTextures(3, tex, 0);
        textura(0, GLES11Ext.GL_TEXTURE_EXTERNAL_OES, tex[0], 0); textura(1, GLES20.GL_TEXTURE_2D, tex[1], R.raw.areia); textura(2, GLES20.GL_TEXTURE_2D, tex[2], R.raw.primeiro);
        String[] n = {"filme", "areia", "primeiro"};
        for (int i = 0; i < 3; i++) GLES20.glUniform1i(GLES20.glGetUniformLocation(prog, n[i]), i);
        ha = chegou = false;
        SurfaceTexture nova = new SurfaceTexture(tex[0]);
        nova.setOnFrameAvailableListener(x -> { chegou = true; requestRender(); });
        st = nova; mao.post(() -> abre(nova));
    }

    @Override public void onDrawFrame(GL10 g) {
        GLES20.glActiveTexture(GLES20.GL_TEXTURE0); // o vídeo entra na unidade que estiver ativa
        if (chegou) { chegou = false; try { st.updateTexImage(); st.getTransformMatrix(m); ha = true; } catch (RuntimeException e) { ha = false; } }
        float[] l = luz;
        GLES20.glUniform1f(u("ha"), ha ? 1 : 0); GLES20.glUniform1f(u("sobe"), sobe * ECRA); GLES20.glUniform1f(u("alto"), LARGO * altura / largura);
        GLES20.glUniform3f(u("ca"), l[0], l[1], l[2]); GLES20.glUniform3f(u("cm"), l[3], l[4], l[5]); GLES20.glUniform3f(u("cf"), l[6], l[7], l[8]); GLES20.glUniform1f(u("k"), l[9]); GLES20.glUniform1f(u("vivo"), hdr ? 1 : 0); GLES20.glUniform1f(u("forte"), forte);
        GLES20.glUniformMatrix4fv(u("m"), 1, false, m, 0);
        GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4);
    }
}
