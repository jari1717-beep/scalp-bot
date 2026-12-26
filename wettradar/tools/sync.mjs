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
const ALIAS = { 'Man Utd': 'Man United', 'Nottingham Forest': "Nott'm Forest", 'Venedig': 'Venezia', 'AC Milan': 'Milan', 'Inter Mailand': 'Inter', 'AS Roma': 'Roma', 'Sheffield Utd': 'Sheffield United', 'Sheffield Wed': 'Sheffield Weds', 'Q.P. Rangers': 'QPR', 'Bayern München': 'Bayern Munich', '1. FC Köln': 'FC Koln', 'HSV': 'Hamburg', 'Gladbach': "M'gladbach", 'Eintracht Frankfurt': 'Ein Frankfurt', 'Werder': 'Werder Bremen', 'Atl. Madrid': 'Ath Madrid', 'Ath. Bilbao': 'Ath Bilbao', 'Espanyol': 'Espanol', 'Real Sociedad': 'Sociedad', 'Rayo Vallecano': 'Vallecano', 'Racing Santander': 'Santander', 'Deportivo De A Coruna': 'La Coruna', 'Celta Vigo': 'Celta', 'Real Betis': 'Betis', 'RC Strassburg': 'Strasbourg', 'Nizza': 'Nice', 'Paris SG': 'Paris SG', 'Paris FC': 'Paris FC', 'Sporting Lissabon': 'Sp Lisbon', 'Grasshopper Club Zürich': 'Grasshoppers', 'BSC Young Boys': 'Young Boys', 'Sporting Braga': 'Sp Braga', 'OH Leuven': 'Oud-Heverlee Leuven', 'Bristol Rovers': 'Bristol Rvs', 'MK Dons': 'Milton Keynes Dons', 'Sporting Gijon': 'Sp Gijon', 'FC Dundee': 'Dundee', 'Dundee Utd': 'Dundee United', 'Dundee United': 'Dundee United', 'FC St.Gallen 1879': 'St. Gallen' };
const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\b(fc|cf|ac|as|sc|sv|bsc|rc|osc|fsv|vfb|vfl|tsg|1|club|1893|1879|05|04)\b/g, ' ').replace(/\s+/g, ' ').trim();
const get = async u => { const r = await fetch(u); if (!r.ok) throw Error(r.status + ' ' + u); return r.text() };

function rows(txt, neu) { const L = txt.replace(/^\ufeff/, '').split(/\r?\n/).filter(Boolean).map(l => l.split(',')), H = L.shift(), i = n => H.indexOf(n), d = i('Date'), c = neu ? ['Home', 'Away', 'HG', 'AG'].map(i) : ['HomeTeam', 'AwayTeam', 'FTHG', 'FTAG'].map(i);
  const X = ['HTHG', 'HTAG', 'HS', 'AS', 'HST', 'AST', 'HC', 'AC', 'HF', 'AF', 'HY', 'AY', 'HR', 'AR'].map(i);
  return L.map(r => { const p = (r[d] || '').split('/'); if (p.length < 3 || r[c[2]] === '' || isNaN(+r[c[2]]) || isNaN(+r[c[3]])) return null; const y = p[2].length === 2 ? '20' + p[2] : p[2]; const v = X.map(j => j < 0 || r[j] === '' || r[j] === undefined || isNaN(+r[j]) ? null : +r[j]); return [`${y}-${p[1]}-${p[0]}`, r[c[0]], r[c[1]], +r[c[2]], +r[c[3]], ...(v.some(x => x !== null) ? v : [])] }).filter(r => r && r[0] >= '2025-07-01') }
