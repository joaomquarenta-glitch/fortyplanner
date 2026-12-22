package pt.fortyplanner.fotografias;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.BitmapShader;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Build;
import android.util.Base64;
import android.util.SizeF;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.widget.RemoteViews;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.json.JSONArray;
import org.json.JSONObject;

/** Desenha o widget com as cores do tema escolhido no FortyPlanner. Há três feitios (estreito, largo, grande) e a lista cresce com a altura. */
final class Desenho {
    private static final int ESTREITO = 0, LARGO = 1, GRANDE = 2;
    private static final int[] FEITIO = {R.layout.w_estreito, R.layout.w_largo, R.layout.w_grande};
    // [largura, altura] em dp. O ecrã principal escolhe o maior que cabe. No máximo são 16.
    private static final int[][] TAMANHOS = {
        {100, 100}, {100, 114}, {100, 164}, {100, 234}, {100, 278}, {100, 366},
        {280, 100}, {280, 126}, {280, 152}, {280, 196},
        {280, 280}, {280, 302}, {280, 346}, {280, 390}, {280, 434}, {280, 522}
    };

    private final Context c;
    private final Dia d;
    private final int texto, suave, destaque, caixa;
    private final Bitmap[] fundos = new Bitmap[3];
    private final Bitmap cara;
    private final float letra;
    private final String forty;

