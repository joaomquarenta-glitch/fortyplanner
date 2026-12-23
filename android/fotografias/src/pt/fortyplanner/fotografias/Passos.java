package pt.fortyplanner.fotografias;

import android.annotation.TargetApi;
import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.health.connect.AggregateRecordsGroupedByPeriodResponse;
import android.health.connect.AggregateRecordsRequest;
import android.health.connect.HealthConnectException;
import android.health.connect.HealthConnectManager;
import android.health.connect.LocalTimeRangeFilter;
import android.health.connect.datatypes.StepsRecord;
import android.os.Build;
import android.os.OutcomeReceiver;
import android.util.Base64;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.time.LocalDate;
import java.time.Period;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Lê no Health Connect os passos dos últimos dias e deixa-os na conta do FortyPlanner (js/passos.js), cifrados: só este telemóvel e o FortyPlanner têm a chave.
 * O código e a chave chegam uma vez, pelo botão «Ligar» (Ligar.java), e ficam na pasta privada desta app.
 * O próprio Android conta os passos, desde que alguma app tenha autorização para os ler. Um relógio que escreva no Health Connect entra na mesma conta, sem repetir.
 */
final class Passos {
    static final String LER = "android.permission.health.READ_STEPS", FECHADA = "android.permission.health.READ_HEALTH_DATA_IN_BACKGROUND";
    private static final String ONDE = "https://wciykayydkunczegjenz.supabase.co/rest/v1/rpc/planner_passos_poe", PUBLICA = "sb_publishable__giiy-Dgr_E60GbfSjf8Iw_Z-33EfTG";
    private static final String FORMA = "[A-Za-z0-9_-]{43}"; // 32 bytes
    private static final int DIAS = 8, TAREFA = 7;
    enum Fim { FEITO, SEM_AUTORIZACAO, SEM_REDE, SEM_SAUDE, DESLIGADO }

    private static SharedPreferences prefs(Context c) { return c.getSharedPreferences("passos", Context.MODE_PRIVATE); }

    static boolean ha(Context c) { return Build.VERSION.SDK_INT >= 34 && c.getSystemService(HealthConnectManager.class) != null; }
    static boolean pode(Context c, String a) { return c.checkSelfPermission(a) == PackageManager.PERMISSION_GRANTED; }
    static boolean ligado(Context c) { return prefs(c).contains("t"); }
    static boolean certo(String t, String k) { return t != null && k != null && t.matches(FORMA) && k.matches(FORMA); }
    static boolean outro(Context c, String t) { return ligado(c) && !t.equals(prefs(c).getString("t", "")); }
    static void liga(Context c, String t, String k) { prefs(c).edit().putString("t", t).putString("k", k).remove("mandado").commit(); }

    /** De meia em meia hora, também depois de reiniciar o telemóvel. O Android escolhe o momento certo para poupar bateria.
     *  Sem exigir rede: isso pedia uma autorização que esta app não tem; se não houver internet, segue na vez seguinte. */
    static void agenda(Context c) {
        JobScheduler j = c.getSystemService(JobScheduler.class);
        if (j.getPendingJob(TAREFA) != null) return;
        j.schedule(new JobInfo.Builder(TAREFA, new ComponentName(c, Conta.class)).setPeriodic(30 * 60_000L).setPersisted(true).build());
    }

    static void jaEDepois(Context c) {
        Context a = c.getApplicationContext();
        if (!ligado(a) || !ha(a)) return;
        agenda(a);
        new Thread(() -> manda(a)).start();
    }

    /** Os passos de hoje na última leitura, ou -1. */
    static long hoje(Context c) {
        SharedPreferences p = prefs(c);
        return LocalDate.now().toString().equals(p.getString("dia", "")) ? p.getLong("hoje", 0) : -1;
    }

