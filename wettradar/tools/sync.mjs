// Stündlicher Abgleich: liest das öffentliche Fussball-Angebot von Sporttip und Resultate von football-data.co.uk.
// Nur lesen, ohne Anmeldung, eine Seite nach der anderen. Bei einer Sperre wird abgebrochen, nicht umgangen.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import vm from 'node:vm';
for (const f of ['engine', 'fit', 'pick']) vm.runInThisContext(fs.readFileSync(new URL(`../${f}.js`, import.meta.url), 'utf8'));
const { ENG: E, FIT, PICK } = globalThis;
const B = 'https://www.swisslos.ch/de/sporttip/sportwetten/', MAP = 'https://api.ch.admiral.at/api/sports/integration/sitemap/sitemap-ch-sl.xml';
const OUT = process.argv[2] || 'feed.json', DAYS = 9, now = Date.now(), log = [];
const NAME = { 'england/premier-league': 'Premier League', 'england/championship': 'Championship', 'italien/serie-a': 'Serie A', 'deutschland/bundesliga': 'Bundesliga', 'spanien/laliga': 'LaLiga', 'frankreich/ligue-1': 'Ligue 1', 'schweiz/super-league': 'Super League' };
const CSV = { 'england/premier-league': 'E0', 'england/championship': 'E1', 'england/league-one': 'E2', 'england/league-two': 'E3', 'schottland/premiership': 'SC0', 'deutschland/bundesliga': 'D1', 'deutschland/2-bundesliga': 'D2', 'italien/serie-a': 'I1', 'italien/serie-b': 'I2', 'spanien/laliga': 'SP1', 'spanien/laliga-2': 'SP2', 'frankreich/ligue-1': 'F1', 'frankreich/ligue-2': 'F2', 'niederlande/eredivisie': 'N1', 'belgien/pro-league': 'B1', 'portugal/liga-portugal': 'P1', 'tuerkei/sueper-lig': 'T1', 'griechenland/super-league': 'G1', 'schweiz/super-league': 'new/SWZ', 'oesterreich/bundesliga': 'new/AUT' };
// Sporttip-Name -> Name bei football-data, nur wo die Namen nicht von selbst passen
const ALIAS = { 'Man Utd': 'Man United', 'Nottingham Forest': "Nott'm Forest", 'Academica Viseu': 'Academico Viseu', 'Real Sociedad 2': 'Sociedad B', 'Celta Fortuna': 'Celta B', 'Venedig': 'Venezia', 'AC Milan': 'Milan', 'Inter Mailand': 'Inter', 'AS Roma': 'Roma', 'Sheffield Utd': 'Sheffield United', 'Sheffield Wed': 'Sheffield Weds', 'Q.P. Rangers': 'QPR', 'Bayern München': 'Bayern Munich', '1. FC Köln': 'FC Koln', 'HSV': 'Hamburg', 'Gladbach': "M'gladbach", 'Eintracht Frankfurt': 'Ein Frankfurt', 'Werder': 'Werder Bremen', 'Atl. Madrid': 'Ath Madrid', 'Ath. Bilbao': 'Ath Bilbao', 'Espanyol': 'Espanol', 'Real Sociedad': 'Sociedad', 'Rayo Vallecano': 'Vallecano', 'Racing Santander': 'Santander', 'Deportivo De A Coruna': 'La Coruna', 'Celta Vigo': 'Celta', 'Real Betis': 'Betis', 'RC Strassburg': 'Strasbourg', 'Nizza': 'Nice', 'Paris SG': 'Paris SG', 'Paris FC': 'Paris FC', 'Sporting Lissabon': 'Sp Lisbon', 'Grasshopper Club Zürich': 'Grasshoppers', 'BSC Young Boys': 'Young Boys', 'Sporting Braga': 'Sp Braga', 'OH Leuven': 'Oud-Heverlee Leuven', 'Bristol Rovers': 'Bristol Rvs', 'MK Dons': 'Milton Keynes Dons', 'Sporting Gijon': 'Sp Gijon', 'FC Dundee': 'Dundee', 'Dundee Utd': 'Dundee United', 'Dundee United': 'Dundee United', 'FC St.Gallen 1879': 'St. Gallen' };
const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\b(fc|cf|ac|as|sc|sv|bsc|rc|osc|fsv|vfb|vfl|tsg|1|club|1893|1879|05|04)\b/g, ' ').replace(/\s+/g, ' ').trim();
const get = async u => { const r = await fetch(u); if (!r.ok) throw Error(r.status + ' ' + u); return r.text() };

