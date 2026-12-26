import warnings;warnings.filterwarnings('ignore')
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
def feat(d,i):
    P=d.iloc[max(0,i-900):i];P=P[P.D<d.D[i]];h,a=d.HomeTeam[i],d.AwayTeam[i];cs=d.s[i]
    def V(t):
        Q=P[(P.HomeTeam==t)|(P.AwayTeam==t)].tail(15);H=(Q.HomeTeam==t).values;f=np.where(H,Q.FTHG,Q.FTAG);g=np.where(H,Q.FTAG,Q.FTHG);so=np.where(H,Q.HST,Q.AST);sg=np.where(H,Q.AST,Q.HST);p=np.where(f>g,3,np.where(f==g,1,0));return f,g,so,sg,p,H,(Q.s==cs).values
    x,y=V(h),V(a);nan=np.nan;m=lambda v:v.mean() if len(v) else nan
    o=[]
    for v,w in((x,True),(y,False)):
        o+=[m(v[4][v[6]]),m(v[4][-5:]),m(v[4][-10:]),m(v[4][v[5]==w]),m(v[2][-10:]-v[3][-10:]),m(v[0][-10:]+v[1][-10:]),m(v[2][-10:]+v[3][-10:]),m((v[0]+v[1]>2)[-15:]*1.)]
    H=P[((P.HomeTeam==h)&(P.AwayTeam==a))|((P.HomeTeam==a)&(P.AwayTeam==h))];w=np.where(H.HomeTeam==h,H.FTHG-H.FTAG,H.FTAG-H.FTHG);return o+[m(np.sign(w)) if len(H) else nan,m((H.FTHG+H.FTAG).values) if len(H) else nan]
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
                R.append(o+feat(d,i)+[d.FTHG[i],d.FTAG[i]]+[d[k][i] for k in('AvgH','AvgD','AvgA','Avg>2.5','Avg<2.5','AvgCH','AvgCD','AvgCA')])
        t+=7
Z=pd.DataFrame(R,columns='l s g1 g2 t1 t2 s1 s2 hs h5 h10 hv hq hg hz ho as_ a5 a10 av aq ag az ao h2 h2g x y oh od oa oo ou ch cd ca'.split());Z=Z.dropna(subset=['oh','od','oa','oo','ou','ch','hs','as_','h10','a10','hv','av']).reset_index(drop=True)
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

l1,l2=model(.4,0);n=N
M=poisson.pmf(rng[None],l1[:,None])[:,:,None]*poisson.pmf(rng[None],l2[:,None])[:,None,:];rho=-.1
M[:,0,0]*=1-l1*l2*rho;M[:,0,1]*=1+l1*rho;M[:,1,0]*=1+l2*rho;M[:,1,1]*=1-rho;M/=M.sum((1,2))[:,None,None]
OPT={'1':(I>J,'h'),'X':(I==J,'x'),'2':(I<J,'a'),'1X':(I>=J,'h'),'12':(I!=J,'n'),'X2':(I<=J,'a'),'O1.5':(I+J>1,'o'),'O2.5':(I+J>2,'o'),'O3.5':(I+J>3,'o'),'U2.5':(I+J<3,'u'),'U3.5':(I+J<4,'u'),'U4.5':(I+J<5,'u'),'BTJ':((I>0)&(J>0),'o'),'BTN':((I==0)|(J==0),'u')}
K=list(OPT);PM=np.array([M[:,OPT[k][0]].sum(1) for k in K]).T;X=np.minimum(Z.x.values.astype(int),9);Y=np.minimum(Z.y.values.astype(int),9);HIT=np.array([OPT[k][0][X,Y] for k in K]).T
O=Z[['oh','od','oa']].values.astype(float);mk=devig(O);mu=devig(Z[['oo','ou']].values.astype(float))[:,0]
avg=np.nanmean((Z.hg+Z.ag)/2);avz=np.nanmean((Z.hz+Z.az)/2)
def chk(i,s):
    z=Z.iloc[i]
    if s in'ha':
        g=1 if s=='h' else -1;T=[(z.hs-z.as_)*g,(z.h5-z.a5)*g,(z.h10-z.a10)*g,(z.hv-z.av)*g,(z.hq-z.aq)*g,z.h2*g]
    elif s in'ou':
        g=1 if s=='o' else -1;T=[((z.hg+z.ag)/2-avg)*g,((z.hz+z.az)/2-avz)*g,((z.ho+z.ao)/2-.52)*g,(z.h2g-2.6)*g]
    else:return np.nan
    T=[t for t in T if t==t];return np.mean([t>0 for t in T]) if T else np.nan
def rep(nm,Q,cols,cap):
    P=Q[:,cols].copy();P[P>cap]=-1;b=P.argmax(1);c=np.array(cols)[b];p=P.max(1);h=HIT[np.arange(N),c]
    print(f'{nm:34} Auswahl {h[tr].mean():.3f} (geschaetzt {p[tr].mean():.3f}) | Test 2025/26 {h[te].mean():.3f} (geschaetzt {p[te].mean():.3f}) n={te.sum()}');return c,p,h
ma=[K.index(k) for k in('1','X','2','O2.5','U2.5')];al=list(range(len(K)))
QM=PM.copy();QM[:,:3]=mk;QM[:,K.index('O2.5')]=mu;QM[:,K.index('U2.5')]=1-mu
print('Spiele',N,'Test',te.sum())
rep('Hauptwetten, Parameter-Modell',PM,ma,1);rep('Hauptwetten, nur Quoten',QM,ma,1)
B=PM*.5+QM*.5;rep('Hauptwetten, halb/halb',B,ma,1)
for cap in(.75,.8,.85):
    c,p,h=rep(f'Alle Wetten bis {cap}',PM,al,cap)
import collections;print(collections.Counter(np.array(K)[c]).most_common())
c,p,h=rep('Alle bis .8',PM,al,.8);ch=np.array([chk(i,OPT[K[k]][1]) for i,k in enumerate(c)])
for lo,hi in((0,.34),(.34,.67),(.67,.99),(.99,1.1)):
    for nm,ms in(('Auswahl',tr),('Test',te)):
        q=(ch>=lo)&(ch<hi)&ms;print(f'Gegenpruefung {lo:.2f}-{hi:.2f} {nm}: n={q.sum()} Treffer {h[q].mean():.3f} geschaetzt {p[q].mean():.3f}')
c,p,h=rep('Haupt',PM,ma,1);ch=np.array([chk(i,OPT[K[k]][1]) for i,k in enumerate(c)])
for lo,hi in((0,.34),(.34,.67),(.67,.99),(.99,1.1)):
    for nm,ms in(('Auswahl',tr),('Test',te)):
        q=(ch>=lo)&(ch<hi)&ms;print(f'Haupt Gegenpruefung {lo:.2f}-{hi:.2f} {nm}: n={q.sum()} Treffer {h[q].mean():.3f} geschaetzt {p[q].mean():.3f}')
