/* Eingang zu den Tipps: ohne Verbindung offen, mit Verbindung nur für angemeldete Kunden mit laufendem Zugang. */
(function(){const on=!!(WR.url&&WR.key);let sb=null;
if(on){document.documentElement.classList.add('zu');sb=supabase.createClient(WR.url,WR.key)}
window.WRfeed=async frei=>{if(!on){const r=await fetch(frei+'?t='+Math.floor(Date.now()/3e5),{cache:'no-store'});if(!r.ok)throw Error('Daten');return r.json()}
 const{data:{session}}=await sb.auth.getSession();if(!session){location.replace('konto/');return new Promise(()=>{})}
 const{data,error}=await sb.from('daten').select('inhalt').eq('id','feed').maybeSingle();if(error)throw error;if(!data){location.replace('konto/?zugang=0');return new Promise(()=>{})}
 document.documentElement.classList.remove('zu');return data.inhalt};
})();
