package pt.fortyplanner.plateia;
import java.util.*;import java.nio.file.*;import org.json.*;
public class T{static int mau;static void v(String q,Object a,Object b){if(!Objects.equals(a,b)){mau++;System.out.println("MAU "+q+": "+a+" em vez de "+b);}}
static void n(String s,String t,int ano,int se,int ep){Legendas.Nome n=Legendas.nome(s);v(s,n.titulo+"|"+n.ano+"|"+n.serie+"|"+n.episodio,t+"|"+ano+"|"+se+"|"+ep);}
public static void main(String[] a)throws Exception{
n("The.Matrix.1999.1080p.BluRay.x264-GRP.mkv","The Matrix",1999,-1,-1);n("Blade Runner 2049 (2017)","Blade Runner 2049",2017,-1,-1);n("Blade.Runner.2049.2017.2160p.UHD.BluRay.x265.mkv","Blade Runner 2049",2017,-1,-1);
n("2001.A.Space.Odyssey.1968.720p.mkv","2001 A Space Odyssey",1968,-1,-1);n("1917.2019.1080p.WEB-DL.mkv","1917",2019,-1,-1);n("Breaking.Bad.S01E02.720p.HDTV.mkv","Breaking Bad",0,1,2);n("The Office (US) - 2x05 - Halloween","The Office (US)",0,2,5);n("Fargo.2014.S01E03.1080p.mkv","Fargo",2014,1,3);n("Inception","Inception",0,-1,-1);n("Dune: Part Two (2024)","Dune: Part Two",2024,-1,-1);n("[TGx] Heat.1995.REMASTERED.1080p.mkv","Heat",1995,-1,-1);n("Se7en (1995)","Se7en",1995,-1,-1);n("1917","1917",0,-1,-1);n("Mr. Robot S02E10","Mr. Robot",0,2,10);n("www.site.com - Alien.1979.720p.mkv","Alien",1979,-1,-1);n("The Killing S01E01","The Killing",0,1,1);
v("utf8",Legendas.letras("ação".getBytes("UTF-8")),"ação");v("1252",Legendas.letras("ação à noite".getBytes("windows-1252")),"ação à noite");
v("hash",Legendas.marca(131072,new byte[65536],new byte[65536]),"0000000000020000");
v("xm5",Som.xm5("WH-1000XM5"),true);v("xm4",Som.xm5("WH-1000XM4"),false);
v("quente",Vigia.decide(0,.96f,0,80,false,false),2);v("morno",Vigia.decide(0,.86f,0,80,false,false),1);v("fresco",Vigia.decide(2,.5f,0,80,false,false),0);v("a arrefecer",Vigia.decide(2,.9f,0,80,false,false),2);v("nan",Vigia.decide(0,Float.NaN,0,80,false,false),0);v("pouca",Vigia.decide(0,.3f,0,20,false,false),2);v("pouca a carregar",Vigia.decide(0,.3f,0,20,true,false),0);
JSONArray l=new JSONArray("[{url:'http://a',lang:'pob'},{url:'http://b',lang:'eng'},{url:'http://c',lang:'por'}]");List<Legendas.Achada> r=Legendas.lista(l);v("lista",r.size()+r.get(0).url+r.get(1).brasil,"2http://ctrue");
for(String s:new String[]{"The Matrix (1999)","Blade.Runner.2049.2017.mkv","Breaking Bad S01E02","Dune: Part Two (2024)","Heat (1995)"}){Legendas.Nome n=Legendas.nome(s);System.out.println(s+" → "+Legendas.imdb(n));}
System.out.println(mau==0?"tudo certo":mau+" maus");}}
