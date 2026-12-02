#!/usr/bin/env node
// __NEXT_DATA__ 구조 파악용 디버그
const BASE = 'https://contents.premium.naver.com';
const CHANNEL = 'hsacademy/hsacademy1';
const TEST_ID = '261126081039977tl';

const headers = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Cookie': process.env.NAVER_COOKIES,
  'Accept': 'text/html',
  'Accept-Language': 'ko-KR,ko;q=0.9',
};

const pageUrl = `${BASE}/${CHANNEL}/contents/${TEST_ID}`;
console.log('URL:', pageUrl);
const res = await fetch(pageUrl, { headers });
console.log('HTTP 상태:', res.status);
const html = await res.text();

// __NEXT_DATA__ 추출
const m = html.match(/<script id="__NEXT_DATA__" type="application\/json">([^<]+)<\/script>/);
if (!m) { console.log('__NEXT_DATA__ 없음'); process.exit(1); }

const nd = JSON.parse(m[1]);
const pp = nd?.props?.pageProps ?? {};
console.log('\npageProps 키:', Object.keys(pp));

// 여러 경로 탐색
const paths = [
  'contentData', 'content', 'initialData', 'initialState',
  'contentStore', 'contentsDetail', 'contentDetail'
];
paths.forEach(k => {
  if (pp[k]) console.log(`pp.${k} 키:`, Object.keys(pp[k]).slice(0, 10));
});

// initialState 깊이 탐색
if (pp.initialState) {
  const is = pp.initialState;
  console.log('\ninitialState 키:', Object.keys(is));
  if (is.contentStore) console.log('contentStore 키:', Object.keys(is.contentStore));
}

// contentsDetail 탐색
if (pp.contentsDetail) {
  const cd = pp.contentsDetail;
  console.log('\ncontentsDetail 타입:', typeof cd);
  if (typeof cd === 'object') {
    console.log('contentsDetail 키:', Object.keys(cd).slice(0,5));
    const first = Object.values(cd)[0];
    if (first) {
      console.log('첫번째 항목 키:', Object.keys(first).slice(0,15));
      console.log('contentType:', first.contentType);
      console.log('body 길이:', String(first.body||'').length);
      if (first.contentElements) {
        console.log('contentElements 수:', first.contentElements.length);
        console.log('첫번째 element:', JSON.stringify(first.contentElements[0]).slice(0, 200));
      }
    }
  }
}