async function results(slug, teams) { const k = CSV[slug]; if (!k) return null; let R = [];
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
  let hit = 0; for (let i = 0; i < T.length - 1; i++) { const v = od(T[i + 1]); if (!v) continue; const l = N(T[i]), s = m.s.find(s => N(s[1]) === l || s[0].toLowerCase() === l); if (s) { (q[m.id] ??= {})[s[0]] = v; hit++ } } if (!hit) un.push(name + ' :: ' + T.slice(0, 6).join('|')) } const e = [...document.querySelectorAll('main *')].find(x => x.children.length === 0 && N(x.textContent) === 'doppelte chance'); return { q, un, dbg: H.length + ' Köpfe; ' + (e ? [e, e.parentElement, e.parentElement.parentElement, e.parentElement.parentElement.parentElement].map(x => x.cloneNode(false).outerHTML.slice(0, 160)).join(' < ') : 'keine DC') } })`;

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
    try { const e = await results(slug, [...new Set(r.spiele.flatMap(m => [m.h, m.a]))]); if (e) { feed['res_' + slug.replace(/\W+/g, '-')] = { liga: name, voll: true, rows: e.rows }; if (e.miss.length) teamsMiss.push(name + ': ' + e.miss.join(', ')) } } catch (e) { log.push('Resultate fehlen: ' + name); console.log(String(e)); const o = prev['res_' + slug.replace(/\W+/g, '-')]; if (o) feed['res_' + slug.replace(/\W+/g, '-')] = o }
  } catch (e) { fail++; console.log(slug, String(e).slice(0, 200)); if (prev[id]) feed[id] = prev[id] }
}
// Einzelspiele der nächsten 36 Stunden mit allen Wettarten, höchstens 60
const soon = Object.values(feed).filter(f => f.spiele).flatMap(f => f.spiele).filter(m => Date.parse(m.t) - Date.now() < 36 * 36e5).sort((a, b) => a.t < b.t ? -1 : 1).slice(0, 60); let det = 0; const unk = {};
if (ok) for (const m of soon) { try { const r = await pg.goto(m.u, { waitUntil: 'domcontentloaded', timeout: 30000 }); if ([401, 403, 429].includes(r?.status())) { log.push('Einzelspiele wurden abgelehnt.'); break }
    await pg.waitForFunction(() => /Endergebnis[\s\S]*\d\.\d\d/.test(document.querySelector('main')?.innerText || ''), null, { timeout: 15000 }); await pg.waitForTimeout(500);
    const n = await pg.evaluate(`${openAll}(${JSON.stringify(MK)})`); await pg.waitForTimeout(700); const d = await pg.evaluate(`${readAll}(${JSON.stringify(MK)})`);
    for (const i in d.q) { const e = E.by[i], v = e && e.sel.map(s => d.q[i][s.k]); if (!e || v.some(x => !x)) { if (e && !['cs', 'mg', 'sv'].includes(i)) continue; if (!e) continue } const s = v.reduce((a, x) => a + 1 / x, 0), one = /dc$/.test(i) ? 2 : 1; if (/mg$|cs$|^db|^do|^dh|^tm|2up/.test(i) || (s >= one * .99 && s <= one * 1.35)) m.q[i] = d.q[i] }
    if (Object.keys(d.q).length > 4) { det++; m.d = 1 } for (const u of d.un) unk[u.split(' :: ')[0]] ??= u; if (soon.indexOf(m) < 2) console.log(d.dbg); if (det < 3) console.log('Detail', m.h, '-', m.a, 'geklickt', n, 'Wettarten', Object.keys(m.q).length, JSON.stringify(m.q.dc), JSON.stringify(m.q['ou1.5'])) } catch (e) { console.log('Detail fehlt', m.h, '-', m.a, String(e).slice(0, 120)) } }
console.log('Einzelspiele gelesen', det, 'von', soon.length, '| nicht zugeordnet:', Object.values(unk).slice(0, 25).join(' ## '));
await br.close();
if (!good) { ok = false; for (const k in prev) if (k.startsWith('liga_') || k.startsWith('res_')) feed[k] ??= prev[k] }
const nice = s => s.split('-').map(w => w[0]?.toUpperCase() + w.slice(1)).join(' '), sp = {};
for (const p of paths) { const a = p.split('/'); if (a[0] === 'fussball') continue; sp[a[0]] ??= []; if (a.length === 3 && !skip.test(p)) sp[a[0]].push({ n: nice(a[2]), l: nice(a[1]), z: null, u: B + p }) }
feed.angebot.sport = [{ n: 'Fussball', z: null, u: B + 'fussball', b: dir }, ...Object.entries(sp).sort((a, b) => ['eishockey', 'tennis'].includes(b[0]) - ['eishockey', 'tennis'].includes(a[0])).map(([k, b]) => ({ n: nice(k), z: null, u: B + k, b }))];
// Tipp pro Spiel festhalten (einmal, höchstens 24 Stunden vor Anpfiff) und nach dem Spiel auswerten
const A = Array.isArray(prev.archiv?.tipps) ? prev.archiv.tipps : [], P = {}, rowsOf = l => Object.values(feed).find(f => f.rows && f.liga === l)?.rows;
for (const f of Object.values(feed).filter(f => f.spiele)) { const X = rowsOf(f.liga); P[f.liga] = X?.length >= 60 ? FIT(X, Date.now()) : null;
  for (const m of f.spiele) { const h = (Date.parse(m.t) - Date.now()) / 36e5; if (h <= 0 || h > 24 || Date.now() - Date.parse(f.stand) > 2 * 36e5) continue; const id = m.t.slice(0, 10) + '|' + m.h + '|' + m.a; if (A.some(a => a.id === id)) continue; const z = PICK.pick(m, P[f.liga], X); if (z) A.push({ id, liga: f.liga, h: m.h, a: m.a, t: m.t, am: new Date().toISOString(), i: z.i, k: z.k, o: z.o, p: +z.p.toFixed(4), mo: z.mo ? 1 : 0, c: z.c.filter(c => c[1]).length, cn: z.c.length }) } }
const csvRows = {}; for (const slug in CSV) { const l = NAME[slug] || dir.find(d => d.u.endsWith('/' + slug))?.n; if (l) csvRows[l] = slug }
for (const l of new Set(A.filter(a => !a.r && Date.parse(a.t) < Date.now() - 3 * 36e5).map(a => a.liga))) { let X = rowsOf(l); const op = A.filter(a => a.liga === l && !a.r); if (!X && csvRows[l]) X = await results(csvRows[l], [...new Set(op.flatMap(a => [a.h, a.a]))]).then(e => e?.rows).catch(() => null); if (!X) continue;
  for (const a of op) { const r = X.find(r => r[1] === a.h && r[2] === a.a && Math.abs(Date.parse(r[0]) - Date.parse(a.t)) < 2 * 864e5); if (r) { a.r = [r[3], r[4]]; a.ok = PICK.hit(a.i, a.k, r[3], r[4]) ? 1 : 0 } } }
feed.archiv = { stand: new Date().toISOString(), tipps: A.slice(-3000) };
for (const f of Object.values(feed)) for (const m of f.spiele || []) delete m.u;
const n = Object.values(feed).filter(f => f.spiele).reduce((s, f) => s + f.spiele.length, 0), nl = Object.values(feed).filter(f => f.spiele).length;
feed.bericht = { stand: new Date().toISOString(), ok, text: `${n} Spiele aus ${nl} Ligen in den nächsten ${DAYS} Tagen gelesen.${fail ? ` ${fail} Ligen nicht lesbar.` : ''}${log.length ? ' ' + log.join(' ') : ''}${teamsMiss.length ? '\nOhne Modell, weil der Teamname nicht zugeordnet ist: ' + teamsMiss.join('; ') + '.' : ''}` };
fs.writeFileSync(OUT, JSON.stringify(feed)); console.log(feed.bericht.text);
