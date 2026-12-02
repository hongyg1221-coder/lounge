/**
 * Naver Premium Content scraper
 * NAVER_COOKIES 환경변수: Chrome에서 복사한 쿠키 문자열
 * 예: "NID_AUT=xxx; NID_SES=yyy; ..."
 */

const BASE = 'https://contents.premium.naver.com';
const CHANNEL = 'hsacademy/hsacademy1';

function cookieHeader() {
  const c = process.env.NAVER_COOKIES || '';
  if (!c) throw new Error('NAVER_COOKIES 환경변수가 설정되지 않았습니다.');
  return c;
}

/** 채널의 최신 글 목록 조회 (채널 페이지 HTML 스크래핑) */
export async function fetchChannelList(size = 30) {
  const url = `${BASE}/${CHANNEL}`;
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      'Accept': 'text/html,application/xhtml+xml',
      'Accept-Language': 'ko-KR,ko;q=0.9',
    },
  });
  if (!res.ok) throw new Error(`채널 목록 조회 실패: ${res.status}`);
  const html = await res.text();

  // JSON-LD ItemList에서 ID + title 추출 (우선)
  const titleById = {};
  const jsonLdRe = /"url"\s*:\s*"[^"]*contents\/([a-z0-9]{15,})"[^}]*"name"\s*:\s*"([^"]+)"/g;
  const jsonLdRe2 = /"name"\s*:\s*"([^"]+)"[^}]*"url"\s*:\s*"[^"]*contents\/([a-z0-9]{15,})"/g;
  let m;
  while ((m = jsonLdRe.exec(html)) !== null) titleById[m[1]] = m[2].trim();
  while ((m = jsonLdRe2.exec(html)) !== null) if (!titleById[m[2]]) titleById[m[2]] = m[1].trim();

  // contents/{id} 패턴에서 모든 ID 수집 (순서 보존)
  const idSet = new Set();
  const idRe = /contents\/([a-z0-9]{15,})/g;
  while ((m = idRe.exec(html)) !== null) idSet.add(m[1]);

  const ids = [...idSet].slice(0, size);
  if (!ids.length) throw new Error('채널 목록 조회 실패: 아이디를 찾을 수 없음');

  // 호출자가 기대하는 형식: [{contentId, title, publishDatetime}]
  return ids.map(id => ({ contentId: id, title: titleById[id] ?? '' }));
}

/** 개별 글 본문 조회 (로그인 필요) */
export async function fetchArticleContent(articleId) {
  // 1. API 엔드포인트 시도
  const apiUrl = `${BASE}/api/channel/${CHANNEL}/contents/${articleId}`;
  const pageUrl = `${BASE}/${CHANNEL}/contents/${articleId}`;

  const headers = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    'Cookie': cookieHeader(),
    'Referer': pageUrl,
    'Accept': 'application/json, text/html, */*',
    'Accept-Language': 'ko-KR,ko;q=0.9',
  };

  // API 방식 시도
  const apiRes = await fetch(apiUrl, { headers: { ...headers, Accept: 'application/json' } });
  if (apiRes.ok) {
    const json = await apiRes.json();
    const content = json?.result?.content ?? json?.content ?? json?.data;
    if (content) {
      return extractFromApiResponse(content, articleId);
    }
  }

  // HTML 페이지 방식 fallback
  const htmlRes = await fetch(pageUrl, { headers: { ...headers, Accept: 'text/html' } });
  if (!htmlRes.ok) throw new Error(`글 조회 실패: ${htmlRes.status} (${articleId})`);
  const html = await htmlRes.text();
  return extractFromHtml(html, articleId);
}

function extractFromApiResponse(content, articleId) {
  // API 응답에서 body 텍스트 추출
  // 네이버 SmartEditor JSON 구조 처리
  let bodyText = '';
  let bodyStatus = '전문 확보';

  if (typeof content.body === 'string') {
    bodyText = content.body;
  } else if (content.contentElements || content.components) {
    // SmartEditor 3 JSON 구조
    const elements = content.contentElements ?? content.components ?? [];
    bodyText = elements
      .filter(el => el.type === 'TEXT' || el.componentType === 'TEXT')
      .flatMap(el => {
        const paragraphs = el.content?.paragraphs ?? el.paragraphs ?? [];
        return paragraphs.map(p => {
          const spans = p.spans ?? p.textSpans ?? [];
          return spans.map(s => s.text ?? s.value ?? '').join('');
        });
      })
      .filter(Boolean)
      .join('\n\n');
  }

  if (!bodyText && content.description) {
    bodyText = content.description;
    bodyStatus = '소개문 확보';
  }

  if (!bodyText) {
    bodyStatus = '내용 없음';
  }

  return {
    id: articleId,
    title: content.title ?? '',
    bodyText: bodyText.trim(),
    bodyStatus,
    isVideo: content.contentType === 'VIDEO' || (content.type ?? '').includes('VIDEO'),
  };
}

function extractFromHtml(html, articleId) {
  // HTML에서 텍스트 추출 (SmartEditor 렌더링 결과)
  let bodyStatus = '전문 확보';
  let bodyText = '';

  // JSON-LD나 __NEXT_DATA__ 에서 추출 시도
  const nextDataMatch = html.match(/<script id="__NEXT_DATA__" type="application\/json">([^<]+)<\/script>/);
  if (nextDataMatch) {
    try {
      const nextData = JSON.parse(nextDataMatch[1]);
      const pageProps = nextData?.props?.pageProps ?? {};
      const contentData = pageProps?.contentData ?? pageProps?.content ?? pageProps?.initialData?.content;
      if (contentData) {
        return extractFromApiResponse(contentData, articleId);
      }
    } catch {}
  }

  // HTML 태그에서 텍스트 추출 (fallback)
  // SmartEditor 3 클래스 기반 추출
  // SmartEditor 2: se-text-paragraph는 <p> 태그에 있음
  const seTextRegex = /<p[^>]+class="[^"]*se-text-paragraph[^"]*"[^>]*>([\s\S]*?)<\/p>/g;
  const pRegex = /<p[^>]*>([\s\S]*?)<\/p>/g;
  const tagStrip = s => s
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&#x27;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n)).trim();

  const paragraphs = [];
  let m;
  while ((m = seTextRegex.exec(html)) !== null) {
    const text = tagStrip(m[1]);
    if (text.length > 10) paragraphs.push(text);
  }

  if (!paragraphs.length) {
    // 일반 p 태그 fallback
    while ((m = pRegex.exec(html)) !== null) {
      const text = tagStrip(m[1]);
      if (text.length > 10) paragraphs.push(text);
    }
  }

  bodyText = paragraphs.join('\n\n');

  if (!bodyText) {
    bodyStatus = '내용 없음';
  }

  // 로그인 여부 확인
  if (html.includes('로그인') && html.includes('구독') && bodyText.length < 100) {
    bodyStatus = '로그인 필요';
    bodyText = '';
  }

  const isVideo = html.includes('type="VIDEO"') || html.includes('"contentType":"VIDEO"');

  // <title> 태그에서 제목 추출
  const titleMatch = html.match(/<title>([^<]+)<\/title>/);
  const pageTitle = titleMatch
    ? titleMatch[1].replace(/\s*[-|]\s*네이버.*$/i, '').replace(/\s*[-|]\s*NAVER.*$/i, '').trim()
    : '';

  return { id: articleId, title: pageTitle, bodyText: bodyText.trim(), bodyStatus, isVideo };
}
