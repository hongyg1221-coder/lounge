# 라운지 자동화 스크립트

## 초기 설정 (최초 1회)

### 1. Naver 쿠키 추출

1. Chrome에서 [네이버 프리미엄 콘텐츠](https://contents.premium.naver.com/hsacademy/hsacademy1) 접속 (로그인 상태)
2. F12 → Application 탭 → Cookies → `https://contents.premium.naver.com`
3. 다음 쿠키들의 값을 복사:
   - `NID_AUT`
   - `NID_SES`
   - `nid_inf` (있으면)
4. 아래 형식으로 합치기:
   ```
   NID_AUT=값1; NID_SES=값2; nid_inf=값3
   ```

### 2. GitHub Secrets 등록

GitHub 저장소 → Settings → Secrets and variables → Actions → New repository secret

| Secret 이름 | 값 |
|------------|-----|
| `NAVER_COOKIES` | 위에서 만든 쿠키 문자열 |
| `ANTHROPIC_API_KEY` | Anthropic Console에서 발급한 API 키 |

### 3. GitHub Pages 활성화

Settings → Pages → Source: `Deploy from a branch` → Branch: `master` → 저장

---

## 일상 운영

### 자동 실행 (GitHub Actions)
- 매일 KST 08:10: 모닝효 새 글 추가 + 요약
- 매일 KST 18:10: 나잇효 새 글 추가 + 요약

### 수동 실행 (GitHub)
저장소 → Actions → 라운지 일일 업데이트 → Run workflow

| 모드 | 용도 |
|------|------|
| `daily` | 오늘 새 글만 처리 |
| `batch` | source-required 전체 처리 (168개 채우기) |

### 로컬 실행 (Windows)
```bash
set NAVER_COOKIES=NID_AUT=xxx; NID_SES=yyy
set ANTHROPIC_API_KEY=sk-ant-...
node scripts/update-articles.mjs              # daily
node scripts/update-articles.mjs --batch --limit 20  # batch 20개
```

---

## 쿠키 갱신 주기
Naver 쿠키는 약 3~6개월마다 만료됩니다.
GitHub Actions 로그에서 "로그인 세션 만료" 오류 시 위 1번 과정을 반복하세요.
