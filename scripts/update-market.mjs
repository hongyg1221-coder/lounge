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

  // snapshots 갱신 (DXY, WTI, 브렌트, 금, 은, 구리, BTC, ETH, VIX)
  {
    const snapTargets = [
      { key: 'dxy',    sym: 'DX-Y.NYB', isAbs: false },
      { key: 'wti',    sym: 'CL=F',     isAbs: false },
      { key: 'brent',  sym: 'BZ=F',     isAbs: false },
      { key: 'gold',   sym: 'GC=F',     isAbs: false },
      { key: 'silver', sym: 'SI=F',     isAbs: false },
      { key: 'copper', sym: 'HG=F',     isAbs: false },
      { key: 'btc',    sym: 'BTC-USD',  isAbs: false },
      { key: 'eth',    sym: 'ETH-USD',  isAbs: false },
      { key: 'vix',    sym: '^VIX',     isAbs: true  },
    ];
    console.log('  [snapshots]');
    // 기준일 계산 헬퍼
    function baseClose(rows, targetDate) {
      return rows.filter(r => r.date <= targetDate).at(-1)?.c;
    }
    const now = new Date();
    const yyyy = now.getUTCFullYear();
    const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
    const mtdBase = `${yyyy}-${mm}-01`; // 이번 달 1일 → 그 이전 마지막 거래일이 직전 월말
    const ytdBase = `${yyyy}-01-01`;    // 올해 1월 1일 → 그 이전 마지막 거래일이 전년 말
    const ago7 = new Date(now); ago7.setUTCDate(ago7.getUTCDate() - 7);
    const ago90 = new Date(now); ago90.setUTCDate(ago90.getUTCDate() - 90);
    const ago7Str  = ago7.toISOString().slice(0, 10);
    const ago90Str = ago90.toISOString().slice(0, 10);

    for (const { key, sym, isAbs } of snapTargets) {
      process.stdout.write(`    ${key.padEnd(8)} ... `);
      try {
        const rows = await fetchYahoo(sym, '1y');
        if (rows.length < 2) { console.log('데이터 부족'); continue; }
        const latest = rows.at(-1);
        const latestDate = latest.date;
        const latestClose = latest.c;
        const snap = inv.snapshots?.[key];
        const snapDate = snap?.date ?? '01/01';
        const [sm, sd] = snapDate.split('/');
        const snapFullDate = `${yyyy}-${sm.padStart(2,'0')}-${sd.padStart(2,'0')}`;
        if (latestDate <= snapFullDate) { console.log('최신'); continue; }

        const prev1d  = rows.at(-2)?.c;
        const prev1w  = baseClose(rows, ago7Str);
        const prevMtd = baseClose(rows, new Date(new Date(mtdBase) - 86400000).toISOString().slice(0,10));
        const prev3m  = baseClose(rows, ago90Str);
        const prevYtd = baseClose(rows, new Date(new Date(ytdBase) - 86400000).toISOString().slice(0,10));

        function fmt(base) {
          if (base == null) return 'N/A';
          if (isAbs) {
            const d = round4(latestClose - base);
            return (d >= 0 ? `+${d.toFixed(2)}` : `−${Math.abs(d).toFixed(2)}`) + 'pt';
          }
          const pct = round4((latestClose / base - 1) * 100);
          return (pct >= 0 ? `+${pct.toFixed(2)}` : `−${Math.abs(pct).toFixed(2)}`) + '%';
        }

        const mmdd = latestDate.slice(5).replace('-', '/').replace(/^0/, '');
        if (!inv.snapshots) inv.snapshots = {};
        inv.snapshots[key] = {
          ...snap,
          date: mmdd,
          val: round4(latestClose),
          move: [fmt(prev1d), fmt(prev1w), fmt(prevMtd), fmt(prev3m), fmt(prevYtd)],
          source: `Yahoo Finance · ${latestDate}`,
        };
        console.log(`갱신 (${latestDate}, ${round4(latestClose)})`);
        changed++;
      } catch (e) { console.log(`✗ ${e.message}`); }
      await sleep(500);
    }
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

  const altFile = path.join(DATA, 'chart-alternatives.json');
  const alt = JSON.parse(fs.readFileSync(altFile, 'utf8'));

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
  let altChanged = 0;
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
          return [mmdd, parseFloat(r.DATA_VALUE), new Date(`${y}-${m}-${d}`), `${y}-${m}-${d}`];
        })
        .filter(([,,d]) => d > lastDate);

      if (newEntries.length) {
        newEntries.forEach(([mmdd, val]) => histRows.push([mmdd, val]));
        if (histRows.length > 60) item[6] = histRows.slice(-60);
        console.log(`  ${label}: +${newEntries.length}행 (최신: ${newEntries.at(-1)[0]})`);
        changed++;

        // chart-alternatives.json 함께 갱신
        const altItem = alt[label];
        if (altItem?.data) {
          const altLastDate = altItem.data.at(-1)?.[0] ?? '2000-01-01';
          const newAltRows = newEntries
            .map(([, val, , isoDate]) => [isoDate, val])
            .filter(([isoDate]) => isoDate > altLastDate);
          if (newAltRows.length) {
            newAltRows.forEach(r => altItem.data.push(r));
            console.log(`    chart-alt ${label}: +${newAltRows.length}행`);
            altChanged++;
          }
        }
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
  if (!isDry && altChanged > 0) {
    fs.writeFileSync(altFile, JSON.stringify(alt));
    console.log(`chart-alternatives.json kr 금리 저장 (${altChanged}개 갱신)`);
  }
  return changed + altChanged;
}

