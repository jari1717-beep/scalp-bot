import numpy as np,pandas as pd,datetime as D,sys
from scipy.stats import poisson
S=['2324','2425','2526'];L=['E0','E1','D1','D2','SP1','I1','F1','N1','B1','P1']
def load(l):
    X=[]
    for s in S:
        d=pd.read_csv(f'https://www.football-data.co.uk/mmz4281/{s}/{l}.csv',encoding='latin1',on_bad_lines='skip');d['s']=s;X.append(d)
    d=pd.concat(X);d['D']=pd.to_datetime(d.Date,dayfirst=True,format='mixed').map(lambda x:x.toordinal())
    return d.dropna(subset=['FTHG','FTAG','HST','AST','HS','AS','AvgH','AvgD','AvgA','Avg>2.5','Avg<2.5','AvgCH','AvgCD','AvgCA']).sort_values('D').reset_index(drop=True)
def fit(h,a,y1,y2,w,n,ridge=8):
    N=len(h);r=np.arange(N);X=np.zeros((2*N,2*n+2));X[:,0]=1;X[:N,1]=1;X[r,2+h]=1;X[r,2+n+a]=-1;X[N+r,2+a]=1;X[N+r,2+n+h]=-1
    y=np.r_[y1,y2];W=np.r_[w,w];b=np.zeros(2*n+2);b[0]=np.log(y.mean());P=np.diag(np.r_[1e-6,1e-6,np.full(2*n,float(ridge))])
    for _ in range(10):
        l=np.exp(X@b);b+=np.linalg.solve((X*(W*l)[:,None]).T@X+P,X.T@(W*(y-l))-P@b)
    return b
R=[]
for l in L:
    d=load(l);T=sorted(set(d.HomeTeam)|set(d.AwayTeam));ix={t:i for i,t in enumerate(T)};n=len(T);h=d.HomeTeam.map(ix).values;a=d.AwayTeam.map(ix).values;day=d.D.values;st=day[(d.s=='2425').values].min()
    print(l,len(d),flush=True);t=st
    while t<=day.max():
        te=(day>=t)&(day<t+7)
        if te.any():
            tr=day<t;w=.5**((t-day[tr])/400);H,A=h[tr],a[tr];g1,g2=d.FTHG.values[tr].astype(float),d.FTAG.values[tr].astype(float)
            c=(w*(g1+g2)).sum()/(w*(d.HST.values[tr]+d.AST.values[tr])).sum();c2=(w*(g1+g2)).sum()/(w*(d.HS.values[tr]+d.AS.values[tr])).sum()
            B=[fit(H,A,g1,g2,w,n),fit(H,A,d.HST.values[tr]*c,d.AST.values[tr]*c,w,n),fit(H,A,d.HS.values[tr]*c2,d.AS.values[tr]*c2,w,n)]
            for i in np.where(te)[0]:
                x,y=h[i],a[i];o=[l,d.s[i]]
                for b in B:o+=[b[0]+b[1]+b[2+x]-b[2+n+y],b[0]+b[2+y]-b[2+n+x]]
                R.append(o+[d.FTHG[i],d.FTAG[i]]+[d[k][i] for k in('AvgH','AvgD','AvgA','Avg>2.5','Avg<2.5','AvgCH','AvgCD','AvgCA')])
        t+=7
Z=pd.DataFrame(R,columns='l s g1 g2 t1 t2 s1 s2 x y oh od oa oo ou ch cd ca'.split());Z=Z.dropna().reset_index(drop=True)
I,J=np.indices((10,10));rng=np.arange(10)
def probs(l1,l2,rho=-.1):
    M=poisson.pmf(rng[None],l1[:,None])[:,:,None]*poisson.pmf(rng[None],l2[:,None])[:,None,:]
    M[:,0,0]*=1-l1*l2*rho;M[:,0,1]*=1+l1*rho;M[:,1,0]*=1+l2*rho;M[:,1,1]*=1-rho;M/=M.sum((1,2))[:,None,None]
    return np.c_[M[:,I>J].sum(1),M[:,I==J].sum(1),M[:,I<J].sum(1)],M[:,(I+J)>2].sum(1)
def devig(O):
    out=[]
    for o in O:
        lo,hi=.5,3
        for _ in range(40):
            m=(lo+hi)/2
            if (1/o)**m@np.ones(len(o))>1:lo=m
            else:hi=m
        out.append((1/o)**lo)
    return np.array(out)
r=np.where(Z.x>Z.y,0,np.where(Z.x==Z.y,1,2));ov=(Z.x+Z.y>2.5).values;N=len(Z);ll=lambda P,m:-np.log(P[np.arange(N),r])[m].mean();lb=lambda q,m:-np.where(ov,np.log(q),np.log(1-q))[m].mean()
tr=(Z.s=='2425').values;te=~tr
def model(wt,ws):
    e1=(1-wt-ws)*Z.g1+wt*Z.t1+ws*Z.s1;e2=(1-wt-ws)*Z.g2+wt*Z.t2+ws*Z.s2;l1,l2=np.exp(e1.values),np.exp(e2.values);T=l1+l2;k=(T.mean()/T)**.3;return l1*k,l2*k
print('Spiele: Auswahl 2024/25',tr.sum(),'Test 2025/26',te.sum());best=None
for wt in np.arange(0,1.01,.2):
    for ws in np.arange(0,1.01-wt,.2):
        P,q=probs(*model(wt,ws));v=ll(P,tr)+lb(q,tr);print(f'SoT {wt:.1f} Schuesse {ws:.1f} | Auswahl {ll(P,tr):.4f} {lb(q,tr):.4f} | Test {ll(P,te):.4f} {lb(q,te):.4f}')
        if best is None or v<best[0]:best=(v,wt,ws)
O=Z[['oh','od','oa']].values.astype(float);C=Z[['ch','cd','ca']].values.astype(float);U=Z[['oo','ou']].values.astype(float);mk=devig(O);mc=devig(C);mu=devig(U)[:,0]
print('Bestes',best,'Markt 1X2',ll(mk,te),'Schlussquote',ll(mc,te),'Markt OU',lb(mu,te),'Marge',(1/O).sum(1).mean()-1)
for nm,(wt,ws) in {'nur Tore':(0,0),'bestes':best[1:]}.items():
    P,q=probs(*model(wt,ws))
    for w in(0,.1,.25,.4,1):
        G=mk**(1-w)*P**w;G/=G.sum(1,keepdims=True);Q=np.exp((1-w)*np.log(mu/(1-mu))+w*np.log(q/(1-q)));Q=Q/(1+Q)
        s=[]
        for thr in(0,.03,.06):
            e=G*O-1;b=(e>thr)&(np.abs(P-mk)<=.1);win=np.eye(3,dtype=bool)[r];g=np.where(win,O-1,-1.)
            e2=np.c_[Q,1-Q]*U-1;b2=e2>thr;g2=np.where(np.c_[ov,~ov],U-1,-1.)
            v=g[te][b[te]];v2=g2[te][b2[te]];s.append(f'EV>{thr}: 1X2 n={len(v)} {v.mean()*100 if len(v) else 0:+.1f}%±{196*v.std()/max(len(v),1)**.5:.1f} OU n={len(v2)} {v2.mean()*100 if len(v2) else 0:+.1f}%')
        print(nm,'w',w,f'LL {ll(G,te):.4f} OU {lb(Q,te):.4f}',' | '.join(s))