function rows(txt, neu) { const L = txt.replace(/^\ufeff/, '').split(/\r?\n/).filter(Boolean).map(l => l.split(',')), H = L.shift(), i = n => H.indexOf(n), d = i('Date'), c = neu ? ['Home', 'Away', 'HG', 'AG'].map(i) : ['HomeTeam', 'AwayTeam', 'FTHG', 'FTAG'].map(i);
  const X = ['HTHG', 'HTAG', 'HS', 'AS', 'HST', 'AST', 'HC', 'AC', 'HF', 'AF', 'HY', 'AY', 'HR', 'AR'].map(i);
  return L.map(r => { const p = (r[d] || '').split('/'); if (p.length < 3 || r[c[2]] === '' || isNaN(+r[c[2]]) || isNaN(+r[c[3]])) return null; const y = p[2].length === 2 ? '20' + p[2] : p[2]; const v = X.map(j => j < 0 || r[j] === '' || r[j] === undefined || isNaN(+r[j]) ? null : +r[j]); return [`${y}-${p[1]}-${p[0]}`, r[c[0]], r[c[1]], +r[c[2]], +r[c[3]], ...(v.some(x => x !== null) ? v : [])] }).filter(r => r && r[0] >= '2025-07-01') }
// Ligen, die football-data nicht führt: Resultate von TheSportsDB (offizielle Gratis-Schnittstelle). hist.json ist der Grundstock, danach nur noch fällige Runden.
const TS = { 'portugal/liga-portugal-2': ['4662'], 'aegypten/premier-league': ['4829'], 'australien/a-league': ['4356'], 'saudi-arabien/professional-league': ['4668'], 'israel/premier-league': ['4644'], 'israel/state-cup': ['4644'], 'vae/pro-league': ['4678'], 'wales/cymru-premier': ['4472'], 'japan/j1-league': ['4633'], 'japan/j-league': ['4633'], 'japan/j2-league': ['4824'], 'japan/emperor-s-cup': ['4633', '4824'], 'international-rest/afc-champions-league': ['4668', '4678', '4633'] };
const TNAME = { 'AVS': 'AVS', 'Academica Coimbra': 'Académica de Coimbra', 'Amarante FC': 'Amarante', 'Benfica 2': 'Benfica B', 'CD Feirense': 'Feirense', 'CD Tondela': 'Tondela', 'FC Porto 2': 'Porto B', 'GD Chaves': 'Chaves', 'SC Farense': 'Farense', 'Sporting 2': 'Sporting CP B', 'UD Leiria': 'União de Leiria', 'Leixoes': 'Leixões',
  'Hapoel Beer Sheva': "Hapoel Be'er Sheva", 'Hapoel Ironi KS': 'Hapoel Ironi Kiryat Shmona', 'Hapoel Petach Tikva': 'Hapoel Petah Tikva', 'Maccabi Petach Tikwa': 'Maccabi Petah Tikva', 'Hapoel Tel Aviv': 'Hapoel Tel-Aviv',
  'Airbus UK': 'Airbus UK Broughton', 'Barry Town': 'Barry Town United', 'Cardiff MU': 'Cardiff Metropolitan University', 'Connahs Quay': "Connah's Quay Nomads", 'TNS': 'The New Saints', 'Haverfordwest': 'Haverfordwest County',
  'Al Ahli SC': 'Al-Ahli', 'Al Faysali': 'Al-Faisaly', 'Al Hazm': 'Al-Hazem', 'Al Qadisiya': 'Al-Qadsiah', 'Al Taawon': 'Al-Taawoun', 'Diriyah Club': 'Al-Diriyah', 'Adelaide Utd': 'Adelaide United', 'WS Wanderers': 'Western Sydney Wanderers',
  'Al Ittihad Kalba': 'Ittihad Kalba', 'Al Jazira Abu Dhabi': 'Al Jazira', 'Baniyas Club': 'Baniyas', 'Dubai Utd': 'United FC Dubai', 'Khor Fakkan': 'Khorfakkan', 'Shabab Al Ahli Dubai': 'Shabab Al-Ahli Dubai',
  'Abo Qair Semads': 'Abou Qir Fertilizers', 'Al Ahly Kairo': 'Al Ahly', 'Al Ittihad Al Sakandary': 'Al Ittihad Alexandria', 'Al Mokawloon Al Arab': 'Al-Mokawloon al-Arab', 'El Gounah': 'El Gouna', 'El Zamalek': 'Zamalek', 'Enppi': 'ENPPI', 'Ghazl El Mahallah': 'Ghazl El Mahalla', 'National Bank Egypt': 'National Bank of Egypt', 'Olympic El Qanah': 'El Qanah', 'Talaea El Gaish': "Tala'ea El Gaish" };
