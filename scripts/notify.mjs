/**
 * 업데이트 결과를 파싱해서 텔레그램으로 발송
 * GitHub Actions 마지막 단계에서 항상 실행됨
 */
import { readFileSync, existsSync } from 'fs';

const TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const CHAT  = process.env.TELEGRAM_CHAT_ID;
if (!TOKEN || !CHAT) { console.log('텔레그램 설정 없음 — 건너뜀'); process.exit(0); }

const KST = new Date().toLocaleString('ko-KR', {
  timeZone: 'Asia/Seoul', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hour12: false,
}).replace(/\. /g, '/').replace('.', '').replace(',', '');

// 로그 파일 읽기
const LOG_FILES = ['/tmp/market-us.log', '/tmp/market-kr.log', '/tmp/articles.log'];
const allLines = LOG_FILES.flatMap(f => existsSync(f) ? readFileSync(f, 'utf8').split('\n') : []);

const ok = [], fail = [], news = [];

for (const raw of allLines) {
  const line = raw.trim();
  if (!line) continue;

  // 성공 항목: "  vix ... 최신" 또는 "  rates ... +1행 (최신: ...)"
  const m = line.match(/^(\S[\S ]*?)\s+\.\.\.\s+(.+)$/);
  if (m) {
    const name = m[1].trim();
    const result = m[2].trim();
    if (/만료|expired|쿠키|✗|error/i.test(result)) {
      fail.push(`❌ ${name}: ${result}`);
    } else {
      ok.push(`✅ ${name}: ${result}`);
    }
    continue;
  }

  // 새 글 추가
  if (/새 글 추가/.test(line)) {
    const title = line.match(/[""](.+?)[""]$/)?.[1] ?? line.replace(/.*새 글 추가:\s*/, '').slice(0, 50);
    news.push(`📰 ${title}`);
    continue;
  }

  // 완료 요약
  if (/완료: 추가=/.test(line)) {
    const stats = line.match(/추가=(\d+).*요약갱신=(\d+).*실패=(\d+)/);
    if (stats) {
      const [, add, upd, err] = stats;
      if (+err > 0) fail.push(`❌ 아티클 실패 ${err}건`);
      if (+add > 0 || +upd > 0) ok.push(`✅ 아티클: 추가 ${add}건, 요약갱신 ${upd}건`);
    }
    continue;
  }

  // 쿠키/세션 오류
  if (/쿠키 갱신 필요/.test(line)) {
    fail.push(`❌ 🔑 네이버 쿠키 만료 — GitHub Secrets에서 NAVER_COOKIES를 갱신해 주세요`);
  } else if (/만료|expired|session/i.test(line)) {
    fail.push(`❌ ${line.slice(0, 80)}`);
  }
}

// 메시지 조립
let msg = `📊 라운지 업데이트 ${KST}\n`;

if (ok.length)   msg += '\n' + ok.join('\n');
if (news.length) msg += '\n\n' + news.join('\n');
if (fail.length) msg += '\n\n⚠️ 실패\n' + fail.join('\n');
if (!ok.length && !news.length && !fail.length) msg += '\n변경 없음';

const res = await fetch(`https://api.telegram.org/bot${TOKEN}/sendMessage`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ chat_id: CHAT, text: msg }),
});
const json = await res.json();
if (!json.ok) console.error('텔레그램 오류:', json.description);
else console.log('알림 발송 완료');
