#!/usr/bin/env node
// Gemini API 모델별 테스트
const key = process.env.GEMINI_API_KEY;
if (!key) { console.log('GEMINI_API_KEY 없음'); process.exit(1); }

const TEST_MODELS = [
  'gemini-2.5-flash',
  'gemini-flash-latest',
  'gemini-pro-latest',
  'gemini-2.5-pro',
  'gemini-3.5-flash',
  'gemini-3.1-flash-lite',
];

const BODY = JSON.stringify({
  contents: [{ parts: [{ text: '안녕하세요. 한 줄로 답하세요.' }] }],
  generationConfig: { temperature: 0.3, maxOutputTokens: 50 },
});

for (const model of TEST_MODELS) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`;
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: BODY });
  if (res.ok) {
    const d = await res.json();
    const text = d.candidates?.[0]?.content?.parts?.[0]?.text ?? '(응답 없음)';
    console.log(`✅ ${model}: ${text.slice(0, 60)}`);
  } else {
    console.log(`❌ ${model}: HTTP ${res.status}`);
  }
}
