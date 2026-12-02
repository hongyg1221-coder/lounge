#!/usr/bin/env node
// API 응답 구조 파악용 디버그
const BASE = 'https://contents.premium.naver.com';
const CHANNEL = 'hsacademy/hsacademy1';
const TEST_ID = '261126081039977tl';

const headers = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Cookie': process.env.NAVER_COOKIES,
  'Referer': `${BASE}/${CHANNEL}/contents/${TEST_ID}`,
  'Accept-Language': 'ko-KR,ko;q=0.9',
};

// 1. API 엔드포인트 시도
const apiUrl = `${BASE}/api/channel/${CHANNEL}/contents/${TEST_ID}`;
console.log('=== API 테스트 ===');
console.log('URL:', apiUrl);

const apiRes = await fetch(apiUrl, { headers: { ...headers, Accept: 'application/json' } });
console.log('API HTTP 상태:', apiRes.status);

if (apiRes.ok) {
  const json = await apiRes.json();
  console.log('\n최상위 키:', Object.keys(json));

  const result = json?.result;
  if (result) {
    console.log('result 키:', Object.keys(result));
    const content = result.content ?? result.contents;
    if (content) {
      console.log('\ncontent 키:', Object.keys(content).slice(0, 20));
      console.log('contentType:', content.contentType);
      console.log('body 타입:', typeof content.body, '/ 길이:', String(content.body||'').length);

      if (content.contentElements) {
        console.log('\ncontentElements 수:', content.contentElements.length);
        content.contentElements.slice(0, 5).forEach((el, i) => {
          console.log(`  [${i}] type:${el.type} componentType:${el.componentType}`);
          if (el.type === 'TEXT' || el.componentType === 'TEXT') {
            const paras = el.content?.paragraphs ?? el.paragraphs ?? [];
            console.log(`    paragraphs 수: ${paras.length}`);
            if (paras[0]) {
              const spans = paras[0].spans ?? paras[0].textSpans ?? [];
              const text = spans.map(s => s.text ?? s.value ?? '').join('');
              console.log(`    첫 단락 텍스트 (50자): ${text.slice(0, 50)}`);
            }
          }
        });

        // TEXT 타입 element 수
        const textEls = content.contentElements.filter(el => el.type === 'TEXT' || el.componentType === 'TEXT');
        console.log(`\nTEXT 타입 element 수: ${textEls.length}`);

        // 전체 추출 테스트
        const bodyText = textEls.flatMap(el => {
          const paras = el.content?.paragraphs ?? el.paragraphs ?? [];
          return paras.map(p => {
            const spans = p.spans ?? p.textSpans ?? [];
            return spans.map(s => s.text ?? s.value ?? '').join('');
          });
        }).filter(Boolean).join('\n\n');

        console.log('\n추출된 본문 길이:', bodyText.length);
        console.log('본문 앞 300자:\n', bodyText.slice(0, 300));
      }

      if (typeof content.body === 'string' && content.body.length > 10) {
        console.log('\nbody 앞 300자:\n', content.body.slice(0, 300));
      }
    }
  }
} else {
  const errText = await apiRes.text();
  console.log('API 오류:', errText.slice(0, 200));
}
