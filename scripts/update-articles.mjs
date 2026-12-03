#!/usr/bin/env node
/**
 * 사용법:
 *   node scripts/update-articles.mjs               # 오늘 새 글만 처리 (daily 모드)
 *   node scripts/update-articles.mjs --batch        # source-required 전체 처리
 *   node scripts/update-articles.mjs --batch --limit 10  # 10개만
 *   node scripts/update-articles.mjs --dry-run      # 실제 저장 없이 테스트
 *
 * 환경변수:
 *   NAVER_COOKIES     - Chrome에서 복사한 쿠키 문자열 (필수)
 *   ANTHROPIC_API_KEY - Claude API 키 (AI 요약 사용 시)
 *   SUMMARY_MODE      - "ai" | "extractive" (기본: ai, API 키 없으면 extractive)
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fetchChannelList, fetchArticleContent } from './naver-fetch.mjs';
import { aiSummarize, extractiveSummarize, videoSummary } from './summarize.mjs';

const __dir = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dir, '..');
const DATA_DIR = path.join(ROOT, 'data');
const ARTICLES_FILE = path.join(DATA_DIR, 'articles-13.json');

const args = process.argv.slice(2);
const isBatch = args.includes('--batch');
const isDryRun = args.includes('--dry-run');
const isForce = args.includes('--force'); // extractive도 AI로 재처리
const limitArg = args.indexOf('--limit');
const limit = limitArg >= 0 ? parseInt(args[limitArg + 1]) || 20 : (isBatch ? 999 : 5);
const useAI = (process.env.SUMMARY_MODE !== 'extractive') && !!process.env.GEMINI_API_KEY;

console.log(`모드: ${isBatch ? 'batch' : 'daily'} | 요약: ${useAI ? 'AI(Claude)' : 'extractive'} | dry-run: ${isDryRun} | limit: ${limit}`);

// --- 기존 데이터 로드 ---
let articles = JSON.parse(fs.readFileSync(ARTICLES_FILE, 'utf8'));
const byId = new Map(articles.map(a => [a.id, a]));
let updated = 0;
let added = 0;
let failed = 0;

// --- 테마/종목 분류 (append-naver-catalog.cjs 로직 재사용) ---
const themes = [
  ['AI·반도체', /\bAI\b|인공지능|반도체|GPU|HBM|메모리|엔비디아|젠슨|칩|TPU|앤트로픽|OpenAI|아스트라|데이터센터|블랙웰|추론|AI\s*팩토리/i],
  ['전력·인프라', /전력|전기|데이터\s*센터|그리드|인프라|원전|발전소|에너지|가스터빈|ESS|냉각|온사이트/i],
  ['금리·매크로', /금리|\bFOMC\b|\bCPI\b|\bPCE\b|연준|Fed|파월|인플레이션|물가|고용|환율|유가|국채|달러|코스피|코스닥|나스닥|증안펀드|CDS|유동성|금값|금 가격|채권|경기|매크로/i],
  ['로봇·자동화', /로봇|자동화|피지컬\s*AI|휴머노이드|자율주행|로보택시/i],
  ['조선·방산', /조선|방산|한화오션|현대중공업|함정|잠수함/],
  ['가상자산', /비트코인|가상자산|암호화폐|이더리움|스테이블코인|코인베이스|크립토/i],
  ['중국·신흥국', /중국|화웨이|알리바바|텐센트|홍콩|신흥국|인도 증시|위안화|미중|미·중/i],
  ['투자전략', /투자전략|투자 전략|포트폴리오|리밸런싱|투자비중|비중 조절|투자법|Follow.Through Day|팔로우스루|분산투자|밸류에이션/i],
  ['자동차·배터리', /테슬라|현대차|자동차|전기차|이차전지|2차전지|배터리|로보택시|자율주행/],
  ['바이오·헬스케어', /바이오|헬스케어|제약|알테오젠|신약|임상|비만약/],
  ['소프트웨어·보안', /소프트웨어|보안|양자내성암호|사이버|클라우드|SaaS|팔란티어|서비스나우|에이전트|앱스토어/i],
];

function classifyThemes(title) {
  const ts = themes.filter(([, re]) => re.test(title)).map(([n]) => n);
  return ts.length ? ts : ['기타'];
}

function classifyKind(title, category) {
  if (category) return category;
  if (/^\[주말/.test(title)) return '주말효 (주간브리핑)';
  if (/^\[모닝효|모닝효\]/.test(title)) return '모닝효 (아침시황)';
  if (/^\[(?:이벤트공지|공지)/.test(title)) return '공지';
  if (/^\[나잇효|나잇효\]/.test(title)) return '나잇효 (저녁시황)';
  return '기타';
}

// --- 쿠키 유효성 검증 ---
async function validateCookies() {
  const testArticle = articles.find(a => a.summaryMethod !== 'source-required');
  if (!testArticle) return true;
  try {
    const result = await fetchArticleContent(testArticle.id);
    if (result.bodyStatus === '로그인 필요') {
      console.log('⚠ 쿠키 갱신 필요 — 로그인 세션 만료');
      return false;
    }
    return true;
  } catch {
    return true; // 네트워크 오류는 쿠키 문제와 구분
  }
}

// --- 새 글 추가 (daily 모드) ---
async function checkNewArticles() {
  console.log('\n[1] 네이버 채널에서 최신 글 목록 확인...');
  let list;
  try {
    list = await fetchChannelList(20);
  } catch (e) {
    console.error('채널 목록 조회 실패:', e.message);
    return;
  }

  for (const item of list) {
    const id = item.contentId ?? item.id;
    if (!id || byId.has(id)) continue;

    const shownDate = item.publishDatetime ?? item.publishedAt ?? item.createDatetime ?? '';
    const dateStr = shownDate ? shownDate.slice(0, 10) : new Date().toISOString().slice(0, 10);
    const title = item.title ?? '';
    const kind = classifyKind(title, item.categoryName ?? item.category);
    const authors = item.authorName ?? '이효석아카데미';

    const newArticle = {
      id,
      title,
      date: dateStr,
      publishedAt: (d => {
        const m = d && d.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/);
        if (!m) return dateStr;
        return m[4] ? `${m[1]}.${m[2]}.${m[3]}. ${m[4]}:${m[5]}` : dateStr;
      })(shownDate),
      kind,
      authors,
      url: `https://contents.premium.naver.com/hsacademy/hsacademy1/contents/${id}`,
      themes: classifyThemes(title),
      stocks: [],
      keywords: [],
      summary: '제목과 분류로 찾을 수 있습니다. 본문은 네이버에서 구독 권한에 따라 열립니다.',
      keyPoints: [],
      summaryMethod: 'source-required',
    };

    articles.unshift(newArticle);
    byId.set(id, newArticle);
    added++;
    console.log(`  + 새 글 추가: ${dateStr} ${kind} "${title.slice(0, 40)}"`);
  }
}

// --- 요약 채우기 ---
async function fillSummaries() {
  const targets = isForce
    ? articles.filter(a =>
        a.summaryMethod === 'source-required' ||
        a.summaryMethod === 'extractive' ||
        (a.summaryMethod === 'public-summary' && /^(모닝효|나잇효)/.test(a.kind) && !a.morningBrief)
      )
    : articles.filter(a => a.summaryMethod === 'source-required');
  const label = isForce ? 'source-required + extractive + morningBrief 미생성' : 'source-required';
  console.log(`\n[2] ${label} 글: ${targets.length}개 | 이번 실행: 최대 ${limit}개`);

  const batch = targets.slice(0, limit);

  for (const article of batch) {
    process.stdout.write(`  [${article.date}] ${article.title.slice(0, 50)}... `);

    try {
      const fetched = await fetchArticleContent(article.id);

      if (fetched.bodyStatus === '로그인 필요') {
        console.log('⚠ 로그인 세션 만료 — 쿠키 갱신 필요');
        failed++;
        break; // 로그인 문제면 더 진행해도 소용없음
      }

      // isVideo여도 본문 텍스트가 충분하면 요약 (모닝효/나잇효는 영상+텍스트 혼합)
      if (!fetched.bodyText || fetched.bodyText.length < 100) {
        const result = videoSummary();
        Object.assign(article, result);
        console.log('본문 없음/짧음 → source-required 유지');
        continue;
      }

      let result;
      if (useAI) {
        try {
          result = await aiSummarize(article.title, fetched.bodyText, article.kind);
        } catch (aiErr) {
          console.log(`\n  ⚠ AI 실패(${aiErr.message.slice(0,60)}) → extractive 전환`);
          result = extractiveSummarize(article.title, fetched.bodyText, article.stocks, article.keywords);
          if (!result) result = videoSummary();
        }
      } else {
        result = extractiveSummarize(article.title, fetched.bodyText, article.stocks, article.keywords);
        if (!result) result = videoSummary();
      }

      Object.assign(article, result);
      updated++;
      console.log(`✓ (${result.summaryMethod})`);

      // API 과부하 방지: 요청 간 0.5초 대기
      await new Promise(r => setTimeout(r, 500));

    } catch (e) {
      console.log(`✗ ${e.message}`);
      failed++;
    }
  }
}

// --- 저장 및 app.js 캐시버전 갱신 ---
function saveAndBump() {
  if (isDryRun) {
    console.log('\n[dry-run] 저장 건너뜀');
    return;
  }

  // articles-13.json 저장 (날짜 역순 정렬 유지)
  articles.sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  fs.writeFileSync(ARTICLES_FILE, JSON.stringify(articles));
  console.log(`\n저장 완료: ${ARTICLES_FILE}`);

  // app.js의 캐시버전 문자열 갱신
  const appFile = path.join(ROOT, 'app.js');
  const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const appSrc = fs.readFileSync(appFile, 'utf8');
  const newSrc = appSrc.replace(
    /('data\/articles-13\.json\?v=)\d{8}([a-z]*)'/,
    (_, prefix, suffix) => `${prefix}${today}${suffix || 'a'}'`
  );
  if (newSrc !== appSrc) {
    fs.writeFileSync(appFile, newSrc);
    console.log('app.js 캐시버전 갱신');
  }
}

// --- 실행 ---
if (!process.env.NAVER_COOKIES) {
  console.error('오류: NAVER_COOKIES 환경변수가 없습니다.');
  console.error('Chrome DevTools → Application → Cookies → contents.premium.naver.com 에서 복사하세요.');
  process.exit(1);
}

if (!isBatch) {
  const cookiesOk = await validateCookies();
  if (!cookiesOk) {
    console.log('\n완료: 추가=0 요약갱신=0 실패=1');
    process.exit(1);
  }
  await checkNewArticles();
}

await fillSummaries();
saveAndBump();

console.log(`\n완료: 추가=${added} 요약갱신=${updated} 실패=${failed}`);
if (failed > 0 && !isBatch) process.exit(1);
