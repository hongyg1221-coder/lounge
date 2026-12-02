#!/usr/bin/env node
// HTML 구조 파악: script 태그와 본문 div 패턴 확인
const BASE = 'https://contents.premium.naver.com';
const CHANNEL = 'hsacademy/hsacademy1';
const TEST_ID = '261126081039977tl';

const headers = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Cookie': process.env.NAVER_COOKIES,
  'Referer': `${BASE}/${CHANNEL}`,
  'Accept': 'text/html',
  'Accept-Language': 'ko-KR,ko;q=0.9',
};

const pageUrl = `${BASE}/${CHANNEL}/contents/${TEST_ID}`;
const res = await fetch(pageUrl, { headers });
console.log('HTTP 상태:', res.status);
const html = await res.text();
console.log('HTML 길이:', html.length);

// 1. 모든 script 태그 크기/타입 확인
const scriptMatches = [...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)];
console.log('\n=== script 태그 목록 ===');
scriptMatches.forEach((m, i) => {
  const attrs = m[1].trim();
  const len = m[2].length;
  if (len > 100 || attrs.includes('id=') || attrs.includes('type=')) {
    console.log(`[${i}] attrs="${attrs}" 길이=${len}자`);
    if (len > 500 && len < 50000) {
      // JSON인지 확인
      const content = m[2].trim();
      if (content.startsWith('{') || content.startsWith('window.')) {
        console.log(`  앞 150자: ${content.slice(0, 150)}`);
      }
    }
  }
});

// 2. 특정 패턴 찾기
const patterns = [
  '__INITIAL_STATE__', '__REDUX_STATE__', 'window.__',
  'initialState', 'contentElements', 'se-text', 'se-module',
  '"body":', '"paragraphs":', '"textSpans":'
];
console.log('\n=== HTML 내 패턴 검색 ===');
patterns.forEach(p => {
  const idx = html.indexOf(p);
  if (idx >= 0) {
    console.log(`"${p}" 발견 @ ${idx}: ...${html.slice(Math.max(0,idx-20), idx+80)}...`);
  } else {
    console.log(`"${p}" 없음`);
  }
});

// 3. div 클래스 패턴
const divClasses = new Set();
for (const m of html.matchAll(/class="([^"]+)"/g)) {
  m[1].split(/\s+/).forEach(c => {
    if (c.startsWith('se-') || c.startsWith('content') || c.includes('body') || c.includes('text')) {
      divClasses.add(c);
    }
  });
}
console.log('\n=== se-/content-/body-/text- 클래스 목록 ===');
console.log([...divClasses].slice(0, 30).join(', '));