// --- terminal-market.js 하드코딩 데이터 업데이트 ---
async function updateTerminalData() {
  const tmFile = path.join(ROOT, 'terminal-market.js');
  if (!fs.existsSync(tmFile)) return 0;
  let src = fs.readFileSync(tmFile, 'utf8');

  const mmdd = ts => {
    const d = new Date(ts * 1000);
    return `${String(d.getMonth()+1).padStart(2,'0')}/${String(d.getDate()).padStart(2,'0')}`;
  };

  console.log('\n[4] terminal-market.js 하드코딩 데이터');

  let changed = 0;

  // 1. 국채 금리 y 배열: IRX(2년대용), TNX(10년), TYX(30년)
  const rateSyms = ['^IRX', '^TNX', '^TYX'];
  const rateRows = new Map();
  for (const sym of rateSyms) {
    try {
      const rows = await fetchYahoo(sym, '15d');
      rateRows.set(sym, rows);
    } catch(e) { rateRows.set(sym, []); }
    await sleep(300);
  }
  const irx = rateRows.get('^IRX'), tnx = rateRows.get('^TNX'), tyx = rateRows.get('^TYX');
  if (irx.length && tnx.length && tyx.length) {
    // 공통 날짜만
    const dates = tnx.map(r => r.date).filter(d => irx.find(r=>r.date===d) && tyx.find(r=>r.date===d));
    const last6 = dates.slice(-6);
    if (last6.length >= 2) {
      const rows = last6.map(d => {
        const i = irx.find(r=>r.date===d), t = tnx.find(r=>r.date===d), ty = tyx.find(r=>r.date===d);
        const label = d.slice(5).replace('-','/').replace(/^0/,'');
        return `["${label}",${round4(i.c)},${round4(t.c)},${round4(ty.c)}]`;
      });
      src = src.replace(/const y=\[[\s\S]*?\];(\s*y\.shift\(\);)/, `const y=[${rows.join(',')}];$1`);
      console.log(`  국채(2y/10y/30y): 최신 ${last6.at(-1)}`);
      changed++;
    }
  }

  // 2. 환율 fx 배열: KRW=X, JPY=X, EURUSD=X
  const fxSyms = ['KRW=X', 'JPY=X', 'EURUSD=X'];
  const fxRows = new Map();
  for (const sym of fxSyms) {
    try { fxRows.set(sym, await fetchYahoo(sym, '15d')); } catch(e) { fxRows.set(sym, []); }
    await sleep(300);
  }
  const krw = fxRows.get('KRW=X'), jpy = fxRows.get('JPY=X'), eur = fxRows.get('EURUSD=X');
  if (krw.length && jpy.length && eur.length) {
    const dates = krw.map(r=>r.date).filter(d => jpy.find(r=>r.date===d) && eur.find(r=>r.date===d));
    const last5 = dates.slice(-5);
    if (last5.length >= 2) {
      const rows = last5.map(d => {
        const k = krw.find(r=>r.date===d), j = jpy.find(r=>r.date===d), e = eur.find(r=>r.date===d);
        return `[${round4(k.c)},${round4(j.c)},${round4(e.c)}]`;
      });
      src = src.replace(/const fx=\[[\s\S]*?\];/, `const fx=[${rows.join(',')}];`);
      console.log(`  환율(KRW/JPY/EUR): 최신 ${last5.at(-1)}`);
      changed++;
    }
  }

  // 3. 주식 trends series: KS11(코스피), KQ11(코스닥), DJI, GSPC, IXIC
  const stockTargets = [
    { key: 'kospi',  sym: '^KS11',  label: '코스피',   unit: '',  caption: '국내 정규장 종가' },
    { key: 'kosdaq', sym: '^KQ11',  label: '코스닥',   unit: '',  caption: '국내 정규장 종가' },
    { key: 'dji',    sym: '^DJI',   label: '다우존스', unit: '',  caption: '미국 정규장 종가' },
    { key: 'spx',    sym: '^GSPC',  label: 'S&P 500',  unit: '',  caption: '미국 정규장 종가' },
    { key: 'ixic',   sym: '^IXIC',  label: '나스닥 종합', unit: '', caption: '미국 정규장 종가' },
  ];
  for (const { key, sym, label, unit, caption } of stockTargets) {
    try {
      const rows = await fetchYahoo(sym, '15d');
      if (rows.length < 2) { console.log(`  ${key}: 데이터 부족`); continue; }
      const last10 = rows.slice(-10);
      const latestDate = last10.at(-1).date;
      const prevClose = last10.at(-2).c, latestClose = last10.at(-1).c;
      const change = (latestClose/prevClose-1)*100;
      const mmddSeries = last10.map(r => {
        const md = r.date.slice(5).replace('-','/').replace(/^0/,'');
        return `["${md}",${round4(r.c)}]`;
      }).join(',');
      // trends의 해당 key series 교체
      src = src.replace(
        new RegExp(`(${key}:\\{group:"[^"]+",label:"[^"]+",unit:"[^"]*",series:\\[)[\\s\\S]*?(\\],caption:)`),
        `$1${mmddSeries}$2`
      );
      // values의 해당 key 교체
      const valFmt = latestClose >= 1000 ? round4(latestClose).toLocaleString('en-US', {minimumFractionDigits:2,maximumFractionDigits:2}) : round4(latestClose).toFixed(2);
      const chgStr = change >= 0 ? `+${round4(change).toFixed(2)}%` : `−${Math.abs(round4(change)).toFixed(2)}%`;
      const mo = latestDate.slice(5,7), dy = latestDate.slice(8,10);
      const dateStr = `${parseInt(mo)}.${parseInt(dy)}`;
      src = src.replace(
        new RegExp(`${key}:index\\([^)]+\\)`),
        `${key}:index(${round4(latestClose)},${round4(latestClose-prevClose)},"${key==='kospi'||key==='kosdaq'?'kr':'stocks'}","${dateStr}")`
      );
      // heroBasis 날짜 교체
      const isoDate = latestDate;
      const hh = key==='kospi'||key==='kosdaq' ? 'T15:30:00+09:00' : 'T16:00:00-05:00';
      const basisLabel = key==='kospi'||key==='kosdaq'
        ? `${mo}/${dy} 15:30 한국`
        : `${mo}/${dy} 16:00 미 동부`;
      src = src.replace(
        new RegExp(`"${key}":\\["[^"]*","[^"]*"\\]`),
        `"${key}":["${isoDate}${hh}","${basisLabel}"]`
      );
      console.log(`  ${key}: 최신 ${latestDate} (${round4(latestClose)})`);
      changed++;
    } catch(e) { console.log(`  ${key}: ✗ ${e.message}`); }
    await sleep(400);
  }

  // 4. 환율 카드 trends series, values, heroBasis 업데이트
  const fxCardTargets = [
    { key: 'usdkrw', sym: 'KRW=X',  nSeries: 10, srcKey: 'fxkr', unit: '원',  decimals: 2, commas: true,  hh: 'T15:30:00+09:00', basisLabel: (mo,dy) => `${mo}/${dy} 15:30 한국` },
    { key: 'usdjpy', sym: 'JPY=X',   nSeries: 5,  srcKey: 'fed',  unit: '엔',  decimals: 2, commas: false, hh: 'T12:00:00-05:00', basisLabel: (mo,dy) => `${mo}/${dy} 12:00 미 동부` },
  ];
  for (const { key, sym, nSeries, srcKey, unit, decimals, commas, hh, basisLabel } of fxCardTargets) {
    const rows = fxRows.get(sym) ?? [];
    if (rows.length < 2) { console.log(`  ${key}: 데이터 부족`); continue; }
    const last = rows.slice(-nSeries);
    const latestRow = last.at(-1), prevRow = last.at(-2);
    const latestClose = latestRow.c, prevClose = prevRow.c;
    const latestDate = latestRow.date;
    const mo = latestDate.slice(5,7), dy = latestDate.slice(8,10);
    const dateStr = `${parseInt(mo)}.${parseInt(dy)}`;

    // trends.series 교체
    const mmddSeries = last.map(r => {
      const md = r.date.slice(5).replace('-','/').replace(/^0/,'');
      return `["${md}",${round4(r.c)}]`;
    }).join(',');
    src = src.replace(
      new RegExp(`(${key}:\\{group:"[^"]+",label:"[^"]+",unit:"[^"]*",series:\\[)[\\s\\S]*?(\\],caption:)`),
      `$1${mmddSeries}$2`
    );

    // values.{key}:day(...) 교체
    const change = round4(latestClose - prevClose);
    const changeStr = change >= 0 ? `+${change.toFixed(decimals)}${unit}` : `−${Math.abs(change).toFixed(decimals)}${unit}`;
    const valStr = commas
      ? latestClose.toLocaleString('en-US', {minimumFractionDigits:decimals, maximumFractionDigits:decimals}) + unit
      : latestClose.toFixed(decimals) + unit;
    src = src.replace(
      new RegExp(`${key}:day\\("[^"]*","[^"]*","[^"]*","[^"]*"\\)`),
      `${key}:day("${dateStr}","${srcKey}","${valStr}","${changeStr}")`
    );

    // heroBasis 교체
    src = src.replace(
      new RegExp(`"${key}":\\["[^"]*","[^"]*"\\]`),
      `"${key}":["${latestDate}${hh}","${basisLabel(mo, dy)}"]`
    );

    console.log(`  ${key}: 최신 ${latestDate} (${round4(latestClose)})`);
    changed++;
  }

  if (!isDry && changed > 0) {
    fs.writeFileSync(tmFile, src);
    console.log(`terminal-market.js 저장 (${changed}개 갱신)`);
  }
  return changed > 0 ? 1 : 0;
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
    { key: 'kospi',  sym: '^KS11' },
    { key: 'kosdaq', sym: '^KQ11' },
    { key: 'dji',    sym: '^DJI' },
    { key: 'spx',    sym: '^GSPC' },
    { key: 'ixic',   sym: '^IXIC' },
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

// --- econ-history.json 금리 데이터 갱신 (오버레이 차트용) ---
async function updateEconHistory() {
  const econFile = path.join(DATA, 'econ-history.json');
  const econ = JSON.parse(fs.readFileSync(econFile, 'utf8'));
  let changed = 0;
  console.log('\n[4b] econ-history 금리 데이터');

  async function fetchFredCsv(seriesId) {
    const url = `https://fred.stlouisfed.org/graph/fredgraph.csv?id=${seriesId}`;
    const text = await fetch(url, { headers: HEADERS }).then(r => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.text();
    });
    return text.trim().split('\n').slice(1)
      .map(line => { const [d, v] = line.split(','); return { date: d.trim(), v: parseFloat(v) }; })
      .filter(r => !isNaN(r.v));
  }

  const fredCache = new Map();
  const seriesList = [
    { key: 'us2y',    series: 'DGS2' },
    { key: 'us10y',   series: 'DGS10' },
    { key: 'us30y',   series: 'DGS30' },
    { key: 'uscurve', series: 'T10Y2Y' },
  ];

  for (const { key, series } of seriesList) {
    const item = econ[key];
    if (!item?.data) { console.log(`  ${key}: 항목 없음`); continue; }
    const lastDate = item.data.at(-1)?.[0] ?? '2000-01-01';
    process.stdout.write(`  ${key.padEnd(12)} ... `);
    try {
      if (!fredCache.has(series)) {
        fredCache.set(series, await fetchFredCsv(series));
        await sleep(500);
      }
      const rows = fredCache.get(series);
      const newRows = rows.filter(r => r.date > lastDate);
      if (!newRows.length) { console.log('최신'); continue; }
      newRows.forEach(r => item.data.push([r.date, r.v]));
      console.log(`+${newRows.length}행 (최신: ${newRows.at(-1).date})`);
      changed++;
    } catch (e) { console.log(`✗ ${e.message}`); }
  }

  // us_10_30 = DGS30 - DGS10 계산
  {
    const item = econ['us_10_30'];
    if (item?.data && fredCache.has('DGS10') && fredCache.has('DGS30')) {
      const lastDate = item.data.at(-1)?.[0] ?? '2000-01-01';
      const dgs10Map = new Map(fredCache.get('DGS10').map(r => [r.date, r.v]));
      const newRows = fredCache.get('DGS30')
        .filter(r => r.date > lastDate && dgs10Map.has(r.date))
        .map(r => [r.date, round4(r.v - dgs10Map.get(r.date))]);
      if (newRows.length) {
        newRows.forEach(r => item.data.push(r));
        process.stdout.write('  us_10_30     ... ');
        console.log(`+${newRows.length}행 (최신: ${newRows.at(-1)[0]})`);
        changed++;
      }
    }
  }

  if (!isDry && changed > 0) {
    fs.writeFileSync(econFile, JSON.stringify(econ));
    console.log(`econ-history.json 저장 (${changed}개 갱신)`);
  }
  return changed;
}

