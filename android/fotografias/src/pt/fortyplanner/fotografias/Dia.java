package pt.fortyplanner.fotografias;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

/** O que o widget mostra a uma certa hora, tirado do resumo que vem do FortyPlanner (a forma está em js/widget.js). */
final class Dia {
    static final String[] SEMANA = {"Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"};
    static final String[] MESES = {"janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"};
    static final int EVENTO = 0, TOP = 1, TAREFA = 2;

    static final class Linha {
        final int tipo; final String titulo, sub, cor;
        Linha(int tipo, String titulo, String sub, String cor) { this.tipo = tipo; this.titulo = titulo; this.sub = sub; this.cor = cor; }
    }

    final LocalDateTime agora;
    final LocalDate data;
    final List<Linha> hoje = new ArrayList<>(), depois = new ArrayList<>();
    final String feriado;
    /** Quando é que isto muda: o fim ou o começo do próximo evento, ou a meia-noite. */
    LocalDateTime muda;
    // aniversário
    String nome = "", foto = "";
    int faltam = -1, idade = 0;
    LocalDate anos;

    Dia(JSONObject r, LocalDateTime agora) {
        this.agora = agora;
        data = agora.toLocalDate();
        muda = data.plusDays(1).atStartOfDay();
        JSONObject dias = r.optJSONObject("dias");
        if (dias == null) dias = new JSONObject();
        JSONObject d = dias.optJSONObject(data.toString());
        feriado = d == null ? "" : d.optString("f");
        if (d != null) {
            for (JSONArray e : listas(d.optJSONArray("e"))) evento(e);
            JSONArray t = d.optJSONArray("t");
            for (int i = 0; t != null && i < t.length(); i++) hoje.add(new Linha(TOP, t.optString(i), "Top 3 de hoje", ""));
        }
        List<JSONArray> tarefas = listas(r.optJSONArray("tarefas"));
        for (JSONArray t : tarefas) if (t.optString(0).compareTo(data.toString()) <= 0) hoje.add(new Linha(TAREFA, t.optString(1), "Tarefa", ""));
        for (int i = 1; i <= 21 && depois.size() < 12; i++) {
            LocalDate q = data.plusDays(i);
            JSONObject o = dias.optJSONObject(q.toString());
            String quando = i == 1 ? "Amanhã" : i < 7 ? SEMANA[q.getDayOfWeek().getValue() - 1] : q.getDayOfMonth() + " de " + MESES[q.getMonthValue() - 1];
            if (o != null) for (JSONArray e : listas(o.optJSONArray("e"))) depois.add(new Linha(EVENTO, e.optString(2), e.optString(0).isEmpty() ? quando : quando + ", " + e.optString(0), e.optString(3)));
            for (JSONArray t : tarefas) if (t.optString(0).equals(q.toString())) depois.add(new Linha(TAREFA, t.optString(1), quando, ""));
        }
        aniversario(r.optJSONArray("anos"));
    }

    private void evento(JSONArray e) {
        String i = e.optString(0), f = e.optString(1);
        LocalTime de = hora(i), ate = hora(f);
        if (de == null) { hoje.add(new Linha(EVENTO, e.optString(2), "Dia inteiro", e.optString(3))); return; }
        // Sem hora de fim, fica à vista mais uma hora. Um fim antes do começo é no dia seguinte.
        LocalDateTime a = data.atTime(de), b = ate == null ? a.plusHours(1) : ate.isAfter(de) ? data.atTime(ate) : data.plusDays(1).atTime(ate);
        if (!b.isAfter(agora)) return;
        boolean decorre = !a.isAfter(agora);
        LocalDateTime m = decorre ? b : a;
        if (m.isBefore(muda)) muda = m;
        hoje.add(new Linha(EVENTO, e.optString(2), decorre ? ate == null ? "Agora, desde as " + i : "Até às " + f : ate == null ? i : i + " – " + f, e.optString(3)));
    }

    private void aniversario(JSONArray l) {
        List<JSONObject> quem = new ArrayList<>();
        for (int i = 0; l != null && i < l.length(); i++) {
            JSONObject p = l.optJSONObject(i);
            if (p == null || p.optInt("m") < 1 || p.optInt("m") > 12 || p.optInt("d") < 1) continue;
            LocalDate q = em(p, data.getYear());
            if (q.isBefore(data)) q = em(p, data.getYear() + 1);
            if (anos == null || q.isBefore(anos)) { anos = q; quem.clear(); }
            if (q.equals(anos)) quem.add(p);
        }
        if (quem.isEmpty()) return;
        faltam = (int) ChronoUnit.DAYS.between(data, anos);
        JSONObject p = quem.get(0);
        foto = p.optString("f");
        nome = p.optString("n");
        if (quem.size() == 1) { if (p.optInt("a") > 0) idade = anos.getYear() - p.optInt("a"); } else nome += quem.size() == 2 ? " e " + quem.get(1).optString("n") : " e mais " + (quem.size() - 1);
        varios = quem.size() > 1;
    }
    private boolean varios;

    String faz() { return (varios ? "fazem" : "faz") + (idade > 0 ? " " + idade + (idade == 1 ? " ano" : " anos") : " anos"); }
    String quando() { return faltam == 0 ? "hoje" : faltam == 1 ? "amanhã" : "em " + faltam + " dias"; }

    // 29 de fevereiro passa a 28 nos anos que não são bissextos.
    private static LocalDate em(JSONObject p, int ano) { LocalDate m = LocalDate.of(ano, p.optInt("m"), 1); return m.withDayOfMonth(Math.min(p.optInt("d"), m.lengthOfMonth())); }
    private static LocalTime hora(String s) { try { return LocalTime.parse(s); } catch (RuntimeException x) { return null; } }
    private static List<JSONArray> listas(JSONArray a) { List<JSONArray> l = new ArrayList<>(); for (int i = 0; a != null && i < a.length(); i++) { JSONArray x = a.optJSONArray(i); if (x != null) l.add(x); } return l; }
}
