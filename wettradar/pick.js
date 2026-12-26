/* Ein Tipp pro Spiel: die Wette mit der hoechsten Eintrittschance, danach Gegenpruefung ueber die Parameter.
   Wird von der Seite und vom stuendlichen Abgleich benutzt. */
(function(g){
const E=g.ENG,W=.5,MIN=1.2;
/* nur die rueckwirkend getesteten Wettarten, ohne Handicap; Seite fuer die Gegenpruefung */
function side(i,k){if(i==='1x2')return{1:'h',X:'x',2:'a'}[k];if(i==='dc')return{'1X':'h',X2:'a','12':'n'}[k];if(/^ou\d/.test(i))return k==='O'?'o':'u';if(i==='btts')return k==='J'?'o':'u';return null}
const FL=[['f',3,4],['s',7,8],['z',9,10]],av=v=>{v=v.filter(x=>x!=null&&isFinite(x));return v.length?v.reduce((a,b)=>a+b,0)/v.length:null};
function view(X,t){return X.filter(r=>r[1]===t||r[2]===t).sort((a,b)=>a[0]<b[0]?1:-1).map(r=>{const h=r[1]===t,o={d:r[0],h};for(const[n,a,b]of FL){o[n]=h?r[a]:r[b];o[n+'G']=h?r[b]:r[a]}o.p=o.f>o.fG?3:o.f===o.fG?1:0;return o})}
/* Liste [Name, spricht dafuer?] */
function check(X,m,i,k){const s=side(i,k);if(!s||'xn'.includes(s)||!X?.length)return[];const last=X.reduce((a,r)=>r[0]>a?r[0]:a,''),y=+last.slice(0,4)-(+last.slice(5,7)<7?1:0),S0=y+'-07-01',a=view(X,m.h),b=view(X,m.a),cur=v=>v.filter(o=>o.d>=S0),n=(v,c)=>v.slice(0,c);if(a.length<5||b.length<5)return[];
 const V=X.filter(r=>(r[1]===m.h&&r[2]===m.a)||(r[1]===m.a&&r[2]===m.h)),L=[];const add=(l,d,g)=>{if(d!=null&&isFinite(d))L.push([l,d*g>0])},df=(f)=>{const p=f(a,true),q=f(b,false);return p==null||q==null?null:p-q};
 if('ha'.includes(s)){const g=s==='h'?1:-1;add('Tabelle',df(v=>av(cur(v).map(o=>o.p))),g);add('Form 5 Spiele',df(v=>av(n(v,5).map(o=>o.p))),g);add('Form 10 Spiele',df(v=>av(n(v,10).map(o=>o.p))),g);add('Heim/Auswärts',df((v,h)=>av(v.filter(o=>o.h===h).map(o=>o.p))),g);add('Schüsse aufs Tor',df(v=>av(n(v,10).map(o=>o.z==null?null:o.z-o.zG))),g);if(V.length)add('Direktduelle',V.reduce((t,r)=>t+Math.sign(r[1]===m.h?r[3]-r[4]:r[4]-r[3]),0),g)}
 else{const g=s==='o'?1:-1,R=X.filter(r=>r[0]>=S0),two=f=>{const p=f(a),q=f(b);return p==null||q==null?null:(p+q)/2};add('Tore letzte 10',two(v=>av(n(v,10).map(o=>o.f+o.fG)))-av(R.map(r=>r[3]+r[4])),g);const z=two(v=>av(n(v,10).map(o=>o.z==null?null:o.z+o.zG))),lz=av(R.map(r=>r[9]==null?null:r[9]+r[10]));if(z!=null&&lz!=null)add('Schüsse aufs Tor',z-lz,g);add('Spiele mit 3+ Toren',two(v=>av(n(v,15).map(o=>+(o.f+o.fG>2))))-av(R.map(r=>+(r[3]+r[4]>2))),g);if(V.length)add('Direktduelle',av(V.map(r=>r[3]+r[4]))-av(R.map(r=>r[3]+r[4])),g)}
 return L}
/* m: {h,a,q}, L: Ligaparameter, X: Resultate */
function pick(m,L,X,fix){const mo=E.model(L,m.h,m.a),mk=E.market(m.q);if(!mk)return null;const S=E.states(...E.blend(mo,mk,W)),C=[];for(const i in m.q)for(const k in m.q[i]){const o=+m.q[i][k];if(!side(i,k)||!(o>=MIN))continue;const p=E.prob(S,i,k);if(p&&!p[1])C.push({i,k,o,p:p[0]})}
 if(!C.length)return null;C.sort((a,b)=>b.p-a.p);if(fix){const f=C.findIndex(c=>c.i===fix.i&&c.k===fix.k);if(f>0)C.unshift(...C.splice(f,1))}for(const c of C.slice(0,4))c.c=mo?check(X,m,c.i,c.k):[];
 return{...C[0],mo:!!mo,alt:C.slice(1,4)}}
/* Endstand -> eingetroffen? */
const hit=(i,k,x,y)=>!!E.by[i].sel.find(s=>s.k===k).fn({a:x,b:y,c:0,d:0,H:x,A:y});
g.PICK={pick,check,hit,side,MIN};
})(typeof window==='undefined'?globalThis:window);
