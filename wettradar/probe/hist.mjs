import fs from 'node:fs';
const [, , id, out] = process.argv, S = ms => new Promise(r => setTimeout(r, ms)), T = 'https://www.thesportsdb.com/api/v1/json/123/';
const j = async u => { for (let k = 0; k < 6; k++) { await S(3000); const r = await fetch(u).catch(() => null); if (r?.status === 200) { try { return JSON.parse(await r.text()) } catch { return {} } } console.log('HTTP', r?.status, u.slice(-40)); await S(45000) } throw Error('aufgegeben ' + u) };
const res = { id, saisons: {} };
for (const s of ['4633', '4824'].includes(id) ? ['2025', '2026', '2026-2027'] : ['2025-2026', '2026-2027']) { const E = []; let leer = 0; for (let r = 1; r <= 46 && leer < 2; r++) { const e = (await j(`${T}eventsround.php?id=${id}&r=${r}&s=${s}`)).events || []; if (!e.length) leer++; else leer = 0; for (const x of e) E.push([+r, x.dateEvent, x.strTimestamp || '', x.strHomeTeam, x.strAwayTeam, x.intHomeScore, x.intAwayScore, x.strStatus, x.strPostponed]) } res.saisons[s] = E; console.log(id, s, E.length, E.filter(x => x[5] !== null && x[5] !== '').length) }
fs.writeFileSync(out, JSON.stringify(res));
