/**
 * 글 본문 → summary + keyPoints 생성
 * ANTHROPIC_API_KEY 환경변수 필요
 */

const clean = s => String(s || '').replace(/[​-‍﻿]/g, '').replace(/\s+/g, ' ').trim();

const boilerRe = /부당한 압력|책임지지 않|투자자 본인의 책임|인코딩|선명하게 보실|업로드[됩될되]|Loading Audio|접기\/펴기|음성 녹음|라이브가 끝난|라이브는 .+진행|연간구독|효친클럽.*들어|안녕하세요|감사합니다|Today's Summary|첨부파일/i;

function isUseful(s) {
  return s.length >= 14 && s.length <= 420
    && /[가-힣]{2}/.test(s)
    && !boilerRe.test(s)
    && !/(https?:\/\/|naver\.me|youtu\.be|www\.)/.test(s);
}

/** 추출적 요약 (Claude API 없이, 로컬에서 처리) */
export function extractiveSummarize(title, bodyText, stocks = [], keywords = []) {
  const paragraphs = bodyText.split(/\n\s*\n/).map(clean).filter(Boolean);
  if (!paragraphs.length) return null;

  const titleWords = new Set(
    (title.toLowerCase().match(/[가-힣]{2,}|[a-z][a-z0-9]{1,}/g) || [])
      .map(w => w.replace(/(?:으로|에서|에게|부터|까지|으로는|은|는|이|가|을|를|의)$/, ''))
      .filter(w => w.length > 1)
  );

  const candidates = [];
  let boostUntil = -1;

  paragraphs.forEach((part, i) => {
    if (/시장.*[3세]줄 요약|전일 시장 요약|핵심 요약|오늘의 요약/.test(part)) boostUntil = i + 8;
    for (let s of part.split(/(?<=[다요죠음임함됨][.!?。])\s+(?=[가-힣A-Z""])/)) {
      s = clean(s).replace(/^[-•●▪📌]+\s*/u, '');
      if (!isUseful(s)) continue;
      const titleHits = [...titleWords].filter(t => s.toLowerCase().includes(t)).length;
      const tags = [...stocks, ...keywords].filter(t => s.toLowerCase().includes(t.toLowerCase())).length;
      let score = Math.min(titleHits, 4) * 3 + Math.min(tags, 3) * 0.8
        + (i < 18 ? 3 : 1) + (i <= boostUntil ? 10 : 0);
      if (/핵심|중요|관건|주목|따라서|결론/.test(s)) score += 2;
      if (/아래|위의|그림|차트|보시면|참고하시/.test(s)) score -= 4;
      if (s.length >= 40 && s.length <= 160) score += 3;
      candidates.push({ s, i, score });
    }
  });

  if (!candidates.length) return null;

  const bodyChars = clean(bodyText).length;
  const budget = Math.min(460, Math.floor(bodyChars * 0.22));
  const chosen = [];
  let used = 0;

  for (const c of candidates.sort((a, b) => b.score - a.score || a.i - b.i)) {
    if (c.s.length > 190 || c.s.length + used > budget) continue;
    if (chosen.some(x => x.s.includes(c.s) || c.s.includes(x.s))) continue;
    chosen.push(c);
    used += c.s.length;
    if (chosen.length === 4) break;
  }

  if (!chosen.length) return null;
  const [lead, ...rest] = chosen;
  return {
    summary: lead.s,
    keyPoints: rest.sort((a, b) => a.i - b.i).map(x => x.s),
    summaryMethod: 'extractive',
  };
}

/** Gemini API를 사용한 AI 요약 */
export async function aiSummarize(title, bodyText, kind) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('GEMINI_API_KEY 환경변수가 설정되지 않았습니다.');

  const isNight = kind.includes('나잇효');
  const isMorning = kind.includes('모닝효');
  const contextHint = isNight
    ? '저녁 시황 브리핑 (나잇효): 당일 국내외 증시 마감 결과, 주목할 종목/섹터, 다음날 관전 포인트'
    : isMorning
    ? '아침 시황 브리핑 (모닝효): 전날 미국/유럽 시장 결과, 오늘 국내 시장 전망, 핵심 이슈'
    : '투자전략/시황 분석 글';

  const briefField = (isMorning || isNight) ? `,
  "morningBrief": {
    "headline": "오늘 방송 핵심을 담은 한 줄. 쉼표로 두 이슈를 묶거나 주어+서술로. 20~50자.",
    "lead": "오늘 방송이 짚은 주요 이슈 2~3개를 한 단락에. '다음은 각 이슈에서 확인할 포인트입니다' 같은 안내문으로 마무리. 70~130자.",
    "points": [
      {
        "title": "이슈 1: 핵심 확인 포인트를 명사형으로 (20~40자)",
        "body": "왜 중요한지 + 다음에 무엇을 봐야 하는지. 구체적 수치·이름 포함. 70~150자."
      },
      {
        "title": "이슈 2: 핵심 확인 포인트",
        "body": "상세 설명"
      },
      {
        "title": "이슈 3 — 없으면 생략",
        "body": "상세 설명"
      }
    ]
  }` : '';

  const prompt = `다음은 HS아카데미 네프콘의 ${contextHint}입니다.

제목: ${title}

본문:
${bodyText.slice(0, 4000)}

위 내용을 바탕으로 JSON으로만 응답하세요:
{
  "summary": "오늘의 핵심 한 줄. 추상적 표현 금지, 주어+서술로. 25~55자.",
  "keyPoints": [
    "핵심 판단 1 — 구체적 종목·수치·이벤트 포함 (40~100자)",
    "핵심 판단 2 (40~100자)",
    "핵심 판단 3 — 없으면 생략"
  ]${briefField}
}

규칙:
- summary: 짧고 임팩트 있게. '복합적', '다양한' 등 모호한 표현 금지
- keyPoints: 구체적 종목명·수치 포함, 2~3개
- morningBrief.lead: 방송 전체 흐름을 2~3문장으로 소개하고 "아래는 각 이슈의 확인 포인트입니다" 등으로 마무리
- morningBrief.points: 각 이슈별 title은 짧고 명료하게, body는 왜 중요하고 다음에 뭘 봐야 하는지
- JSON 외 다른 텍스트 없음`;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent?key=${apiKey}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.3, maxOutputTokens: 800 },
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Gemini API 오류: ${res.status} ${err}`);
  }

  const data = await res.json();
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';

  try {
    const parsed = JSON.parse(text.replace(/```json\n?|\n?```/g, '').trim());
    const result = {
      summary: String(parsed.summary || '').trim(),
      keyPoints: (parsed.keyPoints || []).map(p => String(p).trim()).filter(Boolean).slice(0, 3),
      summaryMethod: 'public-summary',
    };
    if (parsed.morningBrief && (isMorning || isNight)) {
      const mb = parsed.morningBrief;
      result.morningBrief = {
        headline: String(mb.headline || '').trim(),
        lead: String(mb.lead || '').trim(),
        points: (mb.points || []).map(p => ({
          title: String(p.title || '').trim(),
          body: String(p.body || '').trim(),
        })).filter(p => p.title && p.body).slice(0, 4),
      };
    }
    return result;
  } catch {
    throw new Error(`Gemini 응답 파싱 실패: ${text.slice(0, 200)}`);
  }
}

/** 비디오/짧은 글 처리 */
export function videoSummary() {
  return {
    summary: '영상으로 제공되는 콘텐츠입니다. 자세한 해설은 네이버 원문에서 확인하세요.',
    keyPoints: [],
    summaryMethod: 'source-required',
  };
}