const HI = JSON.parse(fs.readFileSync(new URL('./hist.json', import.meta.url), 'utf8')), neu = process.env.PREVTS && fs.existsSync(process.env.PREVTS) ? JSON.parse(fs.readFileSync(process.env.PREVTS, 'utf8')) : {}, TD = {}, SN = '2026-2027'; let tsAus = 0;
const CAN = { 'FC Porto B': 'Porto B', 'Sporting B': 'Sporting CP B', 'Imabari': 'FC Imabari', 'Iwaki': 'Iwaki FC' };
async function tsData(id) { if (TD[id]) return TD[id]; const E = neu[id] || HI[id][SN], due = [...new Set(E.filter(x => x[4] == null && Date.parse(x[1]) + 20 * 36e5 < Date.now()).map(x => x[0]))].slice(-5), mx = Math.max(...E.map(x => x[0])); if (!E.some(x => x[4] == null && x[0] >= mx - 1) || E.filter(x => x[4] == null).length < 12) due.push(mx + 1);
  let out = E; for (const r of due) { if (tsAus > 1) break; await new Promise(q => setTimeout(q, 3000)); try { const a = await fetch(`https://www.thesportsdb.com/api/v1/json/123/eventsround.php?id=${id}&r=${r}&s=${SN}`); if (a.status !== 200) { tsAus++; console.log('TheSportsDB', id, r, 'HTTP', a.status); continue } const e = (await a.json()).events || []; if (e.length) out = out.filter(x => x[0] !== r).concat(e.filter(x => !['AWD', 'ABD'].includes(x.strStatus)).map(x => { const f = ['FT', 'AET', 'PEN'].includes(x.strStatus) && x.intHomeScore != null && x.intHomeScore !== ''; return [r, x.dateEvent, CAN[x.strHomeTeam] || x.strHomeTeam, CAN[x.strAwayTeam] || x.strAwayTeam, f ? +x.intHomeScore : null, f ? +x.intAwayScore : null] })) } catch (e) { tsAus++; console.log('TheSportsDB', id, r, String(e).slice(0, 80)) } }
  neu[id] = out; const o = Object.entries(HI[id]).filter(([s]) => s !== SN).flatMap(([, v]) => v), X = [...o, ...out].filter(x => x[4] != null).sort((a, b) => a[1] < b[1] ? -1 : 1), jetzt = new Set(out.flatMap(x => [x[2], x[3]])); console.log('  TheSportsDB', id, X.length, 'Resultate, neuestes', X.at(-1)?.[1], 'nachgeladen', due.join(',') || '-'); return TD[id] = { X, jetzt } }
