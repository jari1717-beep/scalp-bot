import { chromium } from 'playwright-core';
const S = ms => new Promise(r => setTimeout(r, ms));
const T = 'https://www.thesportsdb.com/api/v1/json/123/';
const j = async u => { await S(2300); const r = await fetch(u); const t = await r.text(); try { return JSON.parse(t) } catch { return { status: r.status, t: t.slice(0, 200) } } };
try { for (const u of ['https://www.thesportsdb.com/robots.txt']) console.log(u, (await (await fetch(u)).text()).slice(0, 600));
  for (const c of ['Portugal', 'Egypt', 'Israel', 'Saudi Arabia', 'Australia', 'Japan', 'United Arab Emirates', 'Wales']) { const d = await j(T + 'search_all_leagues.php?s=Soccer&c=' + encodeURIComponent(c)); console.log(c, JSON.stringify((d.countries || d.leagues || [d]).map(l => [l.idLeague, l.strLeague, l.strCurrentSeason, l.t]))) }
  for (const [id, s] of [['4356', '2026-2027'], ['4829', '2026-2027'], ['4668', '2026-2027'], ['4644', '2026-2027'], ['4676', '2026-2027'], ['4633', '2026']]) { const d = await j(`${T}eventsseason.php?id=${id}&s=${s}`), e = d.events || []; console.log('Saison', id, s, e.length, JSON.stringify(e.slice(-2).map(x => [x.strLeague, x.dateEvent, x.strHomeTeam, x.strAwayTeam, x.intHomeScore, x.intAwayScore])), d.t || ''); for (const r of [10, 14]) { const q = await j(`${T}eventsround.php?id=${id}&r=${r}&s=${s}`), v = q.events || []; console.log('  Runde', r, v.length, JSON.stringify(v.slice(0, 3).map(x => [x.dateEvent, x.strHomeTeam, x.strAwayTeam, x.intHomeScore, x.intAwayScore]))) } }
} catch (e) { console.log('TSDB', String(e)) }
const br = await chromium.launch({ channel: 'chrome', args: ['--no-sandbox'] }), pg = await (await br.newContext({ locale: 'de-CH', timezoneId: 'Europe/Zurich', viewport: { width: 1300, height: 1400 } })).newPage(); const log = [];
pg.on('response', r => { const u = r.url(); if (!/\.(png|svg|woff2?|css|jpg)/.test(u) && !/google|getback/.test(u)) log.push(r.status() + ' ' + (r.headers()['content-type'] || '').slice(0, 30) + ' ' + u.slice(0, 230)) });
const B = 'https://www.swisslos.ch/de/sporttip/sportwetten/fussball/portugal/liga-portugal-2';
await pg.goto(B, { waitUntil: 'domcontentloaded' }); await pg.waitForSelector('main a[href*="-vs-"]'); await S(1500);
const href = await pg.evaluate(() => [...document.querySelectorAll('main a[href*="-vs-"]')].map(a => a.href)[1]); log.length = 0;
await pg.getByRole('tab', { name: 'Tabelle' }).click({ timeout: 8000 }).catch(e => console.log(String(e).slice(0, 200))); await S(8000); console.log('TABELLE', (await pg.innerText('main')).slice(0, 2500)); console.log(log.join('\n')); 
await pg.goto(href, { waitUntil: 'domcontentloaded' }); await S(6000);
for (const n of ['Tabellen', 'Spielstatistik', 'Wissenswertes']) { log.length = 0; await pg.getByRole('button', { name: new RegExp('^' + n) }).first().click({ timeout: 8000 }).catch(e => console.log(String(e).slice(0, 200))); await S(12000);
  console.log('=====', n, 'Frames', pg.frames().map(f => f.url().slice(0, 200)).join(' | ')); console.log(log.slice(0, 40).join('\n')); for (const f of pg.frames()) { const t = await f.evaluate(() => { const w = document.querySelector('[class*="sr-"],[class*="srl"],[class*="srt"]'); return (w ? 'WIDGET ' + w.innerText : document.body.innerText).slice(0, 3500) }).catch(() => ''); if (f !== pg.mainFrame() || t.startsWith('WIDGET')) console.log('--Frame', f.url().slice(0, 120), '\n' + t) } }
await br.close();
