# GEO Analyzer — Agent Working Memory

> 이 문서는 Codex(또는 다른 AI 코딩 에이전트)가 작업을 이어받을 때
> 즉시 컨텍스트를 회복하기 위한 작업 기억(working memory) 파일이다.
> 새 작업 시작 전 반드시 이 파일 전체를 읽는다.

---

## 1. 프로젝트 개요

- **이름**: GEO Analyzer
- **목적**: URL 입력 시 페이지를 크롤링하고 「GEO 콘텐츠 최적화 마스터 가이드 v2」
  의 35점 체크리스트 기준으로 분석하여, 실무 수정 가이드 대시보드와
  내부 링크 추천을 출력하는 Next.js 웹앱.
- **기획서**: `/docs/planning-v2.md` (마스터 기획서)
- **GEO 가이드**: `/docs/geo-guide-v2.md` (분석 기준)
- **에디터 프롬프트**: `/docs/editor-prompt-v3.md` (출력 형식)
- **내부 콘텐츠 DB 원본**: `첼로스퀘어_콘텐츠목록_완성본.xlsx` (추후 업로드)

---

## 2. 핵심 기술 스택

| 영역 | 선택 |
|---|---|
| 프레임워크 | Next.js 15 (App Router) + TypeScript |
| 스타일 | Tailwind CSS |
| 크롤링 | **Phase 1: fetch + cheerio** / Phase 2: Playwright 폴백 |
| AI | Anthropic SDK (`claude-sonnet-4-20250514`) |
| 내부 DB | 정적 JSON (`data/content-db.json`) |
| 저장 | LocalStorage (MVP) |
| 배포 | Vercel |
| 패키지 매니저 | pnpm |

---

## 3. 디렉터리 구조 (목표 상태)

```
geo-analyzer/
├── AGENTS.md                       ← 이 파일
├── docs/
│   ├── planning-v2.md              # 마스터 기획서
│   ├── geo-guide-v2.md             # GEO 가이드 v2
│   └── editor-prompt-v3.md         # 에디터 프롬프트 v3
├── app/
│   ├── page.tsx
│   ├── result/[id]/page.tsx
│   └── api/analyze/route.ts
├── components/
│   ├── UrlInputForm.tsx
│   ├── LoadingState.tsx
│   └── Dashboard/
│       ├── ScoreCards.tsx
│       ├── ScoreDetail.tsx
│       ├── AccordionItem.tsx
│       ├── CompareGrid.tsx
│       ├── InternalLinkPanel.tsx
│       └── BottomNote.tsx
├── lib/
│   ├── crawler.ts
│   ├── parser.ts
│   ├── matcher.ts
│   ├── analyzer.ts
│   ├── prompts.ts
│   ├── url-utils.ts                # URL 정규화·SSRF 방지
│   └── types.ts
├── data/
│   └── content-db.json
├── scripts/
│   └── convert-content-db.ts       # 로컬에서만 실행
└── .env.local
```

---

## 4. 페이즈별 진행 현황

### Phase 0 — 기반 설정 ⬜
- [x] Next.js 15 + TS + Tailwind + pnpm 프로젝트 초기화
- [x] 기획서 3종(`docs/*.md`) 배치
- [x] `.env.example` 작성
- [x] `lib/types.ts` 작성

### Phase 1 — 내부 DB & 매칭 ⬜
- [x] `scripts/convert-content-db.ts` 작성
- [x] `data/content-db.json` 생성 (샘플 3건 임시)
- [x] `lib/url-utils.ts` 작성 (정규화·SSRF 방지)
- [x] `lib/matcher.ts` 작성 (역방향 키워드 매칭)
- [x] 단위 테스트(샘플 본문 → 후보 추출 확인)

### Phase 2 — 크롤링 & 파싱 ⬜
- [x] `lib/crawler.ts` (fetch + cheerio 기반)
- [x] `lib/parser.ts` (구조화 데이터 추출)
- [x] 내부 링크 vs 외부 링크 분리
- [x] 본문 추출 우선순위 적용

### Phase 3 — AI 분석 ⬜
- [x] `lib/prompts.ts` (System prompt 조립)
- [x] `lib/analyzer.ts` (Anthropic API 호출 + JSON 파싱)
- [ ] 토큰 사용량 실측 및 로깅

### Phase 4 — API Route 통합 ⬜
- [x] `app/api/analyze/route.ts` 조립
- [x] 에러 처리(400/403/408/422/500/529)

### Phase 5 — UI ⬜
- [x] 입력 화면(`app/page.tsx`)
- [x] 결과 대시보드(`app/result/[id]/page.tsx`)
- [x] Dashboard 컴포넌트 7종
- [x] LocalStorage 저장·불러오기
- [x] HTML 다운로드