// Verglichen wird nur innerhalb der gleichen Liga: im Pokal müssen beide Teams dieselbe Liga spielen, sonst sind Punkte und Tore nicht vergleichbar.
async function resultsTS(slug, spiele) { const teams = [...new Set(spiele.flatMap(m => [m.h, m.a]))], rows = [], miss = [], done = new Set(); const mt = (t, J) => { const w = TNAME[t] || t; if (J.has(w)) return w; const n = norm(w), c = [...J].filter(x => norm(x) === n); return c.length === 1 ? c[0] : null };
  for (const id of TS[slug]) { const { X, jetzt } = await tsData(id), M = {}; for (const t of teams) { const z = mt(t, jetzt); if (z) M[z] = t }
    const ok = TS[slug].length === 1 || spiele.some(m => Object.values(M).includes(m.h) && Object.values(M).includes(m.a)); if (!ok) continue; for (const z in M) done.add(M[z]); rows.push(...X.map(x => [x[1], M[x[2]] || x[2], M[x[3]] || x[3], x[4], x[5], ...Array(14).fill(null)])) }
  if (TS[slug].length === 1) miss.push(...teams.filter(t => !done.has(t))); return { rows, miss } }
async function results(slug, teams, spiele) { if (TS[slug]) return resultsTS(slug, spiele); const k = CSV[slug]; if (!k) return null; let R = [];
  if (k.startsWith('new/')) R = rows(await get(`https://www.football-data.co.uk/${k}.csv`), true); else for (const s of ['2526', '2627']) R.push(...rows(await get(`https://www.football-data.co.uk/mmz4281/${s}/${k}.csv`)));
  const F = [...new Set(R.flatMap(r => [r[1], r[2]]))], M = {}, miss = [];
  for (const t of teams) { let c = F.filter(f => f === (ALIAS[t] || t)); if (!c.length && !ALIAS[t]) { const n = norm(t); c = F.filter(f => norm(f) === n); if (!c.length) c = F.filter(f => { const m = norm(f); return m.length > 3 && n.length > 3 && (n.includes(m) || m.includes(n)) }) } if (c.length === 1 && !M[c[0]]) M[c[0]] = t; else miss.push(t) }
  console.log('  Namen:', Object.entries(M).filter(([a, b]) => a !== b).map(([a, b]) => b + '=' + a).join('; '));
  return { rows: R.map(r => [r[0], M[r[1]] || r[1], M[r[2]] || r[2], ...r.slice(3)]), miss } }

