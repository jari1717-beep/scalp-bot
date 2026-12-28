/* Ein Tipp pro Spiel: beide Teams Punkt fuer Punkt vergleichen, daraus den Tipp ableiten. Schwellen wie im Rueckblick (wettradar-test).
   Wird von der Seite und vom stuendlichen Abgleich benutzt. */
(function(g){
const E=g.ENG,W=.5,MIN=1.2;
const ok=i=>i==='1x2'||i==='dc'||i==='btts'||/^ou\d/.test(i);
const av=v=>{v=v.filter(x=>x!=null&&isFinite(x));return v.length?v.reduce((a,b)=>a+b,0)/v.length:null};
function view(X,t){return X.filter(r=>r[1]===t||r[2]===t).sort((a,b)=>a[0]<b[0]?1:-1).map(r=>{const h=r[1]===t,o={d:r[0],h,f:h?r[3]:r[4],g:h?r[4]:r[3],z:h?r[9]:r[10],zg:h?r[10]:r[9]};o.p=o.f>o.g?3:o.f===o.g?1:0;return o})}
/* Vergleich: Zeilen {l Name, h Wert Heim, a Wert Gast, s 1 Heim besser / -1 Gast besser / 0 gleich} */
function duel(X,m){if(!X?.length)return null;const last=X.reduce((a,r)=>r[0]>a?r[0]:a,''),S0=(+last.slice(0,4)-(+last.slice(5,7)<7?1:0))+'-07-01',a=view(X,m.h),b=view(X,m.a);if(a.length<5||b.length<5)return null;
 const alt=Date.parse(last)-120*864e5;if(Date.parse(a[0].d)<alt||Date.parse(b[0].d)<alt)return null; /* spielt nicht mehr in dieser Liga */
 const n=(v,c)=>v.slice(0,c),R=[],T=[],add=(l,x,y,e,inv,n)=>{if(x==null||y==null)return;const d=inv?y-x:x-y;R.push({l,h:x,a:y,s:d>e?1:d<-e?-1:0,n})};
 add('Tabelle',av(a.filter(o=>o.d>=S0).map(o=>o.p)),av(b.filter(o=>o.d>=S0).map(o=>o.p)),.2,0,'Punkte pro Spiel');
 add('Form 5 Spiele',av(n(a,5).map(o=>o.p)),av(n(b,5).map(o=>o.p)),.4,0,'Punkte pro Spiel');
 add('Form 10 Spiele',av(n(a,10).map(o=>o.p)),av(n(b,10).map(o=>o.p)),.25,0,'Punkte pro Spiel');
 add('Heim/Auswärts',av(n(a,15).filter(o=>o.h).map(o=>o.p)),av(n(b,15).filter(o=>!o.h).map(o=>o.p)),.3,0,'Punkte zu Hause gegen Punkte auswärts');
 add('Angriff',av(n(a,10).map(o=>o.f)),av(n(b,10).map(o=>o.f)),.25,0,'Tore pro Spiel');
 add('Abwehr',av(n(a,10).map(o=>o.g)),av(n(b,10).map(o=>o.g)),.25,1,'Gegentore pro Spiel');
 const q=v=>av(n(v,10).map(o=>o.z==null||o.zg==null?null:o.z-o.zg));add('Schüsse aufs Tor',q(a),q(b),.75,0,'Überschuss pro Spiel');
 const V=X.filter(r=>(r[1]===m.h&&r[2]===m.a)||(r[1]===m.a&&r[2]===m.h)),w=V.map(r=>Math.sign(r[1]===m.h?r[3]-r[4]:r[4]-r[3]));
 if(V.length>=2){const d=av(w);R.push({l:'Direktduelle',h:w.filter(x=>x>0).length,a:w.filter(x=>x<0).length,s:d>.3?1:d<-.3?-1:0,n:`Siege in ${V.length} Spielen`,v:V.length})}
 const A=X.filter(r=>r[0]>=S0),two=f=>{const p=f(a),r=f(b);return p==null||r==null?null:(p+r)/2},tor=(l,x,y,e,n)=>{if(x!=null&&y!=null)T.push({l,x,y,s:x-y>e?1:x-y<-e?-1:0,n})};
 tor('Tore letzte 10',two(v=>av(n(v,10).map(o=>o.f+o.g))),av(A.map(r=>r[3]+r[4])),.15);tor('Schüsse aufs Tor',two(v=>av(n(v,10).map(o=>o.z==null?null:o.z+o.zg))),av(A.map(r=>r[9]==null?null:r[9]+r[10])),.4);
 tor('Spiele mit 3+ Toren',two(v=>av(n(v,15).map(o=>+(o.f+o.g>2)))),av(A.map(r=>+(r[3]+r[4]>2))),.05,1);if(V.length)tor('Tore in Direktduellen',av(V.map(r=>r[3]+r[4])),2.7,.4);
 const sum=L=>L.length?L.reduce((t,r)=>t+r.s,0)/L.length:0;
 return{R,T,d:sum(R),t:sum(T),h:R.filter(r=>r.s>0).length,a:R.filter(r=>r.s<0).length,fh:n(a,5).map(o=>o.p).reverse(),fa:n(b,5).map(o=>o.p).reverse()}}
/* Regel vom 28.12.2026: Die Teamstaerke aus allen Resultaten (gewichtet nach Gegner, Heimvorteil und Alter) bestimmt den Tipp, der Vergleich erklaert ihn.
   Treffer je 100 im Rueckblick 2026/27 ohne Quoten, Tag fuer Tag nur mit frueheren Resultaten: 2439 Spiele aus 18 Ligen.
   Gleich viele Siegtipps: 74 statt 64 Treffer gegenueber dem reinen Zaehlen der Vergleiche. */
const SCHWACH=/^(Liga Portugal 2|A-League)/,HIST={s65:85,s55:68,dc:77,gegen:68,gleich:65,schwach:62};
function pick(m,L,X,fix,liga){const schwach=SCHWACH.test(liga||m.liga||'');const mo=E.model(L,m.h,m.a),mk=E.market(m.q);if(!mk)return null;const S=E.states(...E.blend(mo,mk,W)),mkT=(i,k,o)=>{const p=E.prob(S,i,k);return p?{i,k,o:o||+m.q[i]?.[k]||null,p:p[0]}:null},C=[];
 for(const i in m.q)if(ok(i))for(const k in m.q[i]){const o=+m.q[i][k];if(o>=MIN){const c=mkT(i,k,o);if(c)C.push(c)}}C.sort((a,b)=>b.p-a.p);
 const D=mo?duel(X,m):null;let z=null,kl='ohne',h=null,warn=0,s=0,pm=null;
 if(D&&mo){const S0=E.states(...mo),a=E.prob(S0,'1x2','1')[0],b=E.prob(S0,'1x2','2')[0];s=a>=b?1:-1;pm=Math.max(a,b);const w=s>0?'1':'2',dc=s>0?'1X':'X2',o=+m.q['1x2']?.[w];
  kl=pm>=.55?'klar':pm>=.4?'leicht':'gleich';
  if(schwach){z=mkT('dc',dc);h=HIST.schwach;warn=2}
  else if(kl==='klar'&&o<=2.5){z=mkT('1x2',w);h=pm>=.65?HIST.s65:HIST.s55}
  else{z=mkT('dc',dc);if(kl==='klar')warn=1;else h=kl==='gleich'?HIST.gleich:pm<.5&&D.d*s<=-.2?HIST.gegen:HIST.dc}
 }else z=C[0];
 if(!z)return null;if(fix&&(fix.i!==z.i||fix.k!==z.k)){const f=mkT(fix.i,fix.k);if(f){z=f;h=null;warn=0;kl=fix.kl||kl;pm=null;s=/^(1|1X)$/.test(fix.k)?1:/^(2|X2)$/.test(fix.k)?-1:s}}
 const st=D?Math.abs(D.d):0,c=!D?[]:/^ou/.test(z.i)?D.T.map(r=>[r.l,r.s===(z.k==='O'?1:-1)]):/^(1|1X)$/.test(z.k)?D.R.map(r=>[r.l,r.s>0]):/^(2|X2)$/.test(z.k)?D.R.map(r=>[r.l,r.s<0]):[];
 return{...z,mo:!!mo,kl,st,s,pm,hist:h,warn,D,c,alt:C.filter(t=>t.i!==z.i||t.k!==z.k).slice(0,3)}}
/* Endstand -> eingetroffen? */
const hit=(i,k,x,y)=>!!E.by[i].sel.find(s=>s.k===k).fn({a:x,b:y,c:0,d:0,H:x,A:y});
g.PICK={pick,duel,hit,MIN};
})(typeof window==='undefined'?globalThis:window);