### Phase 6 — 배포 ⬜
- [ ] Vercel 환경 변수 등록 (사용자 배포 시)
- [ ] 샘플 URL 3개로 E2E 검증 (배포 및 API 키 등록 후)
- [x] 완료 기준(DoD) 체크

---

## 5. 핵심 설계 결정 사항 (변경 금지)

1. **크롤링은 MVP에서 `fetch + cheerio`만 사용**한다. Playwright는 Phase 2 이후
   SPA 감지 시 폴백으로만 도입한다. (Vercel 콜드스타트·코드 사이즈 이슈)

2. **내부 링크 키워드 매칭은 역방향**(`bodyText.includes(keyword)`)으로 한다.
   한국어 조사 문제를 회피하기 위해 본문에서 토큰을 뽑아 비교하지 않는다.

3. **URL 정규화**: 쿼리스트링·trailing slash·프래그먼트 제거 후 비교.
   `lib/url-utils.ts`의 `normalizeUrl()` 함수만 사용한다.

4. **content-db.json은 레포에 커밋**한다. Vercel 빌드 시 XLSX 변환 스크립트를
   실행하지 않는다. 변환은 로컬에서 수동 실행하고 결과 JSON만 푸시한다.

5. **SSRF 방지**: 모든 크롤링 시작 전 `lib/url-utils.ts`의 `assertPublicUrl()`을
   호출한다. 사설 IP 대역·localhost·메타데이터 엔드포인트(169.254.169.254) 차단.

6. **타임존**: 저장은 UTC ISO8601, UI 표시만 KST(+09:00).

7. **System prompt 토큰**: 실측 후 8,500토큰 초과 시 GEO 가이드를 핵심 규칙만
   추린 압축본으로 교체한다(`docs/geo-guide-v2-compact.md`).

8. **내부 링크 후보 0개**: 빈 배열을 AI에 전달하고, System prompt에
   "후보가 비어 있으면 internal_link_suggestions를 빈 배열로 반환" 지시 포함.

---

## 6. 환경 변수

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

---

## 7. 핵심 타입 정의 (참고)

```typescript
// lib/types.ts 핵심 발췌
export interface ContentItem {
  no: number;
  url: string;
  category: '물류 용어집' | '이커머스 트렌드' | '전문가 컬럼';
  title: string;
  views: number;
  published: string;
  summary: string;
  keywords: string[];
  related_internal_urls: string[];
}

export interface InternalLinkSuggestion {
  rank: number;
  url: string;
  title: string;
  summary: string;
  keywords: string[];
  relevance_reason: string;
  suggested_anchor: string;
  suggested_placement: string;
}

export interface AnalysisResult {
  id: string;
  url: string;
  analyzed_at: string; // UTC ISO8601
  assumed: {
    content_type: string;
    target_keyword: string;
    target_platform: string;
  };
  scores: {
    current_total: number;
    max_total: 35;
    after_fix_total: number;
    pass: boolean;
    breakdown: {
      structure:  { current: number; max: 10 };
      content:    { current: number; max: 10 };
      multimodal: { current: number; max: 5  };
      technical:  { current: number; max: 10 };
    };
    detail: Array<{
      label: string;
      current_pt: number;
      max_pt: number;
      status: 'pass' | 'partial' | 'fail';
      note: string;
    }>;
  };
  items: Array<{
    id: string;
    priority: 'must' | 'recommend' | 'enhance';
    title: string;
    score_impact: string;
    current: string;
    improvement: string;
    actions: Array<{ role: string; action: string }>;
    reference: string;
  }>;
  internal_link_suggestions: InternalLinkSuggestion[];
}
```

---

## 8. 작업 인계 시 체크리스트

새 세션에서 작업 재개 시:
1. 이 `AGENTS.md` 전체를 먼저 읽는다.
2. "4. 페이즈별 진행 현황"에서 다음 미완료 페이즈를 확인한다.
3. "5. 핵심 설계 결정 사항"을 위반하지 않는지 점검한다.
4. 작업 완료 시 해당 페이즈의 체크박스를 갱신하고 커밋한다.
5. 설계 결정을 변경해야 할 경우 사용자에게 먼저 확인을 요청한다.

---

## 9. 자주 참조하는 외부 문서

- Anthropic Messages API: https://docs.claude.com/en/api/messages
- Next.js App Router: https://nextjs.org/docs/app
- Cheerio: https://cheerio.js.org/
- Vercel Functions 제한: https://vercel.com/docs/functions/limitations

---

*최종 업데이트: 작업 시작 시점*
