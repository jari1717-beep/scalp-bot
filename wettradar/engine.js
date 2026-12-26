/* Rechenkern: Torverteilung je Halbzeit -> Wahrscheinlichkeit jeder Sporttip-Wettart. */
(function(g){
const K=6,RHO=-.1,HZ=.442;
const f=[1];for(let i=1;i<30;i++)f[i]=f[i-1]*i;
const pois=(k,l)=>Math.exp(-l)*l**k/f[k],C=(n,k)=>k<0||k>n?0:f[n]/f[k]/f[n-k];
const tau=(x,y,l,m)=>x+y>2||x>1||y>1?1:x&&y?1-RHO:x?1+m*RHO:y?1+l*RHO:1-l*m*RHO;
/* alle Spielverlaeufe a:b in HZ1, c:d in HZ2 */
/* Handle statt Liste: die 2401 Verlaeufe werden bei Bedarf erzeugt, nur die letzten 24 bleiben im Speicher */
const LRU=new Map();
function states(l1,l2){return{l1,l2,[Symbol.iterator](){const k=l1+'|'+l2;let S=LRU.get(k);if(S)LRU.delete(k);else S=build(l1,l2);LRU.set(k,S);if(LRU.size>24)LRU.delete(LRU.keys().next().value);return S[Symbol.iterator]()}}}
function build(l1,l2){const S=[],p=[l1*HZ,l2*HZ,l1*(1-HZ),l2*(1-HZ)].map(l=>[...Array(K+1)].map((_,k)=>pois(k,l)));let t=0;
 for(let a=0;a<=K;a++)for(let b=0;b<=K;b++)for(let c=0;c<=K;c++)for(let d=0;d<=K;d++){const H=a+c,A=b+d,w=p[0][a]*p[1][b]*p[2][c]*p[3][d]*tau(H,A,l1,l2);t+=w;S.push({w,a,b,c,d,H,A})}
 for(const s of S)s.w/=t;return S}
const x3=(h,a)=>h>a?'1':h<a?'2':'X',DC={'1X':'1X','12':'12','X2':'X2'},n1=v=>String(v).replace('.',',');
const M=[],add=(id,grp,name,sel)=>M.push({id,grp,name,sel});
const S=(k,l,fn)=>({k,l,fn});
const X=[['1','1'],['X','X'],['2','2']],JN=fn=>[S('J','Ja',fn),S('N','Nein',s=>!fn(s))],OU=(v,n)=>[S('O','Over '+n1(n),s=>v(s)>n),S('U','Under '+n1(n),s=>v(s)<n)];
const asi=(diff,line)=>{const one=(d,l)=>d+l>0?[1,0]:d+l===0?[0,1]:[0,0],q=Math.abs(line*4%2)===1;return s=>{const d=diff(s);if(!q)return one(d,line);const u=one(d,line-.25),v=one(d,line+.25);return[(u[0]+v[0])/2,(u[1]+v[1])/2]}};
const sg=v=>(v>0?'+':v<0?'−':'')+n1(Math.abs(v));
/* Teil des Spiels: ganzes Spiel, 1. oder 2. Halbzeit */
const P=[['','',s=>s.H,s=>s.A],['h1-','1. Halbzeit – ',s=>s.a,s=>s.b],['h2-','2. Halbzeit – ',s=>s.c,s=>s.d]];
P.forEach(([p,N,h,a],i)=>{const full=!i,G=full?'Ergebnis':'Halbzeit',tot=s=>h(s)+a(s),df=s=>h(s)-a(s),bt=s=>h(s)>0&&a(s)>0;
 add(p+'1x2',full?'Top':G,full?'Endergebnis':`Wer gewinnt die ${i}. Halbzeit?`,X.map(([k,l])=>S(k,l,s=>x3(h(s),a(s))===k)));
 for(const n of full?[.5,1.5,2.5,3.5,4.5,5.5,6.5]:[.5,1.5,2.5])add(p+'ou'+n,full&&n===2.5?'Top':full?'Over/Under':G,N+'Over/Under '+n1(n),OU(tot,n));
 add(p+'btts',full?'Top':G,N+'Erzielen beide Teams ein Tor?',JN(bt));
 add(p+'dc',G,N+'Doppelte Chance',Object.keys(DC).map(k=>S(k,k,s=>k.includes(x3(h(s),a(s))))));
 add(p+'dnb',G,N+'2-Weg (bei Unentschieden Einsatz zurück)',[S('1','1',s=>[+(df(s)>0),+(df(s)===0)]),S('2','2',s=>[+(df(s)<0),+(df(s)===0)])]);
 for(const c of full?[-3,-2,-1,1,2,3]:[-1,1])add(p+'hc'+c,full?'Handicap':G,N+'Handicap '+(c<0?`0:${-c}`:`${c}:0`),X.map(([k,l])=>S(k,l,s=>x3(h(s)+c,a(s))===k)));
 for(const c of full?[-2.5,-1.5,-.5,.5,1.5,2.5]:[-1.5,-.5,.5,1.5])add(p+'h2'+c,full?'Handicap':G,N+'2-Weg Handicap '+sg(c),[S('1','1 ('+sg(c)+')',s=>df(s)+c>0),S('2','2 ('+sg(-c)+')',s=>df(s)+c<0)]);
 for(const c of full?[-2,-1.75,-1.25,-1,-.75,-.25,0,.25,.75,1,1.25,1.75,2]:[-1,-.75,-.25,0,.25,.75,1])add(p+'ah'+c,'Asiatisch',N+'Asiatisches Handicap '+sg(c),[S('1','1 ('+(sg(c)||0)+')',asi(df,c)),S('2','2 ('+(sg(-c)||0)+')',asi(s=>-df(s),-c))]);
 for(const n of full?[1,1.25,1.75,2,2.25,2.75,3,3.25,3.75,4]:[.75,1,1.25,1.75,2])add(p+'ao'+n,'Asiatisch',N+'Over/Under Asiatisch '+n1(n),[S('O','Over',asi(tot,-n)),S('U','Under',asi(s=>-tot(s),n))]);
 const R=[],m=full?5:3;for(let x=0;x<=m;x++)for(let y=0;y<=m;y++)R.push(S(x+':'+y,x+':'+y,s=>h(s)===x&&a(s)===y));add(p+'cs',full?'Resultat':G,N+'Resultat',R);
 const w1=s=>{const n=s.H+s.A,u=s.a+s.b,v=s.c+s.d;return i===2?(v?s.c/v:null):i===1?(u?s.a/u:null):u?s.a/u:v?s.c/v:null},w2=s=>{const u=s.a+s.b,v=s.c+s.d;return v?s.c/v:u?s.a/u:null};
 const tm=(id,nm,w,none)=>add(id,full?'Tore':G,nm,[S('1','1',s=>w(s)??0),S('0',none,s=>w(s)===null),S('2','2',s=>w(s)===null?0:1-w(s))]);
 tm(p+'t1',N+'Wer erzielt das 1. Tor?',w1,'Kein Tor');if(full)tm('tl','Wer erzielt das letzte Tor?',w2,'Kein Tor');
 [[1,h],[2,a]].forEach(([t,v])=>{for(const n of full?[.5,1.5,2.5,3.5]:[.5,1.5])add(p+`to${t}-`+n,full?'Tore':G,N+`Team ${t} – Over/Under ${n1(n)}`,OU(v,n));add(p+'cl'+t,full?'Tore':G,N+`Team ${t} ohne Gegentor`,JN(s=>(t===1?a(s):h(s))===0))});
 for(const n of full?[1.5,2.5,3.5,4.5]:[1.5])add(p+'xo'+n,full?'Kombiniert':G,N+'1-X-2 und Over/Under '+n1(n),X.flatMap(([k])=>['O','U'].map(z=>S(k+z,`${k} & ${z==='O'?'Over':'Under'}`,s=>x3(h(s),a(s))===k&&(tot(s)>n)===(z==='O')))));
 add(p+'xb',full?'Kombiniert':G,N+'1-X-2 und beide Teams erzielen ein Tor',X.flatMap(([k])=>['J','N'].map(z=>S(k+z,`${k} & ${z==='J'?'Ja':'Nein'}`,s=>x3(h(s),a(s))===k&&bt(s)===(z==='J')))));
 add(p+'db',full?'Kombiniert':G,N+'Doppelte Chance + beide Teams erzielen ein Tor',Object.keys(DC).flatMap(k=>['J','N'].map(z=>S(k+z,`${k} & ${z==='J'?'Ja':'Nein'}`,s=>k.includes(x3(h(s),a(s)))&&bt(s)===(z==='J')))));
 for(const m of full?[6]:[2,3])add(p+'ex'+m,full?'Tore':G,N+`Exakte Toranzahl (0–${m}+)`,[...Array(m+1)].map((_,n)=>S(''+n,n===m?n+'+':''+n,s=>n===m?tot(s)>=m:tot(s)===n)));
 add(p+'mg',full?'Tore':G,N+'Toranzahl (mehrere Optionen)',(full?[[1,2],[1,3],[1,4],[2,3],[2,4],[2,5],[3,4],[3,5],[3,6],[4,5],[4,6]]:[[1,2],[1,3],[2,3]]).map(([u,v])=>S(u+'-'+v,u+'–'+v,s=>tot(s)>=u&&tot(s)<=v)));
 add(p+'oe',full?'Tore':G,N+'Tore – Ungerade/Gerade',[S('U','Ungerade',s=>tot(s)%2===1),S('G','Gerade',s=>tot(s)%2===0)]);
});
const T=[[1,s=>s.H,s=>s.A,s=>s.a,s=>s.b,s=>s.c,s=>s.d],[2,s=>s.A,s=>s.H,s=>s.b,s=>s.a,s=>s.d,s=>s.c]];
/* fuehrt irgendwann mit 2 Toren: Spiegelungsprinzip */
const up2=(h,a)=>h-a>=2?1:C(h+a,a+2)/C(h+a,h);
add('2up','Ergebnis','Endergebnis – Vorzeitige Auszahlung (2up)',[S('1','Team 1',s=>s.H>s.A?1:up2(s.H,s.A)),S('X','X',s=>s.H===s.A),S('2','Team 2',s=>s.A>s.H?1:up2(s.A,s.H))]);
add('htft','Ergebnis','Halbzeit / Endstand',X.flatMap(([i])=>X.map(([j])=>S(i+'/'+j,i+'/'+j,s=>x3(s.a,s.b)===i&&x3(s.H,s.A)===j))));
for(const [t,H,A,a,b,c,d] of T){
 add('bh'+t,'Halbzeit',`Erzielt Team ${t} in beiden Halbzeiten ein Tor?`,JN(s=>a(s)>0&&c(s)>0));
 add('wn'+t,'Ergebnis',`Gewinnt Team ${t} zu Null?`,JN(s=>H(s)>0&&A(s)===0));
 add('wb'+t,'Halbzeit',`Gewinnt Team ${t} beide Halbzeiten?`,JN(s=>a(s)>b(s)&&c(s)>d(s)));
 add('we'+t,'Halbzeit',`Gewinnt Team ${t} mindestens eine Halbzeit?`,JN(s=>a(s)>b(s)||c(s)>d(s)));
 add('te'+t,'Tore',`Wie viele Tore erzielt Team ${t}?`,[0,1,2,3].map(n=>S(''+n,n===3?'3+':''+n,s=>n===3?H(s)>=3:H(s)===n)));
 add('tm'+t,'Tore',`Toranzahl Team ${t} (mehrere Optionen)`,[[1,2],[1,3],[2,3],[2,4]].map(([u,v])=>S(u+'-'+v,u+'–'+v,s=>H(s)>=u&&H(s)<=v)));
 add('tg'+t,'Tore',`Toranzahl Team ${t} – Ungerade/Gerade`,[S('U','Ungerade',s=>H(s)%2===1),S('G','Gerade',s=>H(s)%2===0)]);
}
add('bo2.5','Kombiniert','Beide Teams erzielen ein Tor + Over/Under 2,5',['J','N'].flatMap(z=>['O','U'].map(y=>S(z+y,`${z==='J'?'Ja':'Nein'} & ${y==='O'?'Over':'Under'}`,s=>(s.H>0&&s.A>0)===(z==='J')&&(s.H+s.A>2.5)===(y==='O')))));
for(const n of[1.5,2.5,3.5,4.5])add('do'+n,'Kombiniert','Doppelte Chance und Over/Under '+n1(n),Object.keys(DC).flatMap(k=>['O','U'].map(z=>S(k+z,`${k} & ${z==='O'?'Over':'Under'}`,s=>k.includes(x3(s.H,s.A))&&(s.H+s.A>n)===(z==='O')))));
add('bb','Halbzeit','1. Halbzeit / 2. Halbzeit – Erzielen beide Teams ein Tor?',['J','N'].flatMap(z=>['J','N'].map(y=>S(z+y,`${z==='J'?'Ja':'Nein'} / ${y==='J'?'Ja':'Nein'}`,s=>(s.a>0&&s.b>0)===(z==='J')&&(s.c>0&&s.d>0)===(y==='J')))));
add('ws','Tore','Welches Team erzielt ein Tor?',[S('1','Nur Team 1',s=>s.H>0&&!s.A),S('2','Nur Team 2',s=>s.A>0&&!s.H),S('B','Beide',s=>s.H>0&&s.A>0),S('0','Keines',s=>!s.H&&!s.A)]);
add('mh','Halbzeit','In welcher Halbzeit fallen mehr Tore?',[['1','1. Halbzeit'],['X','Gleich viele'],['2','2. Halbzeit']].map(([k,l])=>S(k,l,s=>x3(s.a+s.b,s.c+s.d)===k)));
add('bu','Halbzeit','Fallen in beiden Halbzeiten jeweils weniger als 1,5 Tore?',JN(s=>s.a+s.b<2&&s.c+s.d<2));
add('bv','Halbzeit','Fallen in beiden Halbzeiten jeweils mehr als 1,5 Tore?',JN(s=>s.a+s.b>1&&s.c+s.d>1));
add('rg','Tore','Toranzahl (0–1, 2–3, 4–5, 6+)',[[0,1],[2,3],[4,5],[6,99]].map(([u,v])=>S(''+u,v>9?'6+':u+'–'+v,s=>s.H+s.A>=u&&s.H+s.A<=v)));
add('hr','Ergebnis','2-Weg (bei Heimsieg Einsatz zurück)',[S('X','X',s=>[+(s.H===s.A),+(s.H>s.A)]),S('2','2',s=>[+(s.H<s.A),+(s.H>s.A)])]);
add('ar','Ergebnis','2-Weg (bei Auswärtssieg Einsatz zurück)',[S('1','1',s=>[+(s.H>s.A),+(s.H<s.A)]),S('X','X',s=>[+(s.H===s.A),+(s.H<s.A)])]);
for(const w of[10,15]){const L=[];for(let u=0;u<90;u+=w)L.push({k:`${u+1}-${u+w}`,l:`${u+1}–${u+w}. Min.`,P:S=>{const t=S.l1+S.l2,H=x=>x<=45?t*HZ*x/45:t*HZ+t*(1-HZ)*(x-45)/45;let z=0;for(const s of S)if(!s.H&&!s.A)z+=s.w;return(Math.exp(-H(u))-Math.exp(-H(u+w)))*(1-z)/(1-Math.exp(-t))}});L.push({k:'0',l:'Kein Tor',fn:s=>!s.H&&!s.A});add('mi'+w,'Tore',`Wann wird das 1. Tor erzielt? (${w} Min Intervall)`,L)}
const wf=s=>s.a+s.b?s.a/(s.a+s.b):s.c+s.d?s.c/(s.c+s.d):null;
add('sv','Kombiniert','Spielverlauf (Wer erzielt das 1. Tor & Endergebnis)',['1','2'].flatMap(z=>X.map(([k])=>S(z+k,`Team ${z} trifft zuerst & ${k}`,s=>{const w=wf(s);return w===null||x3(s.H,s.A)!==k?0:z==='1'?w:1-w}))).concat([S('0','Kein Tor',s=>!s.H&&!s.A)]));
[[1,s=>s.a>0&&s.b>0],[2,s=>s.c>0&&s.d>0]].forEach(([i,b])=>add('dh'+i,'Kombiniert',`Doppelte Chance (ganzes Spiel) + beide Teams erzielen ein Tor (${i}. Halbzeit)`,Object.keys(DC).flatMap(k=>['J','N'].map(z=>S(k+z,`${k} & ${z==='J'?'Ja':'Nein'}`,s=>k.includes(x3(s.H,s.A))&&b(s)===(z==='J'))))));
const by=Object.fromEntries(M.map(m=>[m.id,m]));
const one=v=>Array.isArray(v)?v:[+v,0];
/* [Gewinn, Einsatz zurueck] */
function prob(St,id,k){const c=St.c??={},q=id+'|'+k;if(c[q])return c[q];const s=by[id]?.sel.find(x=>x.k===k);if(!s)return null;if(s.P)return c[q]=[s.P(St),0];let w=0,r=0;for(const z of St){const v=one(s.fn(z));w+=z.w*v[0];r+=z.w*v[1]}return c[q]=[w,r]}
/* gemeinsame Wahrscheinlichkeit mehrerer Tipps im selben Spiel (BetBuilder) */
function joint(St,L){const F=L.map(([i,k])=>by[i].sel.find(x=>x.k===k));if(F.some(x=>!x.fn))return null;let w=0;for(const z of St){let p=z.w;for(const x of F)p*=one(x.fn(z))[0];w+=p}return w}
/* Marge herausrechnen (Power-Methode) */
function devig(q){let lo=.5,hi=3;const p=q.map(x=>1/x);for(let i=0;i<50;i++){const m=(lo+hi)/2;p.reduce((s,x)=>s+x**m,0)>1?lo=m:hi=m}return p.map(x=>x**lo)}
function ft(l,m){let h=0,x=0,t=0;const o=[];for(let i=0;i<11;i++)for(let j=0;j<11;j++){const w=pois(i,l)*pois(j,m)*tau(i,j,l,m);t+=w;if(i>j)h+=w;else if(i===j)x+=w;o[i+j]=(o[i+j]||0)+w}return{h:h/t,x:x/t,a:1-(h+x)/t,ov:n=>o.reduce((s,w,k)=>k>n?s+w:s,0)/t}}
/* erwartete Tore, die zu den Sporttip-Quoten passen */
function market(q){const o=q['1x2'];if(!o||!o['1']||!o.X||!o['2'])return null;const p=devig([o['1'],o.X,o['2']]),L=Object.keys(q).filter(k=>/^ou\d/.test(k)&&q[k].O&&q[k].U).map(k=>[+k.slice(2),devig([q[k].O,q[k].U])[0]]);
 const E=(u,v)=>{const r=ft(Math.exp(u),Math.exp(v));let e=(r.h-p[0])**2+(r.x-p[1])**2*.5+(r.a-p[2])**2;for(const[n,z]of L)e+=(r.ov(n)-z)**2*1.5/L.length;return e};
 let u=.35,v=.15,s=.4,e=E(u,v);while(s>.001){let ok=0;for(const[i,j]of[[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]]){const n=E(u+i*s,v+j*s);if(n<e){e=n;u+=i*s;v+=j*s;ok=1;break}}if(!ok)s/=2}return[Math.exp(u),Math.exp(v)]}
/* Torsumme um 30 % zum Ligamittel gezogen: im Test 2025/26 bessere Over/Under-Prognosen */
function model(L,h,a){const x=L?.teams[h],y=L?.teams[a];if(!x||!y)return null;const p=[Math.exp(L.mu+L.home+x.a-y.d),Math.exp(L.mu+y.a-x.d)],k=L.mt?(L.mt/(p[0]+p[1]))**.3:1;return p.map(v=>v*k)}
/* Auszahlungsverteilung: voll gewonnen, halb gewonnen, zurueck, halb verloren, verloren */
function dist(St,id,k){const s=by[id].sel.find(x=>x.k===k),o=[0,0,0,0,0];for(const z of St){const[a,b]=one(s.fn(z));o[a===1?0:a===.5?1:b===1?2:b===.5?3:4]+=z.w}return o}
function blend(m,k,w){if(!m||!k)return m||k;return[0,1].map(i=>Math.exp(w*Math.log(m[i])+(1-w)*Math.log(k[i])))}
/* Spieler: Anteil an den Teamtoren -> Torschuetzenwetten */
function player(St,team,share){let any=0,two=0,three=0,first=0,last=0;const n=team===1?s=>s.H:s=>s.A;for(const s of St){const g=n(s),q=1-share,p0=q**g,p1=g*share*q**(g-1||0);any+=s.w*(1-p0);if(g>1)two+=s.w*(1-p0-p1);if(g>2)three+=s.w*(1-p0-p1-g*(g-1)/2*share**2*q**(g-2))}
 const a=prob(St,'t1',''+team)[0],b=prob(St,'tl',''+team)[0];first=a*share;last=b*share;return{any,two,three,first,last}}
const ev=(p,o)=>p[0]*o+p[1]-1,fair=p=>(1-p[1])/p[0],kelly=(p,o)=>{const e=ev(p,o);return e<=0?0:e/(o-1)};
g.ENG={M,by,states,prob,joint,market,model,blend,player,dist,ev,fair,kelly,devig,ft};
})(typeof window==='undefined'?globalThis:window);
