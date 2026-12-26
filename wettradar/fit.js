/* Teamstaerken aus Resultaten: gewichtete Poisson-Regression (Halbwertszeit 400 Tage), Newton-Verfahren */
(function(g){
/* eine Regression auf (y1,y2): Tore oder in Tore umgerechnete Schuesse aufs Tor */
function reg(rows,T,ix,today,Y){const n=T.length,N=2*n+2,b=Array(N).fill(0);b[0]=Math.log(1.3);const O=[];for(const r of rows){const w=.5**((today-Date.parse(r[0]))/864e5/400),h=ix[r[1]],a=ix[r[2]],[y1,y2]=Y(r);O.push([w,y1,[0,1,2+h,2+n+a]],[w,y2,[0,-1,2+a,2+n+h]])}
 for(let it=0;it<8;it++){const A=b.map((_,i)=>{const r=new Float64Array(N+1);r[i]=i<2?1e-6:8;r[N]=-r[i]*b[i];return r});
  for(const[w,y,[,H,p,q]]of O){const e=b[0]+(H>0?b[1]:0)+b[p]-b[q],l=Math.exp(e),I=H>0?[0,1,p,q]:[0,p,q],m=I.length-1;for(let u=0;u<=m;u++){const su=u===m?-1:1;A[I[u]][N]+=su*w*(y-l);for(let v=0;v<=m;v++)A[I[u]][I[v]]+=w*l*su*(v===m?-1:1)}}
  let mx=0;for(let c=0;c<N;c++){let p=c;for(let r=c+1;r<N;r++)if(Math.abs(A[r][c])>Math.abs(A[p][c]))p=r;[A[c],A[p]]=[A[p],A[c]];for(let r=c+1;r<N;r++){const q=A[r][c]/A[c][c];if(q)for(let k=c;k<=N;k++)A[r][k]-=q*A[c][k]}}
  const x=Array(N);for(let c=N-1;c>=0;c--){let s=A[c][N];for(let k=c+1;k<N;k++)s-=A[c][k]*x[k];x[c]=s/A[c][c]}x.forEach((v,i)=>{b[i]+=v;mx=Math.max(mx,Math.abs(v))});if(mx<1e-5)break}
 return b}
/* 60 % Tore, 40 % Schuesse aufs Tor: Gewicht an 2024/25 gewaehlt, an 2025/26 bestaetigt */
g.FIT=function(rows,today){const T=[...new Set(rows.flatMap(r=>[r[1],r[2]]))],n=T.length,ix=Object.fromEntries(T.map((t,i)=>[t,i]));let b=reg(rows,T,ix,today,r=>[r[3],r[4]]),st=false;
 const Z=rows.filter(r=>r[9]!=null&&r[10]!=null);if(Z.length>rows.length*.9){let G=0,S=0;for(const r of Z){const w=.5**((today-Date.parse(r[0]))/864e5/400);G+=w*(r[3]+r[4]);S+=w*(r[9]+r[10])}const c=G/S,s=reg(Z,T,ix,today,r=>[r[9]*c,r[10]*c]);b=b.map((v,i)=>.6*v+.4*s[i]);st=true}
 const d=new Date(today),S=(d.getUTCMonth()<6?d.getUTCFullYear()-1:d.getUTCFullYear())+'-07-01',teams={};
 T.forEach((t,i)=>{const G=rows.filter(r=>r[0]>=S&&(r[1]===t||r[2]===t)).sort((x,y)=>x[0]<y[0]?-1:1).map(r=>r[1]===t?[r[3],r[4]]:[r[4],r[3]]);teams[t]={a:b[2+i],d:b[2+n+i],sp:G.length,tf:G.reduce((s,x)=>s+x[0],0),ta:G.reduce((s,x)=>s+x[1],0),form:G.slice(-6).map(([x,y])=>[x>y?'S':x===y?'U':'N',x+':'+y])}});
 let mt=0;for(const r of rows){const x=teams[r[1]],y=teams[r[2]];mt+=Math.exp(b[0]+b[1]+x.a-y.d)+Math.exp(b[0]+y.a-x.d)}mt/=rows.length;
 return{mt,st,mu:b[0],home:b[1],teams,bis:rows.reduce((m,r)=>r[0]>m?r[0]:m,'')}}
})(typeof window==='undefined'?globalThis:window);