function read(days) { // läuft in der Seite
  const num = s => /^\d+\.\d+$/.test(s) ? +s : null, out = [], seen = new Set();
  const first = document.querySelector('main a[href*="-vs-"]'), heads = [];
  for (const b of document.querySelectorAll('main button, main [role=button], main [role=combobox], main select')) { if (first && !(b.compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING)) continue; const m = ((b.getAttribute('aria-label') || '') + ' ' + (b.textContent || '')).match(/Endergebnis|Over\/Under|Nächstes Tor/); if (m && heads[heads.length - 1] !== m[0]) heads.push(m[0]) }
  let okH = heads.join('|').includes('Endergebnis|Over/Under|Nächstes Tor');
  // Rückfallebene: sichtbare Spaltentitel der Tabelle
  if (!okH) okH = /Endergebnis\s+Over\/Under\s+Nächstes Tor/.test(document.querySelector('main')?.innerText.replace(/[^\wÀ-ÿ/ \n]/g, ' ') || '');
  for (const a of document.querySelectorAll('main a[href*="-vs-"][href*="t="]')) { const lab = (a.getAttribute('aria-label') || '').split(' für das Event ')[1]; if (!lab || seen.has(a.href)) continue; const T = lab.split(' : '); if (T.length !== 2) continue;
    let row = a; while (row.parentElement && [...row.querySelectorAll('button')].filter(b => num(b.innerText.trim())).length < 3) { row = row.parentElement; if (row.querySelectorAll('a[href*="-vs-"]').length > 1) { row = null; break } } if (!row) continue; seen.add(a.href);
    let t = new URL(a.href).searchParams.get('t'); const ms = +t.padEnd(10, '0') * 1000; if (ms < Date.now() || ms > Date.now() + days * 864e5) continue;
    let top = a; while (top.parentElement !== row) top = top.parentElement; const G = [...row.children].slice([...row.children].indexOf(top) + 1).map(g => g.innerText.split(/\s+/).filter(Boolean)), q = {};
    const g = i => (G[i] || []).map(num); const g1 = g(0), g2 = g(1), g3 = g(2);
    if (g1.length === 3 && g1.every(Boolean)) q['1x2'] = { 1: g1[0], X: g1[1], 2: g1[2] };
    if (okH && g2.length === 3 && g2.every(Boolean) && [.5, 1.5, 2.5, 3.5, 4.5, 5.5, 6.5].includes(g2[1])) q['ou' + g2[1]] = { O: g2[0], U: g2[2] };
    if (okH && g3.length === 3 && g3.every(Boolean)) q.t1 = { 1: g3[0], 0: g3[1], 2: g3[2] };
    for (const k in q) { const s = Object.values(q[k]).reduce((x, y) => x + 1 / y, 0); if (s < 1 || s > 1.16) delete q[k] }
    if (q['1x2']) out.push({ u: a.href, h: T[0].trim(), a: T[1].trim(), t: new Date(ms).toISOString(), q }) }
  return { spiele: out, n: seen.size, title: document.title, okH, heads: heads.join('|').slice(0, 120) } }

// Detailseite: alle Wettarten aufklappen und lesen, deren Name im Rechenkern bekannt ist. Quoten werden nie angeklickt.
const MK = E.M.filter(m => !/^(h[12]-)?(ah|ao|cs|h2)/.test(m.id)).map(m => ({ id: m.id, n: m.name, s: m.sel.map(s => [s.k, s.l]) }));
const norm2 = `const N = s => s.replace(/[–−]/g, '-').replace(/(\\d),(\\d)/g, '$1.$2').replace(/[^\\wÀ-ÿ.:/()+?!, &-]/g, ' ').replace(/\\s+/g, ' ').trim().toLowerCase(); const LINE = { 'over/under tore': 'ou', '1. halbzeit - over/under tore': 'h1-ou', '2. halbzeit - over/under tore': 'h2-ou', 'handicap': 'hc', '1. halbzeit - handicap': 'h1-hc', '2. halbzeit - handicap': 'h2-hc', 'team 1 - over/under tore': 'to1-', 'team 2 - over/under tore': 'to2-' };`;
const HEAD = `const heads = K => [...document.querySelectorAll('main button, main [role=button], main [aria-expanded]')].filter(b => K.has(N(b.textContent || '')) && ![...b.querySelectorAll('[role=button],[aria-expanded]')].some(c => K.has(N(c.textContent || ''))));`;
const openAll = `(MK => { ${norm2} ${HEAD} const K = new Set([...MK.map(m => N(m.n)), ...Object.keys(LINE)]); let n = 0; for (const b of heads(K)) { if (b.getAttribute('aria-expanded') === 'true') continue; b.click(); n++ } return n })`;
const readAll = `(MK => { ${norm2} ${HEAD} const by = new Map(MK.map(m => [N(m.n), m])), K = new Set([...by.keys(), ...Object.keys(LINE)]), H = heads(K), q = {}, un = [], od = s => /^\\d+\\.\\d\\d$/.test(s || '') ? +s : null;
  for (const b of H) { const name = N(b.textContent || ''), m = by.get(name), L = LINE[name]; let box = b, T = []; for (let c = 0; c < 5 && box.parentElement; c++) { box = box.parentElement; if (H.filter(h => box.contains(h)).length > 1) { T = []; break } T = (box.innerText || '').split(/\\n+/).map(s => s.trim()).filter(Boolean).slice(1); if (T.some(od)) break } if (!T.some(od)) { un.push(name + ' :: leer'); continue }
  if (L) { let line = null; for (let i = 0; i < T.length; i++) { if (/^\\d+\\.5$/.test(T[i]) && /^Over/.test(T[i + 1] || '')) line = T[i]; const h = T[i].match(/^(\\d+):(\\d+)$/); if (h) line = String(h[1] - h[2]); if (line === null) continue; const v = od(T[i + 1]); if (!v) continue; const k = /^Over/.test(T[i]) ? 'O' : /^Under/.test(T[i]) ? 'U' : /^[1X2]$/.test(T[i]) ? T[i] : null; if (k) (q[L + line] ??= {})[k] = v } continue }
  let hit = 0; for (let i = 0; i < T.length - 1; i++) { const v = od(T[i + 1]); if (!v) continue; const l = N(T[i]), s = m.s.find(s => N(s[1]) === l || s[0].toLowerCase() === l); if (s) { (q[m.id] ??= {})[s[0]] = v; hit++ } } if (!hit) un.push(name + ' :: ' + T.slice(0, 6).join('|')) } return { q, un } })`;

