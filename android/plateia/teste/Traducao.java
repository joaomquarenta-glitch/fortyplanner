package pt.fortyplanner.plateia;
import java.util.*;
/** A parte da tradução que não precisa do telemóvel: partir em frases, repartir, escolher e arranjar. */
public class Traducao{static int mau;static void v(String q,Object a,Object b){if(!Objects.equals(a,b)){mau++;System.out.println("MAU "+q+": "+a+" em vez de "+b);}}
public static void main(String[] a){
List<Tradutor.Frase> f=Tradutor.frases(Arrays.asList("The body was found by the cleaner","and it was called in at 8.25.","PHONE RINGS","- Hello?\n- NO!","MAN: Mr. Scott. Come in.","I'll go"));
StringBuilder s=new StringBuilder();for(Tradutor.Frase x:f)s.append(x.onde).append(x.nova?"-":"").append(x.en).append("|");v("frases",s.toString(),"[0, 1]The body was found by the cleaner and it was called in at 8.25.|[3]-Hello?|[3]-NO!|[4]Mr Scott.|[4]Come in.|[5]I'll go|");
v("reparte",String.join("|",Tradutor.reparte("O corpo foi encontrado de manhã, e telefonaram às 8h25.",Arrays.asList(33,29))),"O corpo foi encontrado de manhã,|e telefonaram às 8h25.");
v("reparte curta",String.join("|",Tradutor.reparte("Sim.",Arrays.asList(5,5,5))),"Sim.||");
v("melhor",Tradutor.melhor("-0.5\tVocê está bem?\n-0.6\tEstás bem?\n"),"Estás bem?");v("nada",Tradutor.melhor(""),"");
v("gerúndio",Tradutor.arranja("He is waiting","ele está esperando e estava pondo a mesa",null,null),"Ele está a esperar e estava a pôr a mesa");
v("indo",Tradutor.arranja("I was going","Eu estava indo para casa",null,null),"Eu estava a ir para casa");v("reticências",Tradutor.frases(Arrays.asList("Now. ..Raymond Starr.")).get(1).en,"Raymond Starr.");v("nome",Tradutor.arranja("As Patience thought.","Como pensava a paciência.","Patience","Paciência"),"Como pensava a Patience.");v("não nome",Tradutor.arranja("Have patience.","Tem paciência.","Patience","Paciência"),"Tem paciência.");
v("libras",Tradutor.dizivel("He took £8,000."),"He took 8,000 pounds.");v("limpa",Tradutor.limpa("[door slams]\n♪ ♪"),"");
List<Legendas.Fala> en=new ArrayList<>();for(int i=0;i<6;i++)en.add(new Legendas.Fala(i*1000,i*1000+900,"x"));List<Legendas.Fala> r=Tradutor.monta(en,f,new String[]{"O corpo foi encontrado pela empregada, e avisaram às 8h25.","Estou?","NÃO!",null,"Entre.","Eu vou"});
s=new StringBuilder();for(Legendas.Fala x:r)s.append(x.de/1000).append(":").append(x.diz.toString().replace("\n","/")).append("|");v("monta",s.toString(),"0:O corpo foi encontrado pela empregada,|1:e avisaram às 8h25.|3:- Estou?/- NÃO!|4:Entre.|5:Eu vou|");
System.out.println(mau==0?"tradução: tudo certo":mau+" maus");if(mau>0)System.exit(1);}}