    private Desenho(Context c, JSONObject r, LocalDateTime agora) {
        this.c = c;
        d = new Dia(r, agora);
        Configuration g = c.getResources().getConfiguration();
        letra = Math.max(1, g.fontScale);
        JSONObject cores = r.optJSONObject("cores");
        if (cores == null) cores = new JSONObject();
        // «dia» e «noite»: a pessoa escolheu um modo fixo. Sem eles, segue o do telemóvel.
        boolean noite = cores.has("noite") || (!cores.has("dia") && (g.uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES);
        JSONObject q = cores.optJSONObject(noite ? "escuro" : "claro");
        if (q == null) q = new JSONObject();
        texto = cor(q, "texto", noite ? 0xFFF5F5F7 : 0xFF1D1D1F);
        suave = cor(q, "suave", noite ? 0xFFB4B4BC : 0xFF4B4B52);
        destaque = cor(q, "destaque", noite ? 0xFF5CACFF : 0xFF0071E3);
        caixa = cor(q, "caixa", noite ? 0x24FFFFFF : 0xB8FFFFFF);
        int[] f = noite ? new int[] {0xFF0D1B3E, 0xFF22102E, 0xFF07231F} : new int[] {0xFFDBE7FD, 0xFFF1E4F2, 0xFFDCF0EA};
        JSONArray l = q.optJSONArray("fundo");
        for (int i = 0; l != null && i < 3; i++) f[i] = cor(l.optString(i), f[i]);
        boolean nuvens = cores.optBoolean("nuvens");
        fundos[ESTREITO] = fundo(360, 440, f, nuvens, noite);
        fundos[LARGO] = fundo(720, 380, f, nuvens, noite);
        fundos[GRANDE] = fundo(640, 700, f, nuvens, noite);
        cara = d.faltam < 0 ? null : cara();
        forty = forty(c);
    }

    /** O widget pronto a mostrar, e a hora em que o que lá está deixa de ser verdade. */
    static RemoteViews faz(Context c, JSONObject r, LocalDateTime agora, LocalDateTime[] muda) {
        Desenho z = new Desenho(c, r, agora);
        muda[0] = z.d.muda;
        if (Build.VERSION.SDK_INT < 31) return new RemoteViews(z.um(GRANDE, 330), z.um(LARGO, 168));
        Map<SizeF, RemoteViews> m = new HashMap<>();
        for (int[] t : TAMANHOS) m.put(new SizeF(t[0], t[1]), z.um(t[0] < 250 ? ESTREITO : t[1] < 280 ? LARGO : GRANDE, t[1]));
        return new RemoteViews(m);
    }

    /** Antes do primeiro resumo, ou depois de desligado. */
    static RemoteViews semDados(Context c, boolean ligado) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.w_espera);
        v.setImageViewBitmap(R.id.fundo, fundo(480, 360, new int[] {0xFFC3B1EC, 0xFFE3C0DC, 0xFFF9D2BB}, true, false));
        v.setTextViewText(R.id.nota, ligado ? "A ir buscar o teu dia…" : "Toca aqui para ligar o widget ao FortyPlanner.");
        v.setOnClickPendingIntent(android.R.id.background, abre(c, forty(c), ligado ? "#/inicio" : "?atalho=widget#/inicio", 9));
        return v;
    }

    private RemoteViews um(int feitio, int alto) {
        RemoteViews v = new RemoteViews(c.getPackageName(), FEITIO[feitio]);
        v.setImageViewBitmap(R.id.fundo, fundos[feitio]);
        v.setTextViewText(R.id.num, String.valueOf(d.data.getDayOfMonth()));
        String s = Dia.SEMANA[d.data.getDayOfWeek().getValue() - 1], m = Dia.MESES[d.data.getMonthValue() - 1];
        v.setTextViewText(R.id.semana, feitio == GRANDE && d.data.getDayOfWeek().getValue() < 6 ? s + "-feira" : s);
        v.setTextViewText(R.id.mes, d.feriado.isEmpty() ? (feitio != GRANDE && letra > 1.12f ? m.substring(0, 3) + "." : m) : feitio == GRANDE ? m + " · " + d.feriado : d.feriado);
        v.setTextColor(R.id.num, texto); v.setTextColor(R.id.semana, texto); v.setTextColor(R.id.mes, d.feriado.isEmpty() ? suave : destaque);
        v.setOnClickPendingIntent(android.R.id.background, abre(c, forty, "#/inicio", 1));
        v.setOnClickPendingIntent(R.id.zona, abre(c, forty, "#/calendario", 2));
        if (feitio != ESTREITO) pinta(v, R.id.caixa);
        if (feitio == GRANDE) {
            pinta(v, R.id.caixa2);
            v.setInt(R.id.novo, "setColorFilter", suave);
            v.setOnClickPendingIntent(R.id.novo, Widget.toque(c));
        }
        // O aniversário só aparece se couber inteiro por baixo da data.
        float data = 47 * letra, pe = feitio == GRANDE ? 86 : feitio == LARGO ? 8 + Math.max(34, 31 * letra) : 6 + Math.max(30, 31 * letra);
        boolean anos = d.faltam >= 0 && (feitio == GRANDE || alto >= (feitio == LARGO ? 32 : 28) + data + pe);
        lista(v, feitio, alto - Math.round(feitio == LARGO ? 36 : feitio == GRANDE ? 54 + data + (anos ? pe : 0) : 36 + data + (anos ? pe : 0)));
        aniversario(v, feitio, alto, anos);
        return v;
    }

    // ---------- a lista ----------
    private void lista(RemoteViews v, int feitio, int alto) {
        float linha = 12 + 32 * letra, nota = 10 + 15.5f * letra;
        // O ecrã principal aproveita as peças da vez anterior: tudo o que muda tem de ser dito sempre.
        v.removeAllViews(R.id.linhas);
        v.setInt(R.id.linhas, "setGravity", Gravity.CENTER_VERTICAL | Gravity.START);
        int cabem = (int) (alto / linha), n = d.hoje.size();
        if (n > 0) {
            // Se não couberem todas, a última linha diz quantas faltam.
            int ver = Math.min(n, cabem);
            if (ver < n && ver * linha + nota > alto && ver > 1) ver--;
            if (ver == 1) linha(v, principal()); else for (int i = 0; i < ver; i++) linha(v, d.hoje.get(i));
            float resta = alto - ver * linha;
            if (ver < n) { if (ver > 0 && resta >= nota) nota(v, "e mais " + (n - ver), true); return; }
            if (resta >= nota + linha && !d.depois.isEmpty()) { nota(v, "A seguir", true); resto(v, resta - nota, linha); }
            return;
        }
        if (alto < nota) return;
        float livre = alto - nota;
        if (!d.depois.isEmpty() && livre < linha && alto >= linha) { linha(v, d.depois.get(0)); return; }
        if (d.depois.isEmpty() || livre < linha) { nota(v, feitio == ESTREITO ? "Nada marcado" : "Nada marcado para hoje", false); if (feitio != ESTREITO) v.setInt(R.id.linhas, "setGravity", Gravity.CENTER); return; }
        nota(v, feitio == GRANDE ? "Hoje livre. A seguir:" : "Hoje livre", true);
        resto(v, livre, linha);
    }
    /** Quando só cabe uma linha: antes o que tem hora do que o que dura o dia inteiro. */
    private Dia.Linha principal() {
        for (Dia.Linha x : d.hoje) if (x.tipo == Dia.EVENTO && !x.sub.equals("Dia inteiro")) return x;
        return d.hoje.get(0);
    }
    private void resto(RemoteViews v, float alto, float linha) { for (int i = 0; i < d.depois.size() && (i + 1) * linha <= alto; i++) linha(v, d.depois.get(i)); }

    private void linha(RemoteViews v, Dia.Linha x) {
        RemoteViews l = new RemoteViews(c.getPackageName(), R.layout.w_linha);
        l.setTextViewText(R.id.titulo, x.titulo); l.setTextColor(R.id.titulo, texto);
        l.setTextViewText(R.id.hora, x.sub); l.setTextColor(R.id.hora, suave);
        boolean ev = x.tipo == Dia.EVENTO;
        l.setViewVisibility(R.id.barra, ev ? View.VISIBLE : View.GONE); l.setViewVisibility(R.id.sinal, ev ? View.GONE : View.VISIBLE);
        if (ev) l.setInt(R.id.barra, "setColorFilter", cor(x.cor, destaque));
        else { l.setImageViewResource(R.id.sinal, x.tipo == Dia.TOP ? R.drawable.w_estrela : R.drawable.w_anel); l.setInt(R.id.sinal, "setColorFilter", destaque); }
        l.setOnClickPendingIntent(R.id.linha, ev ? abre(c, forty, "#/calendario", 2) : x.tipo == Dia.TOP ? abre(c, forty, "#/inicio", 1) : abre(c, forty, "#/trabalho", 3));
        v.addView(R.id.linhas, l);
    }
    /** «recuo»: alinhada com os títulos das linhas. */
    private void nota(RemoteViews v, String t, boolean recuo) {
        RemoteViews l = new RemoteViews(c.getPackageName(), R.layout.w_nota);
        l.setTextViewText(R.id.nota, t); l.setTextColor(R.id.nota, suave);
        if (recuo) { float k = c.getResources().getDisplayMetrics().density; l.setViewPadding(R.id.nota, Math.round(22 * k), Math.round(5 * k), 0, Math.round(5 * k)); }
        v.addView(R.id.linhas, l);
    }

    // ---------- o aniversário ----------
    private void aniversario(RemoteViews v, int feitio, int alto, boolean ver) {
        v.setViewVisibility(R.id.anos, ver ? View.VISIBLE : View.GONE);
        if (!ver) return;
        v.setImageViewBitmap(R.id.cara, cara);
        v.setTextViewText(R.id.nome, d.nome); v.setTextColor(R.id.nome, texto); v.setTextColor(R.id.quando, d.faltam == 0 && feitio != GRANDE ? destaque : suave);
        String falta = d.quando(), q = maiuscula(d.faz()) + " " + falta;
        if (feitio == GRANDE) {
            q = maiuscula(d.faz()) + (d.faltam == 0 ? "" : " a " + d.anos.getDayOfMonth() + (letra > 1.12f ? "/" + d.anos.getMonthValue() : " de " + Dia.MESES[d.anos.getMonthValue() - 1].substring(0, 3) + "."));
            v.setTextViewText(R.id.faltam, d.faltam == 0 ? "Hoje" : String.valueOf(d.faltam)); v.setTextColor(R.id.faltam, destaque);
            v.setTextViewText(R.id.dias, d.faltam == 1 ? "dia" : "dias"); v.setTextColor(R.id.dias, suave);
            v.setViewVisibility(R.id.dias, d.faltam == 0 ? View.GONE : View.VISIBLE);
        } else if (feitio == ESTREITO || letra > 1.12f) q = "Anos " + falta;
        if (feitio == LARGO) {
            // Baixo: a cara mais pequena e uma linha só, para nada tocar na data.
            boolean baixo = alto < 150;
            if (baixo) q = maiuscula(falta);
            if (Build.VERSION.SDK_INT >= 31) { v.setViewLayoutWidth(R.id.cara, baixo ? 34 : 44, TypedValue.COMPLEX_UNIT_DIP); v.setViewLayoutHeight(R.id.cara, baixo ? 34 : 44, TypedValue.COMPLEX_UNIT_DIP); }
        }
        v.setTextViewText(R.id.quando, q);
        v.setOnClickPendingIntent(R.id.anos, abre(c, forty, "#/familia", 4));
    }

    private Bitmap cara() {
        int t = 168;
        Bitmap b = Bitmap.createBitmap(t, t, Bitmap.Config.ARGB_8888), f = null;
        Canvas q = new Canvas(b);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
        try { if (!d.foto.isEmpty()) { byte[] x = Base64.decode(d.foto, Base64.DEFAULT); f = BitmapFactory.decodeByteArray(x, 0, x.length); } } catch (IllegalArgumentException x) { /* sem fotografia */ }
        if (f != null) {
            q.scale((float) t / f.getWidth(), (float) t / f.getHeight());
            p.setShader(new BitmapShader(f, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP));
            q.drawOval(new RectF(0, 0, f.getWidth(), f.getHeight()), p);
            return b;
        }
        p.setColor(destaque);
        q.drawCircle(t / 2f, t / 2f, t / 2f, p);
        String[] n = d.nome.trim().split("\\s+");
        String i = n[0].isEmpty() ? "?" : n[0].substring(0, n[0].offsetByCodePoints(0, 1)).toUpperCase();
        p.setColor(Color.luminance(destaque) > .36f ? 0xFF14121C : 0xFFFFFFFF); p.setTextAlign(Paint.Align.CENTER); p.setTextSize(t * .46f); p.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL));
        q.drawText(i, t / 2f, t / 2f - (p.ascent() + p.descent()) / 2, p);
        return b;
    }

    // ---------- o fundo ----------
    private static Context app;
    static void prepara(Context c) { app = c.getApplicationContext(); }
    private static Bitmap fundo(int w, int h, int[] f, boolean nuvens, boolean noite) {
        Bitmap b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        Canvas q = new Canvas(b);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG | Paint.DITHER_FLAG);
        p.setShader(nuvens ? new LinearGradient(0, 0, 0, h, f, null, Shader.TileMode.CLAMP) : new LinearGradient(0, 0, w, h, f, null, Shader.TileMode.CLAMP));
        q.drawRect(0, 0, w, h, p);
        if (!nuvens) return b;
        p.setShader(null);
        p.setAlpha(noite ? 200 : 225);
        nuvem(q, p, noite ? R.drawable.nuvem_a_escuro : R.drawable.nuvem_a_claro, w * .30f, h * .98f, Math.max(w * .95f, h * .8f));
        nuvem(q, p, noite ? R.drawable.nuvem_c_escuro : R.drawable.nuvem_c_claro, w * .92f, h * .10f, Math.max(w * .7f, h * .6f));
        return b;
    }
    private static void nuvem(Canvas q, Paint p, int qual, float x, float y, float larga) {
        Bitmap n = BitmapFactory.decodeResource(app.getResources(), qual);
        float alta = larga * n.getHeight() / n.getWidth();
        q.drawBitmap(n, null, new RectF(x - larga / 2, y - alta / 2, x + larga / 2, y + alta / 2), p);
    }

    // ---------- abrir o FortyPlanner ----------
    static PendingIntent abre(Context c, String pacote, String onde, int n) {
        Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(Ponte.ORIGEM + "/fortyplanner/" + onde)).setPackage(pacote).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        return PendingIntent.getActivity(c, n, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }
    /** O FortyPlanner instalado no ecrã principal; sem ele, o Chrome, que guarda os mesmos dados. */
    static String forty(Context c) {
        String chrome = null;
        for (ResolveInfo a : c.getPackageManager().queryIntentActivities(new Intent(Intent.ACTION_VIEW, Uri.parse(Ponte.ORIGEM + "/fortyplanner/")), PackageManager.MATCH_ALL)) {
            String p = a.activityInfo.packageName;
            if (p.startsWith("org.chromium.webapk")) return p;
            if (p.equals("com.android.chrome")) chrome = p;
        }
        return chrome;
    }

    private void pinta(RemoteViews v, int id) { v.setInt(id, "setColorFilter", caixa | 0xFF000000); v.setInt(id, "setImageAlpha", caixa >>> 24); }
    private static String maiuscula(String s) { return s.substring(0, 1).toUpperCase() + s.substring(1); }
    private static int cor(JSONObject o, String k, int se) { return cor(o.optString(k), se); }
    private static int cor(String s, int se) { try { return Color.parseColor(s); } catch (RuntimeException x) { return se; } }
}
