/* Teamstaerken aus Resultaten: gewichtete Poisson-Regression (Halbwertszeit 400 Tage), Newton-Verfahren */
(function(g){
g.FIT=function(rows,today){const T=[...new Set(rows.flatMap(r=>[r[1],r[2]]))],n=T.length,ix=Object.fromEntries(T.map((t,i)=>[t,i])),N=2*n+2,b=Array(N).fill(0);b[0]=Math.log(1.25);
 const O=[];for(const r of rows){const w=.5**((today-Date.parse(r[0]))/864e5/400),h=ix[r[1]],a=ix[r[2]];O.push([w,r[3],[[0,1],[1,1],[2+h,1],[2+n+a,-1]]],[w,r[4],[[0,1],[2+a,1],[2+n+h,-1]]])}
 for(let it=0;it<12;it++){const A=b.map((_,i)=>{const r=Array(N+1).fill(0);r[i]=i<2?1e-6:8;r[N]=-r[i]*b[i];return r});
  for(const[w,y,X]of O){let e=0;for(const[i,v]of X)e+=b[i]*v;const l=Math.exp(e);for(const[i,v]of X){A[i][N]+=v*w*(y-l);for(const[j,u]of X)A[i][j]+=w*l*v*u}}
  for(let c=0;c<N;c++){let p=c;for(let r=c+1;r<N;r++)if(Math.abs(A[r][c])>Math.abs(A[p][c]))p=r;[A[c],A[p]]=[A[p],A[c]];for(let r=c+1;r<N;r++){const q=A[r][c]/A[c][c];if(q)for(let k=c;k<=N;k++)A[r][k]-=q*A[c][k]}}
  const x=Array(N);for(let c=N-1;c>=0;c--){let s=A[c][N];for(let k=c+1;k<N;k++)s-=A[c][k]*x[k];x[c]=s/A[c][c]}x.forEach((v,i)=>b[i]+=v)}
 const d=new Date(today),S=(d.getUTCMonth()<6?d.getUTCFullYear()-1:d.getUTCFullYear())+'-07-01',teams={};
 T.forEach((t,i)=>{const G=rows.filter(r=>r[0]>=S&&(r[1]===t||r[2]===t)).sort((x,y)=>x[0]<y[0]?-1:1).map(r=>r[1]===t?[r[3],r[4]]:[r[4],r[3]]);teams[t]={a:b[2+i],d:b[2+n+i],sp:G.length,tf:G.reduce((s,x)=>s+x[0],0),ta:G.reduce((s,x)=>s+x[1],0),form:G.slice(-6).map(([x,y])=>[x>y?'S':x===y?'U':'N',x+':'+y])}});
 let mt=0;for(const r of rows){const x=teams[r[1]],y=teams[r[2]];mt+=Math.exp(b[0]+b[1]+x.a-y.d)+Math.exp(b[0]+y.a-x.d)}mt/=rows.length;
 return{mt,mu:b[0],home:b[1],teams,bis:rows.reduce((m,r)=>r[0]>m?r[0]:m,'')}}
})(typeof window==='undefined'?globalThis:window);
