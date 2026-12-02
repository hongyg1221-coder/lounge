#!/usr/bin/env node
/**
 * 시장 지표 데이터 자동 업데이트
 * Yahoo Finance 무료 API 사용 (API 키 불필요)
 *
 * 사용법:
 *   node scripts/update-market.mjs           # 전체 업데이트
 *   node scripts/update-market.mjs --us      # 미국 지표만 (05:10 KST)
 *   node scripts/update-market.mjs --kr      # 한국 지표만 (16:10 KST)
 *   node scripts/update-market.mjs --dry-run # 저장 없이 테스트
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dir = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dir, '..');
const DATA = path.join(ROOT, 'data');

const args = process.argv.slice(2);
const usOnly = args.includes('--us');
const krOnly = args.includes('--kr');
const isDry = args.includes('--dry-run');
const doAll = !usOnly && !krOnly;

// Yahoo Finance 심볼 → ohlc 키 매핑
const OHLC_SYMBOLS = [
  // US (05:10 KST 업데이트)
  { key: 'vix',    sym: '^VIX',      unit: 'pt',  us: true },
  { key: 'dxy',    sym: 'DX-Y.NYB',  unit: 'pt',  us: true },
  { key: 'usdkrw', sym: 'KRW=X',     unit: '원',  us: false, kr: true },
  { key: 'eurusd', sym: 'EURUSD=X',  unit: '$',   us: true },
  { key: 'usdjpy', sym: 'JPY=X',     unit: '¥',   us: true },
  { key: 'usdcny', sym: 'CNY=X',     unit: '¥',   us: true },
  { key: 'us10y',  sym: '^TNX',      unit: '%',   us: true },
  { key: 'us30y',  sym: '^TYX',      unit: '%',   us: true },
  { key: 'wti',    sym: 'CL=F',      unit: '$',   us: true },
  { key: 'brent',  sym: 'BZ=F',      unit: '$',   us: true },
  { key: 'gold',   sym: 'GC=F',      unit: '$',   us: true },
  { key: 'silver', sym: 'SI=F',      unit: '$',   us: true },
  { key: 'copper', sym: 'HG=F',      unit: '$',   us: true },
  { key: 'btc',    sym: 'BTC-USD',   unit: '$',   us: true },
  { key: 'eth',    sym: 'ETH-USD',   unit: '$',   us: true },
];

// morning-inventory.json 업데이트 대상
const INV_SYMBOLS = [
  { idx: 0,  sym: 'DX-Y.NYB' },   // dxy
  { idx: 1,  sym: 'KRW=X' },      // usdkrw
  { idx: 2,  sym: 'EURUSD=X' },   // eurusd
  { idx: 3,  sym: 'JPY=X' },      // usdjpy
  { idx: 4,  sym: 'CNY=X' },      // usdcny
  { idx: 5,  sym: '^IRX' },       // us2y (13주물로 대체)
  { idx: 6,  sym: '^TNX' },       // us10y
  { idx: 7,  sym: '^TYX' },       // us30y
  // { idx: 8 } 장단기 금리차 → 계산값
  // kr3y, kr10y → ECOS API로 별도 처리 (updateKoreanRates)
];

const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Accept': 'application/json',
  'Accept-Language': 'en-US,en;q=0.9',
};

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

function toDateStr(ts) {
  const d = new Date(ts * 1000);
  return d.toISOString().slice(0, 10);
}

function round4(n) { return Math.round(n * 10000) / 10000; }

async function fetchYahoo(symbol, range = '10d') {
  const url = `https://query2.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=${range}`;
  const res = await fetch(url, { headers: HEADERS });
  if (!res.ok) throw new Error(`Yahoo ${symbol}: HTTP ${res.status}`);
  const json = await res.json();
  const result = json?.chart?.result?.[0];
  if (!result) throw new Error(`Yahoo ${symbol}: 데이터 없음`);

  const timestamps = result.timestamp ?? [];
  const quote = result.indicators?.quote?.[0] ?? {};
  const opens  = quote.open  ?? [];
  const highs  = quote.high  ?? [];
  const lows   = quote.low   ?? [];
  const closes = quote.close ?? [];

  return timestamps
    .map((ts, i) => ({
      date: toDateStr(ts),
      o: opens[i],
      h: highs[i],
      l: lows[i],
      c: closes[i],
    }))
    .filter(r => r.c != null && !isNaN(r.c));
}

// --- OHLC 업데이트 ---
async function updateOhlc() {
  const ohlcFile = path.join(DATA, 'market-ohlc.json');
  const ohlc = JSON.parse(fs.readFileSync(ohlcFile, 'utf8'));

  const targets = OHLC_SYMBOLS.filter(s => {
    if (usOnly) return s.us;
    if (krOnly) return s.kr;
    return true;
  });

  let changed = 0;

  for (const { key, sym } of targets) {
    process.stdout.write(`  ${key.padEnd(10)} (${sym}) ... `);
    try {
      const rows = await fetchYahoo(sym);
      const existing = ohlc[key];
      if (!existing) { console.log('항목 없음'); continue; }

      const lastDate = existing.rows.at(-1)?.[0] ?? '2000-01-01';
      const newRows = rows.filter(r => r.date > lastDate);

      if (!newRows.length) {
        console.log('최신 (추가 없음)');
        continue;
      }

      newRows.forEach(r => {
        existing.rows.push([r.date, round4(r.o), round4(r.h), round4(r.l), round4(r.c)]);
      });

      // 최근 90일만 유지
      if (existing.rows.length > 90) {
        existing.rows = existing.rows.slice(-90);
      }

      console.log(`+${newRows.length}행 (최신: ${newRows.at(-1).date})`);
      changed++;
    } catch (e) {
      console.log(`✗ ${e.message}`);
    }
    await sleep(400);
  }

  if (!isDry && changed > 0) {
    fs.writeFileSync(ohlcFile, JSON.stringify(ohlc));
    console.log(`\nmarket-ohlc.json 저장 (${changed}개 갱신)`);
  }
  return changed;
}

// --- morning-inventory.json 업데이트 ---
async function updateInventory() {
  const invFile = path.join(DATA, 'morning-inventory.json');
  const inv = JSON.parse(fs.readFileSync(invFile, 'utf8'));
  const assets = inv.assets ?? inv;

  let changed = 0;
  const symCache = new Map();

  // 먼저 전체 심볼 fetch (캐시)
  const uniqueSyms = [...new Set(INV_SYMBOLS.map(x => x.sym))];
  for (const sym of uniqueSyms) {
    try {
      const rows = await fetchYahoo(sym, '5d');
      symCache.set(sym, rows);
    } catch (e) {
      symCache.set(sym, []);
      console.log(`  inventory fetch 실패 (${sym}): ${e.message}`);
    }
    await sleep(300);
  }

  for (const { idx, sym } of INV_SYMBOLS) {
    const item = assets[idx];
    if (!item || !Array.isArray(item)) continue;
    const histRows = item[6];
    if (!Array.isArray(histRows)) continue;

    const rows = symCache.get(sym) ?? [];
    if (!rows.length) continue;

    // "MM/DD" 형식으로 변환
    const lastEntry = histRows.at(-1)?.[0] ?? '01/01';
    const [lm, ld] = lastEntry.split('/').map(Number);
    const lastDate = new Date(2026, lm - 1, ld);

    const newEntries = rows
      .map(r => {
        const d = new Date(r.date);
        const mmdd = `${String(d.getMonth() + 1).padStart(2,'0')}/${String(d.getDate()).padStart(2,'0')}`;
        return [mmdd, round4(r.c), d];
      })
      .filter(([, , d]) => d > lastDate);

    if (!newEntries.length) continue;

    newEntries.forEach(([mmdd, val]) => histRows.push([mmdd, val]));
    // 최근 60개만 유지
    if (histRows.length > 60) item[6] = histRows.slice(-60);
    changed++;
  }

  // 장단기 금리차 (us10y - us2y) 재계산
  const us2y = assets[5]?.[6];
  const us10y = assets[6]?.[6];
  const spread = assets[8]?.[6];
  if (us2y && us10y && spread) {
    const us2yMap = new Map(us2y.map(r => [r[0], r[1]]));
    const us10yMap = new Map(us10y.map(r => [r[0], r[1]]));
    const lastSpreadDate = spread.at(-1)?.[0] ?? '01/01';
    us10y.forEach(([date, v10]) => {
      if (date <= lastSpreadDate) return;
      const v2 = us2yMap.get(date);
      if (v2 != null) spread.push([date, round4(v10 - v2)]);
    });
    if (spread.length > 60) assets[8][6] = spread.slice(-60);
  }

  if (!isDry && changed > 0) {
    fs.writeFileSync(invFile, JSON.stringify(inv));
    console.log(`morning-inventory.json 저장 (${changed}개 항목 갱신)`);
  }
  return changed;
}

// --- ECOS API로 한국 국채 금리 업데이트 ---
async function updateKoreanRates() {
  const apiKey = process.env.BOK_API_KEY;
  if (!apiKey) { console.log('  BOK_API_KEY 미설정 — 한국 국채 금리 건너뜀'); return 0; }

  const invFile = path.join(DATA, 'morning-inventory.json');
  const inv = JSON.parse(fs.readFileSync(invFile, 'utf8'));
  const assets = inv.assets ?? inv;

  // 최근 10일 범위
  const end = new Date();
  const start = new Date(end); start.setDate(start.getDate() - 14);
  const fmt = d => d.toISOString().slice(0,10).replace(/-/g,'');
  const startStr = fmt(start), endStr = fmt(end);

  const targets = [
    { idx: 9,  itemCode: '010200000', label: 'kr3y' },
    { idx: 10, itemCode: '010210000', label: 'kr10y' },
  ];

  let changed = 0;
  console.log('\n[3] 한국 국채 금리 (ECOS API)');
  for (const { idx, itemCode, label } of targets) {
    const item = assets[idx];
    if (!item || !Array.isArray(item?.[6])) continue;
    const histRows = item[6];
    const lastEntry = histRows.at(-1)?.[0] ?? '01/01';
    const [lm, ld] = lastEntry.split('/').map(Number);
    const lastDate = new Date(2026, lm - 1, ld);

    try {
      const url = `https://ecos.bok.or.kr/api/StatisticSearch/${apiKey}/json/kr/1/20/817Y002/D/${startStr}/${endStr}/${itemCode}`;
      const res = await fetch(url);
      const json = await res.json();
      const rows = json.StatisticSearch?.row ?? [];
      const newEntries = rows
        .filter(r => r.DATA_VALUE)
        .map(r => {
          const y = r.TIME.slice(0,4), m = r.TIME.slice(4,6), d = r.TIME.slice(6,8);
          const mmdd = `${m}/${d}`;
          return [mmdd, parseFloat(r.DATA_VALUE), new Date(`${y}-${m}-${d}`)];
        })
        .filter(([,,d]) => d > lastDate);

      if (newEntries.length) {
        newEntries.forEach(([mmdd, val]) => histRows.push([mmdd, val]));
        if (histRows.length > 60) item[6] = histRows.slice(-60);
        console.log(`  ${label}: +${newEntries.length}행 (최신: ${newEntries.at(-1)[0]})`);
        changed++;
      } else {
        console.log(`  ${label}: 새 데이터 없음`);
      }
    } catch (e) {
      console.log(`  ${label} 실패: ${e.message}`);
    }
    await sleep(300);
  }

  if (!isDry && changed > 0) {
    fs.writeFileSync(invFile, JSON.stringify(inv));
    console.log(`morning-inventory.json 저장 (${changed}개 갱신)`);
  }
  return changed;
}

// --- chart-alternatives.json 업데이트 ---
async function updateChartAlternatives() {
  const altFile = path.join(DATA, 'chart-alternatives.json');
  const alt = JSON.parse(fs.readFileSync(altFile, 'utf8'));

  const dailyTargets = [
    { key: 'usdkrw', sym: 'KRW=X' },
    { key: 'usdjpy', sym: 'JPY=X' },
    { key: 'eurusd', sym: 'EURUSD=X' },
    { key: 'usdcny', sym: 'CNY=X' },
    { key: 'wti_spot', sym: 'CL=F' },
    { key: 'brent_spot', sym: 'BZ=F' },
    { key: 'dxy', sym: 'DX-Y.NYB' },
  ];
  const monthlyTargets = [
    { key: 'gold', sym: 'GC=F' },
    { key: 'silver', sym: 'SI=F' },
    { key: 'copper', sym: 'HG=F' },
  ];

  let changed = 0;
  console.log('\n[4] 차트 대안 이력 (chart-alternatives)');

  for (const { key, sym } of dailyTargets) {
    const item = alt[key];
    if (!item?.data) continue;
    const lastDate = item.data.at(-1)?.[0] ?? '2000-01-01';
    process.stdout.write(`  ${key.padEnd(12)} ... `);
    try {
      const rows = await fetchYahoo(sym, '15d');
      const newRows = rows.filter(r => r.date > lastDate);
      if (!newRows.length) { console.log('최신'); continue; }
      newRows.forEach(r => item.data.push([r.date, round4(r.c)]));
      console.log(`+${newRows.length}행 (최신: ${newRows.at(-1).date})`);
      changed++;
    } catch (e) { console.log(`✗ ${e.message}`); }
    await sleep(400);
  }

  for (const { key, sym } of monthlyTargets) {
    const item = alt[key];
    if (!item?.data) continue;
    const lastDate = item.data.at(-1)?.[0] ?? '2000-01-01';
    process.stdout.write(`  ${key.padEnd(12)} (월별) ... `);
    try {
      const url = `https://query2.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?interval=1mo&range=6mo`;
      const res = await fetch(url, { headers: HEADERS });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      const result = json?.chart?.result?.[0];
      const timestamps = result?.timestamp ?? [];
      const closes = result?.indicators?.quote?.[0]?.close ?? [];
      const newRows = timestamps
        .map((ts, i) => ({ date: toDateStr(ts).slice(0, 7) + '-01', c: closes[i] }))
        .filter(r => r.c != null && r.date > lastDate);
      if (!newRows.length) { console.log('최신'); continue; }
      newRows.forEach(r => item.data.push([r.date, round4(r.c)]));
      console.log(`+${newRows.length}행 (최신: ${newRows.at(-1).date})`);
      changed++;
    } catch (e) { console.log(`✗ ${e.message}`); }
    await sleep(400);
  }

  if (!isDry && changed > 0) {
    fs.writeFileSync(altFile, JSON.stringify(alt));
    console.log(`chart-alternatives.json 저장 (${changed}개 갱신)`);
  }
  return changed;
}

// --- app.js 캐시버전 갱신 ---
function bumpCache(files) {
  if (isDry) return;
  const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  // JSON 캐시 버전: app.js, market-charts.js, morning-inventory.js 내 JSON fetch 경로 갱신
  for (const jsFile of ['app.js', 'market-charts.js', 'morning-inventory.js']) {
    const filePath = path.join(ROOT, jsFile);
    if (!fs.existsSync(filePath)) continue;
    let src = fs.readFileSync(filePath, 'utf8');
    for (const f of files) {
      src = src.replace(new RegExp(`(['"]data/${f}\\?v=)[\\d]{8}[a-z0-9]*(['"])`, 'g'), (_, q1, q2) => `${q1}${today}a${q2}`);
    }
    fs.writeFileSync(filePath, src);
  }
  // index.html의 JS 로드 버전 갱신 (브라우저가 새 JS 파일을 받도록)
  const indexPath = path.join(ROOT, 'index.html');
  if (fs.existsSync(indexPath)) {
    let html = fs.readFileSync(indexPath, 'utf8');
    for (const jsFile of ['market-charts.js', 'morning-inventory.js']) {
      html = html.replace(new RegExp(`(${jsFile}\\?v=)[\\d]{8}[a-z0-9]*`, 'g'), (_, p) => `${p}${today}a`);
    }
    fs.writeFileSync(indexPath, html);
  }
}

// --- 실행 ---
console.log(`지표 업데이트 시작 | ${usOnly ? 'US' : krOnly ? 'KR' : '전체'} | dry=${isDry}`);

let totalChanged = 0;

console.log('\n[1] OHLC 차트 데이터');
totalChanged += await updateOhlc();

console.log('\n[2] 지표 스냅샷 (morning-inventory)');
totalChanged += await updateInventory();

if (krOnly || doAll) totalChanged += await updateKoreanRates();

if (usOnly || doAll) totalChanged += await updateChartAlternatives();

if (totalChanged > 0 && !isDry) {
  bumpCache(['market-ohlc.json', 'morning-inventory.json', 'chart-alternatives.json']);
  console.log('\napp.js 캐시버전 갱신 완료');
}

console.log(`\n완료: 총 ${totalChanged}개 갱신`);
if (totalChanged === 0) console.log('(모두 최신 상태)');
