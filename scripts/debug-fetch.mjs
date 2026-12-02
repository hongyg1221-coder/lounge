#!/usr/bin/env node
// 수정 후 본문 추출 테스트
import { fetchArticleContent } from './naver-fetch.mjs';

const IDS = [
  '261126081039977tl', // 11/26 모닝효
  '261125081129409ew', // 11/25 모닝효
  '261111170321611ao', // 11/11 나잇효
];

for (const id of IDS) {
  console.log('\n=== ' + id + ' ===');
  const r = await fetchArticleContent(id);
  console.log('bodyStatus:', r.bodyStatus);
  console.log('isVideo:', r.isVideo);
  console.log('bodyText 길이:', r.bodyText.length);
  if (r.bodyText.length > 0) {
    console.log('본문 앞 300자:\n', r.bodyText.slice(0, 300));
  }
}