    static synchronized Fim manda(Context c) {
        if (!ha(c)) return Fim.SEM_SAUDE;
        if (!pode(c, LER)) return Fim.SEM_AUTORIZACAO;
        SharedPreferences p = prefs(c);
        String t = p.getString("t", null), k = p.getString("k", null);
        if (t == null || k == null) return Fim.DESLIGADO;
        try {
            JSONObject dias = le(c);
            String hoje = LocalDate.now().toString(), novo = dias.toString();
            p.edit().putString("dia", hoje).putLong("hoje", dias.optLong(hoje, 0)).commit();
            if (novo.equals(p.getString("mandado", ""))) return Fim.FEITO;
            byte[] iv = new byte[12];
            new SecureRandom().nextBytes(iv);
            Cipher z = Cipher.getInstance("AES/GCM/NoPadding");
            z.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(Base64.decode(k, Base64.URL_SAFE), "AES"), new GCMParameterSpec(128, iv));
            byte[] cifrado = z.doFinal(new JSONObject().put("dias", dias).toString().getBytes(StandardCharsets.UTF_8)), tudo = new byte[12 + cifrado.length];
            System.arraycopy(iv, 0, tudo, 0, 12);
            System.arraycopy(cifrado, 0, tudo, 12, cifrado.length);
            String r = pede(new JSONObject().put("segredo", t).put("novos", Base64.encodeToString(tudo, Base64.NO_WRAP)).toString()).trim();
            if (r.equals("false")) { // os passos foram desligados no FortyPlanner
                p.edit().clear().commit();
                c.getSystemService(JobScheduler.class).cancel(TAREFA);
                return Fim.DESLIGADO;
            }
            if (!r.equals("true")) return Fim.SEM_REDE;
            p.edit().putString("mandado", novo).commit();
            return Fim.FEITO;
        } catch (IOException x) { return Fim.SEM_REDE;
        } catch (InterruptedException x) { Thread.currentThread().interrupt(); return Fim.SEM_SAUDE;
        } catch (GeneralSecurityException | JSONException | java.util.concurrent.ExecutionException | java.util.concurrent.TimeoutException | RuntimeException x) { return Fim.SEM_SAUDE; }
    }

    /** {"2026-12-23": 5120, …}: só os dias com passos. O Health Connect junta o telemóvel e o relógio sem contar duas vezes. */
    @TargetApi(34)
    private static JSONObject le(Context c) throws JSONException, InterruptedException, java.util.concurrent.ExecutionException, java.util.concurrent.TimeoutException {
        LocalDate hoje = LocalDate.now();
        LocalTimeRangeFilter quando = new LocalTimeRangeFilter.Builder().setStartTime(hoje.minusDays(DIAS - 1).atStartOfDay()).setEndTime(hoje.plusDays(1).atStartOfDay()).build();
        CompletableFuture<List<AggregateRecordsGroupedByPeriodResponse<Long>>> f = new CompletableFuture<>();
        c.getSystemService(HealthConnectManager.class).aggregateGroupByPeriod(new AggregateRecordsRequest.Builder<Long>(quando).addAggregationType(StepsRecord.STEPS_COUNT_TOTAL).build(), Period.ofDays(1), Runnable::run,
            new OutcomeReceiver<List<AggregateRecordsGroupedByPeriodResponse<Long>>, HealthConnectException>() {
                @Override public void onResult(List<AggregateRecordsGroupedByPeriodResponse<Long>> r) { f.complete(r); }
                @Override public void onError(HealthConnectException x) { f.completeExceptionally(x); }
            });
        JSONObject dias = new JSONObject();
        for (AggregateRecordsGroupedByPeriodResponse<Long> d : f.get(20, TimeUnit.SECONDS)) {
            Long n = d.get(StepsRecord.STEPS_COUNT_TOTAL);
            if (n != null && n > 0) dias.put(d.getStartTime().toLocalDate().toString(), n.longValue());
        }
        return dias;
    }

    private static String pede(String corpo) throws IOException {
        HttpURLConnection h = (HttpURLConnection) new URL(ONDE).openConnection();
        try {
            h.setConnectTimeout(8000); h.setReadTimeout(8000);
            h.setRequestMethod("POST"); h.setDoOutput(true);
            h.setRequestProperty("Content-Type", "application/json"); h.setRequestProperty("apikey", PUBLICA);
            try (OutputStream s = h.getOutputStream()) { s.write(corpo.getBytes(StandardCharsets.UTF_8)); }
            if (h.getResponseCode() != 200) throw new IOException("resposta " + h.getResponseCode());
            ByteArrayOutputStream b = new ByteArrayOutputStream();
            try (InputStream i = h.getInputStream()) { byte[] m = new byte[256]; for (int n; (n = i.read(m)) > 0 && b.size() < 4096; ) b.write(m, 0, n); }
            return b.toString("UTF-8");
        } finally { h.disconnect(); }
    }

    private Passos() { }
}