// --- fundamentals 자동 갱신 (경제지표 상시판) ---
async function updateFundamentals() {
  const invFile = path.join(DATA, 'morning-inventory.json');
  const inv = JSON.parse(fs.readFileSync(invFile, 'utf8'));
  if (!inv.fundamentals) return 0;
  let changed = 0;
  console.log('\n[2b] 경제지표 상시판 (fundamentals)');

  async function fetchFredCsv(seriesId) {
    const url = `https://fred.stlouisfed.org/graph/fredgraph.csv?id=${seriesId}`;
    const text = await fetch(url, { headers: HEADERS }).then(r => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.text();
    });
    return text.trim().split('\n').slice(1)
      .map(line => { const [d, v] = line.split(','); return { date: d.trim(), v: parseFloat(v) }; })
      .filter(r => !isNaN(r.v));
  }

  const monthsKr = ['1월','2월','3월','4월','5월','6월','7월','8월','9월','10월','11월','12월'];

  const defs = [
    { id: 'cpiy',         seriesId: 'CPIAUCSL',              type: 'yoy' },
    { id: 'corecpiy',     seriesId: 'CPILFESL',              type: 'yoy' },
    { id: 'corepce',      seriesId: 'PCEPILFE',              type: 'yoy' },
    { id: 'nfp',          seriesId: 'PAYEMS',                type: 'nfp' },
    { id: 'unemp',        seriesId: 'UNRATE',                type: 'unemp' },
    { id: 'claims',       seriesId: 'ICSA',                  type: 'claims' },
    { id: 'trimmed_pce',  seriesId: 'PCETRIM12M159SFRBDAL', type: 'trimmed' },
    { id: 'fed_reserves', seriesId: 'WRBWFRBL',              type: 'fed_b' },
    { id: 'fed_assets',   seriesId: 'WALCL',                 type: 'fed_m' },
  ];

  for (const def of defs) {
    process.stdout.write(`  ${def.id.padEnd(14)} ... `);
    try {
      const rows = await fetchFredCsv(def.seriesId);
      if (!rows.length) { console.log('데이터 없음'); continue; }
      await sleep(500);

      const latest = rows.at(-1);
      const latestDate = latest.date;
      const latestVal = latest.v;

      const item = inv.fundamentals?.find(r => r[0] === def.id);
      if (!item) { console.log('항목 없음'); continue; }
      const currentPeriod = item[4];

      if (def.type === 'yoy') {
        const d = new Date(latestDate + 'T00:00:00Z');
        const targetYear = d.getUTCFullYear() - 1;
        const targetMon = d.getUTCMonth();
        // 같은 달 → 다음 달 → 이전 달 순으로 찾기 (FRED 임시 공백 대응)
        let prevYrRow = null;
        for (const delta of [0, 1, -1]) {
          const mon = targetMon + delta;
          if (mon < 0 || mon > 11) continue;
          prevYrRow = rows.find(r => {
            const rd = new Date(r.date + 'T00:00:00Z');
            return rd.getUTCFullYear() === targetYear && rd.getUTCMonth() === mon;
          });
          if (prevYrRow) break;
        }
        if (!prevYrRow) { console.log('전년 데이터 없음'); continue; }
        const pct = round4((latestVal / prevYrRow.v - 1) * 100);
        const yr = d.getUTCFullYear();
        const mon = monthsKr[d.getUTCMonth()];
        const periodStr = `${yr}년 ${mon} · 전년 대비`;
        if (currentPeriod === periodStr) { console.log('최신'); continue; }
        const xs = [], ys = [];
        for (let i = 2; i >= 0; i--) {
          const pd = new Date(d); pd.setUTCMonth(pd.getUTCMonth() - i);
          const pStr = pd.toISOString().slice(0, 7);
          const pRow = rows.filter(r => r.date.startsWith(pStr)).at(-1);
          let pyRow = null;
          for (const delta of [0, 1, -1]) {
            const mon = pd.getUTCMonth() + delta;
            if (mon < 0 || mon > 11) continue;
            pyRow = rows.find(r => {
              const rd = new Date(r.date + 'T00:00:00Z');
              return rd.getUTCFullYear() === pd.getUTCFullYear()-1 && rd.getUTCMonth() === mon;
            });
            if (pyRow) break;
          }
          if (pRow && pyRow) {
            xs.push(monthsKr[pd.getUTCMonth()]);
            ys.push(round4((pRow.v / pyRow.v - 1) * 100));
          }
        }
        item[3] = pct.toFixed(1) + '%';
        item[4] = periodStr;
        item[5] = xs; item[6] = ys;
        console.log(`갱신 → ${item[3]} (${periodStr})`);
        changed++;

      } else if (def.type === 'nfp') {
        const prev = rows.at(-2);
        if (!prev) { console.log('이전 데이터 없음'); continue; }
        const diff = Math.round(latestVal - prev.v); // 천 명
        const d = new Date(latestDate + 'T00:00:00Z');
        const periodStr = `${d.getUTCFullYear()}년 ${monthsKr[d.getUTCMonth()]} · 전월 대비`;
        if (currentPeriod === periodStr) { console.log('최신'); continue; }
        item[3] = (diff >= 0 ? '+' : '−') + (Math.abs(diff) / 10).toFixed(1) + '만 명';
        item[4] = periodStr;
        console.log(`갱신 → ${item[3]}`);
        changed++;

      } else if (def.type === 'unemp') {
        const d = new Date(latestDate + 'T00:00:00Z');
        const periodStr = `${d.getUTCFullYear()}년 ${monthsKr[d.getUTCMonth()]} · 계절조정`;
        if (currentPeriod === periodStr) { console.log('최신'); continue; }
        item[3] = latestVal.toFixed(1) + '%';
        item[4] = periodStr;
        console.log(`갱신 → ${item[3]}`);
        changed++;

      } else if (def.type === 'claims') {
        const d = new Date(latestDate + 'T00:00:00Z');
        const periodStr = `${d.getUTCMonth() + 1}.${String(d.getUTCDate()).padStart(2,'0')} 종료 주 · 계절조정`;
        if (currentPeriod === periodStr) { console.log('최신'); continue; }
        item[3] = (latestVal / 10000).toFixed(1) + '만 건';
        item[4] = periodStr;
        console.log(`갱신 → ${item[3]} (${periodStr})`);
        changed++;

      } else if (def.type === 'trimmed') {
        const periodStr = `${latestDate} · 12개월 상승률`;
        if (currentPeriod === periodStr) { console.log('최신'); continue; }
        item[3] = latestVal.toFixed(1) + '%';
        item[4] = periodStr;
        console.log(`갱신 → ${item[3]}`);
        changed++;

      } else if (def.type === 'fed_b') {
        // Billions USD → 조 달러 (1조 = 1000 Billion)
        const tri = round4(latestVal / 1000);
        const periodStr = `${latestDate} · 수요일 잔액`;
        if (currentPeriod === periodStr) { console.log('최신'); continue; }
        item[3] = tri + '조 달러';
        item[4] = periodStr;
        console.log(`갱신 → ${item[3]}`);
        changed++;

      } else if (def.type === 'fed_m') {
        // Millions USD → 조 달러 (1조 = 1,000,000 Million)
        const tri = round4(latestVal / 1000000);
        const periodStr = `${latestDate} · 수요일 잔액`;
        if (currentPeriod === periodStr) { console.log('최신'); continue; }
        item[3] = tri + '조 달러';
        item[4] = periodStr;
        console.log(`갱신 → ${item[3]}`);
        changed++;
      }

    } catch (e) { console.log(`✗ ${e.message}`); }
  }

  if (!isDry && changed > 0) {
    fs.writeFileSync(invFile, JSON.stringify(inv));
    console.log(`  fundamentals 저장 (${changed}개 갱신)`);
  }
  return changed;
}