const feed = { angebot: { stand: new Date().toISOString(), sport: [] } }; let ok = true;
const prev = process.env.PREV && fs.existsSync(process.env.PREV) ? JSON.parse(fs.readFileSync(process.env.PREV, 'utf8')) : {};
const xml = await get(MAP), paths = [...new Set([...xml.matchAll(/\/de\/sporttip\/sportwetten\/([^<?\s]+)/g)].map(m => m[1].replace(/\/$/, '')))];
const skip = /langzeitwetten|turnierwetten|-vs-/, leagues = paths.filter(p => /^fussball\/[^/]+\/[^/]+$/.test(p) && !skip.test(p)).map(p => p.slice(9));
for (const c of ['champions-league', 'europa-league', 'conference-league']) if (paths.includes('fussball/' + c) && !leagues.some(l => l.startsWith(c + '/'))) leagues.push(c);
const br = await chromium.launch({ channel: 'chrome' }), pg = await br.newPage({ locale: 'de-CH', viewport: { width: 1400, height: 1000 } });
await pg.route('**/*', r => ['image', 'font', 'media'].includes(r.request().resourceType()) ? r.abort() : r.continue());
const dir = []; let good = 0, fail = 0, teamsMiss = [];
for (const slug of leagues) { const id = 'liga_' + slug.replace(/\W+/g, '-'); let name = NAME[slug];
  try { const res = await pg.goto(B + 'fussball/' + slug, { waitUntil: 'domcontentloaded', timeout: 40000 }); if ([401, 403, 429].includes(res?.status())) { log.push(`Sporttip hat den Zugriff abgelehnt (${res.status()}).`); ok = false; break }
    await pg.waitForSelector('main a[href*="-vs-"]', { timeout: 20000 }).catch(() => {}); await pg.waitForTimeout(1200);
    const r = await pg.evaluate(read, DAYS); if (!name) { name = r.title.split(/ Fussball - | - /)[0].trim(); if (!name || /Sporttip|Swisslos|Wetten/.test(name)) name = slug.split('/').reverse().map(s => s.replace(/-/g, ' ')).join(', ') }
    dir.push({ n: name, l: '', z: r.n, u: B + 'fussball/' + slug }); console.log(slug, '|', name, '|', r.n, 'Spiele,', r.spiele.length, 'mit 1X2,', r.spiele.filter(m => Object.keys(m.q).some(k => k.startsWith('ou'))).length, 'mit O/U', r.okH, r.heads);
    if (r.n) good++; if (!r.spiele.length) continue;
    feed[id] = { liga: name, stand: new Date().toISOString(), spiele: r.spiele };
    try { const e = await results(slug, [...new Set(r.spiele.flatMap(m => [m.h, m.a]))], r.spiele); if (e?.rows.length) { feed['res_' + slug.replace(/\W+/g, '-')] = { liga: name, voll: true, rows: e.rows }; if (e.miss.length) teamsMiss.push(name + ': ' + e.miss.join(', ')) } } catch (e) { log.push('Resultate fehlen: ' + name); console.log(String(e)); const o = prev['res_' + slug.replace(/\W+/g, '-')]; if (o) feed['res_' + slug.replace(/\W+/g, '-')] = o }
  } catch (e) { fail++; console.log(slug, String(e).slice(0, 200)); if (prev[id]) feed[id] = prev[id] }
}
// Einzelspiele der nächsten 36 Stunden mit allen Wettarten, höchstens 60
const soon = Object.values(feed).filter(f => f.spiele).flatMap(f => f.spiele).filter(m => Date.parse(m.t) - Date.now() < 36 * 36e5).sort((a, b) => a.t < b.t ? -1 : 1).slice(0, 60); let det = 0; const unk = {};
if (ok) for (const m of soon) { try { const r = await pg.goto(m.u, { waitUntil: 'domcontentloaded', timeout: 30000 }); if ([401, 403, 429].includes(r?.status())) { log.push('Einzelspiele wurden abgelehnt.'); break }
    await pg.waitForFunction(() => /Endergebnis[\s\S]*\d\.\d\d/.test(document.querySelector('main')?.innerText || ''), null, { timeout: 15000 }); await pg.waitForTimeout(500);
    const n = await pg.evaluate(`${openAll}(${JSON.stringify(MK)})`); await pg.waitForTimeout(700); const d = await pg.evaluate(`${readAll}(${JSON.stringify(MK)})`);
    for (const i in d.q) { const e = E.by[i], v = e && e.sel.map(s => d.q[i][s.k]); if (!e || v.some(x => !x)) { if (e && !['cs', 'mg', 'sv'].includes(i)) continue; if (!e) continue } const s = v.reduce((a, x) => a + 1 / x, 0), one = /dc$/.test(i) ? 2 : 1; if (/mg$|cs$|^db|^do|^dh|^tm|2up/.test(i) || (s >= one * .99 && s <= one * 1.35)) m.q[i] = d.q[i] }
    if (Object.keys(d.q).length > 4) { det++; m.d = 1 } for (const u of d.un) unk[u.split(' :: ')[0]] ??= u; if (det < 3) console.log('Detail', m.h, '-', m.a, 'geklickt', n, 'Wettarten', Object.keys(m.q).length, JSON.stringify(m.q.dc), JSON.stringify(m.q['ou1.5'])) } catch (e) { console.log('Detail fehlt', m.h, '-', m.a, String(e).slice(0, 120)) } }
