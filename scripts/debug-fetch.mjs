#!/usr/bin/env node
// Gemini API 사용 가능 모델 목록 조회
const key = process.env.GEMINI_API_KEY;
if (!key) { console.log('GEMINI_API_KEY 없음'); process.exit(1); }

console.log('모델 목록 조회 중...');
const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${key}`);
console.log('HTTP 상태:', res.status);
const data = await res.json();

if (data.models) {
  console.log('\n사용 가능한 모델:');
  data.models
    .filter(m => m.supportedGenerationMethods?.includes('generateContent'))
    .forEach(m => console.log(' -', m.name, '|', m.displayName));
} else {
  console.log(JSON.stringify(data, null, 2));
}

// 간단한 테스트 호출
console.log('\n--- gemini-1.5-flash 테스트 ---');
const testRes = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${key}`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ contents: [{ parts: [{ text: '안녕하세요, 한 줄로 답해주세요.' }] }] })
});
console.log('1.5-flash 상태:', testRes.status);
const testData = await testRes.json();
console.log('응답:', testData.candidates?.[0]?.content?.parts?.[0]?.text ?? JSON.stringify(testData).slice(0,200));