// --- market-flow.json 업데이트 (시장 흐름 이어보기) ---
async function updateMarketFlow() {
  const flowFile = path.join(DATA, 'market-flow.json');
  const flow = JSON.parse(fs.readFileSync(flowFile, 'utf8'));
  let changed = 0;
  console.log('\n[5] 시장 흐름 이어보기 (market-flow)');

  // VIX (market-flow.json + vix-history.json 각각 별도 체크)
  {
    const item = flow.vix;
    const lastDate = item?.at(-1)?.[0] ?? '2000-01-01';
    process.stdout.write('  vix              ... ');
    try {
      const rows = await fetchYahoo('^VIX', '15d');
      // market-flow.json 업데이트
      const newRows = rows.filter(r => r.date > lastDate);
      if (newRows.length) {
        newRows.forEach(r => item.push([r.date, round4(r.c)]));
        if (item.length > 60) flow.vix = item.slice(-60);
        console.log(`+${newRows.length}행 (최신: ${newRows.at(-1).date})`);
        changed++;
      } else { console.log('최신'); }
      // vix-history.json 별도 체크 (lastDate와 무관하게 항상)
      const vixFile = path.join(DATA, 'vix-history.json');
      if (fs.existsSync(vixFile)) {
        const vh = JSON.parse(fs.readFileSync(vixFile, 'utf8'));
        const vhLast = vh.data?.at(-1)?.[0] ?? '2000-01-01';
        const vhNew = rows.filter(r => r.date > vhLast);
        if (vhNew.length) {
          vhNew.forEach(r => vh.data.push([r.date, round4(r.c)]));
          if (!isDry) fs.writeFileSync(vixFile, JSON.stringify(vh));
          console.log(`    vix-history: +${vhNew.length}행 (최신: ${vhNew.at(-1).date})`);
          if (!newRows.length) changed++;
        }
      }
    } catch (e) { console.log(`✗ ${e.message}`); }
    await sleep(400);
  }

  // RSP/SPY 시장 내부 흐름
  {
    const item = flow.breadth;
    const lastDate = item?.at(-1)?.[0] ?? '2000-01-01';
    process.stdout.write('  breadth(RSP/SPY)  ... ');
    try {
      const [rsp, spy] = await Promise.all([fetchYahoo('RSP', '15d'), fetchYahoo('SPY', '15d')]);
      const rspMap = new Map(rsp.map(r => [r.date, r.c]));
      const newRows = spy.filter(r => r.date > lastDate && rspMap.has(r.date));
      if (newRows.length) {
        newRows.forEach(r => item.push([r.date, round4(rspMap.get(r.date) / r.c)]));
        if (item.length > 60) flow.breadth = item.slice(-60);
        console.log(`+${newRows.length}행 (최신: ${newRows.at(-1).date})`);
        changed++;
      } else { console.log('최신'); }
    } catch (e) { console.log(`✗ ${e.message}`); }
    await sleep(600);
  }

  // 10년 금리 구성별 (명목/실질/BEI)
  {
    const item = flow.rates;
    const lastDate = item?.at(-1)?.[0] ?? '2000-01-01';
    process.stdout.write('  rates(명목/실질/BEI) ... ');
    try {
      const nomRows = await fetchYahoo('^TNX', '15d');
      await sleep(400);
      const csvText = await fetch('https://fred.stlouisfed.org/graph/fredgraph.csv?id=DFII10', { headers: HEADERS }).then(r => r.text());
      const realMap = new Map(
        csvText.trim().split('\n').slice(1).filter(Boolean)
          .map(line => { const [d, v] = line.split(','); return [d.trim(), parseFloat(v)]; })
          .filter(([, v]) => !isNaN(v))
      );
      const newRows = nomRows.filter(r => r.date > lastDate && realMap.has(r.date));
      if (newRows.length) {
        newRows.forEach(r => {
          const nom = round4(r.c), real = round4(realMap.get(r.date));
          item.push([r.date, nom, real, round4(nom - real)]);
        });
        if (item.length > 60) flow.rates = item.slice(-60);
        console.log(`+${newRows.length}행 (최신: ${newRows.at(-1).date})`);
        changed++;
      } else { console.log('최신'); }
    } catch (e) { console.log(`✗ ${e.message}`); }
    await sleep(400);
  }

// 신용스프레드 (ICE BofA IG OAS, FRED BAMLC0A0CM — 월별)
  {
    const item = flow.credit;
    const lastDate = item?.at(-1)?.[0] ?? '2000-01-01';
    process.stdout.write('  credit(신용스프레드) ... ');
    try {
      const csvText = await fetch('https://fred.stlouisfed.org/graph/fredgraph.csv?id=BAMLC0A0CM', { headers: HEADERS }).then(r => r.text());
      const newRows = csvText.trim().split('\n').slice(1).filter(Boolean)
        .map(line => { const [d, v] = line.split(','); return [d.trim(), parseFloat(v)]; })
        .filter(([d, v]) => !isNaN(v) && d > lastDate);
      if (newRows.length) {
        newRows.forEach(([d, v]) => item.push([d, v]));
        if (item.length > 36) flow.credit = item.slice(-36);
        console.log(`+${newRows.length}행 (최신: ${newRows.at(-1)[0]})`);
        changed++;
      } else { console.log('최신'); }
    } catch (e) { console.log(`✗ ${e.message}`); }
    await sleep(400);
  }

  // CNN Fear & Greed
  {
    const item = flow.fear;
    const lastDate = item?.at(-1)?.[0] ?? '2000-01-01';
    process.stdout.write('  fear(공포탐욕)    ... ');
    try {
      const url = `https://production.dataviz.cnn.io/index/fearandgreed/graphdata/${lastDate}`;
      const res = await fetch(url, {
        headers: { ...HEADERS, 'Referer': 'https://edition.cnn.com/markets/fear-and-greed' },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      const raw = json.fear_and_greed_historical?.data ?? [];
      // 타임스탬프(ms) → 날짜 변환, 같은 날 마지막 값 사용
      const dayMap = new Map();
      for (const { x, y } of raw) {
        const d = new Date(x).toISOString().slice(0, 10);
        dayMap.set(d, Math.round(y));
      }
      const newRows = [...dayMap.entries()]
        .filter(([d]) => d > lastDate)
        .sort(([a], [b]) => a.localeCompare(b));
      if (newRows.length) {
        newRows.forEach(([d, v]) => item.push([d, v]));
        if (item.length > 60) flow.fear = item.slice(-60);
        console.log(`+${newRows.length}행 (최신: ${newRows.at(-1)[0]})`);
        changed++;
      } else { console.log('최신'); }
    } catch (e) { console.log(`✗ ${e.message}`); }
    await sleep(400);
  }

  if (!isDry && changed > 0) {
    fs.writeFileSync(flowFile, JSON.stringify(flow));
    console.log(`market-flow.json 저장 (${changed}개 갱신)`);
  }
  return changed;
}

// --- app.js 캐시버전 갱신 ---
function bumpCache(files) {
  if (isDry) return;
  const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  // JSON 캐시 버전: app.js, market-charts.js, morning-inventory.js, terminal-market.js 내 JSON fetch 경로 갱신
  for (const jsFile of ['app.js', 'market-charts.js', 'morning-inventory.js', 'terminal-market.js']) {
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
if (usOnly || doAll) totalChanged += await updateFundamentals();

if (krOnly || doAll) totalChanged += await updateKoreanRates();

if (usOnly || doAll) totalChanged += await updateChartAlternatives();
if (usOnly || doAll) totalChanged += await updateEconHistory();
if (usOnly || doAll) totalChanged += await updateTerminalData();
if (usOnly || doAll) totalChanged += await updateMarketFlow();

if (totalChanged > 0 && !isDry) {
  bumpCache(['market-ohlc.json', 'morning-inventory.json', 'chart-alternatives.json', 'market-flow.json', 'vix-history.json', 'econ-history.json']);
  console.log('\napp.js 캐시버전 갱신 완료');
}

console.log(`\n완료: 총 ${totalChanged}개 갱신`);
if (totalChanged === 0) console.log('(모두 최신 상태)');