console.log('Einzelspiele gelesen', det, 'von', soon.length, '| nicht zugeordnet:', Object.values(unk).slice(0, 25).join(' ## '));
await br.close();
if (!good) { ok = false; for (const k in prev) if (k.startsWith('liga_') || k.startsWith('res_')) feed[k] ??= prev[k] }
const nice = s => s.split('-').map(w => w[0]?.toUpperCase() + w.slice(1)).join(' '), sp = {};
for (const p of paths) { const a = p.split('/'); if (a[0] === 'fussball') continue; sp[a[0]] ??= []; if (a.length === 3 && !skip.test(p)) sp[a[0]].push({ n: nice(a[2]), l: nice(a[1]), z: null, u: B + p }) }
feed.angebot.sport = [{ n: 'Fussball', z: null, u: B + 'fussball', b: dir }, ...Object.entries(sp).sort((a, b) => ['eishockey', 'tennis'].includes(b[0]) - ['eishockey', 'tennis'].includes(a[0])).map(([k, b]) => ({ n: nice(k), z: null, u: B + k, b }))];
// Tipp pro Spiel festhalten (einmal, höchstens 24 Stunden vor Anpfiff) und nach dem Spiel auswerten
// n: 4 = Tipp aus der berechneten Teamstärke (ab 28.12.2026), n: 3 = aus dem gezählten Vergleich. Offene Tipps der früheren Auswahl fallen weg, gespielte bleiben.
const A = (prev.archiv?.tipps || []).filter(a => a.n >= 3 && a.kl !== 'ohne' || Date.parse(a.t) < Date.now()), P = {}, rowsOf = l => Object.values(feed).find(f => f.rows && f.liga === l)?.rows;
for (const f of Object.values(feed).filter(f => f.spiele)) { const X = rowsOf(f.liga); P[f.liga] = X?.length >= 60 ? FIT(X, Date.now()) : null;
  for (const m of f.spiele) { const h = (Date.parse(m.t) - Date.now()) / 36e5; if (h <= 0 || h > 24 || Date.now() - Date.parse(f.stand) > 2 * 36e5) continue; const id = m.t.slice(0, 10) + '|' + m.h + '|' + m.a; if (A.some(a => a.id === id)) continue; const z = PICK.pick(m, P[f.liga], X, null, f.liga); if (z && z.o && z.D) A.push({ id, n: 4, kl: z.kl, liga: f.liga, h: m.h, a: m.a, t: m.t, am: new Date().toISOString(), i: z.i, k: z.k, o: z.o, p: +z.p.toFixed(4), mo: z.mo ? 1 : 0, c: z.c.filter(c => c[1]).length, cn: z.c.length }) } }
