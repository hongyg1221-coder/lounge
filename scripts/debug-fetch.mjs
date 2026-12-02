#!/usr/bin/env node
// 나잇효/모닝효 한 개의 실제 응답 구조 디버깅
import { fetchArticleContent } from './naver-fetch.mjs';

const TEST_ID = '261126081039977tl'; // 11/26 모닝효

console.log('테스트 ID:', TEST_ID);
const result = await fetchArticleContent(TEST_ID);
console.log('\nbodyStatus:', result.bodyStatus);
console.log('isVideo:', result.isVideo);
console.log('bodyText 길이:', result.bodyText.length);
console.log('bodyText 앞 500자:\n', result.bodyText.slice(0, 500));
