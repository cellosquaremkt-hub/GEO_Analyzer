# GEO Analyzer

URL을 입력하면 페이지를 크롤링하고 GEO 콘텐츠 최적화 기준으로 분석해 실무 수정 가이드와 내부 링크 추천을 보여주는 Next.js 웹앱입니다.

## 로컬 실행

```bash
pnpm install
pnpm dev
```

브라우저에서 `http://localhost:3000`을 엽니다.

빌드 확인:

```bash
pnpm build
```

## 환경 변수

`.env.local`에 아래 값을 설정합니다.

```env
ANTHROPIC_API_KEY=
ANTHROPIC_MODEL=claude-sonnet-4-20250514

CRAWL_TIMEOUT_MS=12000
CRAWL_BODY_MAX_CHARS=6000
CRAWL_USER_AGENT=GEOAnalyzerBot/1.0

INTERNAL_LINK_CANDIDATES=10
INTERNAL_LINK_MAX=5

NEXT_PUBLIC_APP_NAME=GEO Analyzer
```

`ANTHROPIC_API_KEY`는 서버에서만 사용하며 `NEXT_PUBLIC_` 접두사를 붙이지 않습니다.

## 내부 DB 갱신 절차

1. 프로젝트 루트에 `첼로스퀘어_콘텐츠목록_완성본.xlsx`를 둡니다.
2. XLSX 안에 `콘텐츠목록_상위100` 시트가 있어야 합니다.
3. 아래 명령으로 정적 JSON을 생성합니다.

```bash
pnpm build:db
```

4. 생성된 `data/content-db.json`만 배포 대상에 포함합니다.

Vercel 빌드에서는 XLSX 변환을 실행하지 않습니다. `content-db.json`은 레포에 커밋하는 정적 데이터입니다.

## Vercel 배포 전 점검

- Vercel 프로젝트 환경 변수에 `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`, 크롤링 설정 값을 등록합니다.
- `vercel.json`에서 `app/api/analyze/route.ts`의 `maxDuration`은 60초로 설정되어 있습니다.
- `next.config.ts`의 `outputFileTracingIncludes`에 `data/content-db.json`과 프롬프트 문서가 포함되어 있습니다.
- 배포 후 샘플 URL 3개로 입력 화면부터 결과 대시보드, HTML 다운로드까지 확인합니다.
- Phase 3 토큰 실측은 `ANTHROPIC_API_KEY` 등록 후 `measureEmptyPromptTokens()`로 확인해야 합니다.

## 완료 기준 (Definition of Done)

MVP 배포 완료 조건:

- [ ] URL 입력 → 분석 결과 대시보드까지 35초 이내 동작
- [x] 크롤링 실패 시 사용자에게 명확한 오류 메시지 표시
- [ ] 35점 체크리스트 전 항목이 대시보드에 반영됨
- [ ] 필수/권장/보강 우선순위 분류 정확도 확인 (샘플 3개 URL로 검증)
- [ ] 내부 링크 추천이 분석 대상 URL과 무관한 콘텐츠를 추천하지 않음
- [x] 이미 본문에 링크된 URL은 추천에서 제외됨을 확인
- [ ] 대시보드 HTML 다운로드 시 내부 링크 추천 섹션도 포함됨
- [ ] Vercel 배포 후 외부 URL 접근 가능
- [x] `ANTHROPIC_API_KEY` 클라이언트 노출 없음 확인
- [ ] `data/content-db.json` 100개 항목 정상 생성 확인