const csvRows = {}; for (const slug of [...Object.keys(CSV), ...Object.keys(TS)]) { const l = NAME[slug] || dir.find(d => d.u.endsWith('/' + slug))?.n; if (l) csvRows[l] = slug }
for (const l of new Set(A.filter(a => !a.r && Date.parse(a.t) < Date.now() - 3 * 36e5).map(a => a.liga))) { let X = rowsOf(l); const op = A.filter(a => a.liga === l && !a.r); if (!X && csvRows[l]) X = await results(csvRows[l], [...new Set(op.flatMap(a => [a.h, a.a]))], op).then(e => e?.rows).catch(() => null); if (!X) continue;
  for (const a of op) { const r = X.find(r => r[1] === a.h && r[2] === a.a && Math.abs(Date.parse(r[0]) - Date.parse(a.t)) < 2 * 864e5); if (r) { a.r = [r[3], r[4]]; a.ok = PICK.hit(a.i, a.k, r[3], r[4]) ? 1 : 0 } } }
feed.archiv = { v: 3, stand: new Date().toISOString(), tipps: A.slice(-3000) };
for (const f of Object.values(feed)) for (const m of f.spiele || []) delete m.u;
const n = Object.values(feed).filter(f => f.spiele).reduce((s, f) => s + f.spiele.length, 0), nl = Object.values(feed).filter(f => f.spiele).length;
feed.bericht = { stand: new Date().toISOString(), ok, text: `${n} Spiele aus ${nl} Ligen in den nächsten ${DAYS} Tagen gelesen.${fail ? ` ${fail} Ligen nicht lesbar.` : ''}${log.length ? ' ' + log.join(' ') : ''}${teamsMiss.length ? '\nOhne Modell, weil der Teamname nicht zugeordnet ist: ' + teamsMiss.join('; ') + '.' : ''}` };
fs.writeFileSync(OUT, JSON.stringify(feed)); fs.writeFileSync(OUT.replace(/[^/]+$/, 'tsdb.json'), JSON.stringify(neu)); console.log(feed.bericht.text);
