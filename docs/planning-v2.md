# GEO Analyzer — 웹앱 개발 기획서 v2
> Codex 개발 전달용 | 최초 작성: 2026-05-14 | v2 업데이트: 2026-05-14
>
> **v1 → v2 주요 변경 사항**
> - F-05. 내부 콘텐츠 DB 탑재 (신규) — 상위 100개 콘텐츠 정적 데이터
> - F-06. 내부 링크 자동 추천 (신규) — GEO 분석 결과에 관련 내부 링크 제안
> - 대시보드 UI에 "내부 링크 추천" 섹션 추가
> - User Prompt에 내부 링크 컨텍스트 주입 추가
> - 디렉터리 구조에 `data/` 레이어 추가
> - 2차 기능 테이블 업데이트

---

## 0. 한 줄 요약

URL 하나를 입력하면 해당 페이지를 자동 크롤링하고,
GEO 콘텐츠 최적화 마스터 가이드 v2(35점 체크리스트) 기준으로 분석해
**실무 수정 가이드 대시보드**와 **관련 내부 링크 추천**을 즉시 출력하는 웹 도구.

---

## 1. 배경 및 목적

### 1.1 배경

생성형 AI 검색(Google AI Overviews, ChatGPT Search, Perplexity, Claude,
네이버 AI 검색)이 주요 트래픽 채널로 부상하면서, 콘텐츠가 AI 답변에
인용되도록 최적화하는 GEO(Generative Engine Optimization) 작업이
중요해지고 있다.

사내에 「GEO 콘텐츠 최적화 마스터 가이드 v2」(35점 체크리스트)가
이미 완성되어 있으며, 추가로 **첼로스퀘어 블로그 상위 100개 콘텐츠의
요약·키워드·연관 내부링크 데이터**(첼로스퀘어_콘텐츠목록_완성본.xlsx)도
준비되어 있다.

분석 작업을 Claude 프로젝트 대화로만 처리하면
- 토큰 소모가 크고
- 팀원 전체가 같은 환경을 쓰기 어려우며
- 분석 결과를 저장·공유하기 불편하고
- 내부 링크 연결 기회를 수작업으로 파악해야 한다.

### 1.2 목적

URL 입력 → 자동 크롤링 → AI 분석 → 대시보드 출력 + **내부 링크 자동 추천**의
**원클릭 GEO 진단 도구**를 독립 웹앱으로 구현한다.

### 1.3 기대 효과

| 기존 방식 (Claude 대화) | 웹앱 방식 |
|---|---|
| 토큰 소모 크고 대화 1회성 | API 호출 최적화, 결과 재사용 |
| Claude 계정 보유자만 사용 | 팀 전체 브라우저에서 접속 |
| URL 크롤링 불가 (붙여넣기) | URL 입력만으로 자동 분석 |
| 결과 저장 없음 | 분석 히스토리 저장·비교 |
| 내부 링크 연결 기회 수작업 파악 | 관련 내부 콘텐츠 자동 추천 |

---

## 2. 사용자 및 사용 시나리오

### 2.1 주요 사용자

- 콘텐츠 마케터: 발행 전 신규 포스트 GEO 점수 사전 확인 + 내부 링크 삽입 계획 수립
- SEO 담당자: 기존 콘텐츠 일괄 진단 및 우선순위 수정 계획 수립
- 에이전시/컨설턴트: 고객사 콘텐츠 감사(Audit) 보고서 작성

### 2.2 핵심 사용 시나리오

```
1. 사용자가 웹앱에 접속한다.
2. 분석할 페이지 URL을 입력 창에 붙여넣는다.
3. (선택) 콘텐츠 유형 / 타겟 키워드 / 1순위 플랫폼을 입력한다.
4. [분석 시작] 버튼을 누른다.
5. 로딩 중 크롤링 → 내부 DB 매칭 → AI 분석 진행 상태가 표시된다.
6. 분석 완료 후 실무 수정 가이드 대시보드가 렌더링된다.
   - 점수 요약 카드 (현재 점수 / 수정 후 예상 점수 / 합격 여부)
   - 필수·권장·보강 항목 아코디언 목록
   - 현재↔개선 2열 비교 + 실행 액션 + 참고(학습용)
   - [NEW] 내부 링크 추천 섹션 (관련 상위 콘텐츠 최대 5개 + 삽입 위치 제안)
7. 결과를 저장하거나 HTML 리포트로 다운로드한다.
```

---

## 3. 기능 정의

### 3.1 MVP (1차 배포 필수 기능)

#### F-01. URL 입력 및 크롤링
- 사용자가 URL을 입력하면 서버사이드에서 페이지를 크롤링한다.
- HTML 파싱으로 다음 요소를 추출한다:
  - `<title>`, `<meta name="description">` 태그
  - `<h1>`, `<h2>`, `<h3>` 헤딩 구조
  - `<img alt="">` 속성 전체
  - `<script type="application/ld+json">` JSON-LD 스키마
  - 본문 텍스트 (`<article>`, `<main>`, `<body>` 순으로 우선 추출)
  - 외부 링크 목록 및 **내부 링크 목록** (href 도메인 분류, 자사 도메인 링크 분리)
  - `datePublished` / `dateModified` 메타데이터
- JavaScript 렌더링이 필요한 SPA 페이지 지원 (Playwright 사용)
- 크롤링 실패 시 사용자에게 명확한 오류 메시지 표시

#### F-02. GEO 분석 (Anthropic API 호출)
- 추출된 구조화 데이터 + **내부 링크 DB 매칭 결과**를 Anthropic API에 전달한다.
- System prompt에 다음을 포함한다:
  - GEO 콘텐츠 최적화 마스터 가이드 v2 전문
  - GEO 에디터 시스템 프롬프트 v3 (출력 형식 규칙 포함)
  - 내부 링크 추천 지시문 (아래 6.3항 참조)
- API 응답을 파싱해 다음 구조의 JSON으로 변환한다:

```json
{
  "url": "https://...",
  "analyzed_at": "2026-05-14T10:00:00+09:00",
  "assumed": {
    "content_type": "블로그",
    "target_keyword": "WRS·BAF·EBS",
    "target_platform": "ChatGPT Search"
  },
  "scores": {
    "current_total": 15,
    "max_total": 35,
    "after_fix_total": 30,
    "pass": false,
    "breakdown": {
      "structure":  { "current": 4, "max": 10 },
      "content":    { "current": 2, "max": 10 },
      "multimodal": { "current": 2, "max": 5  },
      "technical":  { "current": 7, "max": 10 }
    },
    "detail": [
      { "label": "항목명", "current_pt": 0, "max_pt": 0,
        "status": "pass|partial|fail", "note": "" }
    ]
  },
  "items": [
    {
      "id": "item_01",
      "priority": "must",
      "title": "Quick Answer 블록 강화",
      "score_impact": "+1pt",
      "current": "...",
      "improvement": "...",
      "actions": [{ "role": "CMS 담당자", "action": "..." }],
      "reference": "..."
    }
  ],
  "internal_link_suggestions": [
    {
      "rank": 1,
      "url": "https://www.cello-square.com/kr/blog/view-381.do",
      "title": "해상운임 부대비용 완전 정리",
      "summary": "THC·BAF·CAF 등 해상운임 부대비용의 종류와 산정 방식을 설명...",
      "keywords": ["BAF", "THC", "해상운임 부대비용"],
      "relevance_reason": "분석 콘텐츠의 BAF 설명 단락과 직접 연결 가능",
      "suggested_anchor": "유류할증료(BAF) 산정 방식",
      "suggested_placement": "H2-② 유류할증료(BAF) 설명 단락 말미"
    }
  ]
}
```

#### F-03. 대시보드 렌더링
- 분석 결과 JSON을 받아 대시보드 UI를 렌더링한다.
- 구성 요소:
  - **점수 요약 카드** 4개 (현재 점수 / 수정 후 예상 / 합격 기준 / 수정 항목 수)
  - **점수 항목별 상세** (토글로 펼침/접힘)
  - **수정 항목 목록** (필수 → 권장 → 보강 순서, 아코디언)
    - 각 항목: 현재↔개선 2열 비교, 실행 액션 번호 리스트, 참고 토글
  - **[NEW] 내부 링크 추천 섹션** (아래 F-06 참조)
  - **하단 요약 문구** (필수만 완료 시 예상 점수 안내)
  - **임의 추정 사항** 박스

#### F-04. 결과 저장 및 다운로드
- 분석 결과를 브라우저 LocalStorage에 저장한다 (최근 10건).
- 대시보드를 독립 HTML 파일로 다운로드하는 기능을 제공한다.

#### F-05. 내부 콘텐츠 DB 탑재 (신규)
- 첼로스퀘어 상위 100개 콘텐츠 데이터를 앱 내 정적 JSON으로 탑재한다.
- 데이터 원본: `첼로스퀘어_콘텐츠목록_완성본.xlsx`

**데이터 구조 (100개 항목)**

```typescript
interface ContentItem {
  no: number;              // 순위 (1~100, Views 기준 내림차순)
  url: string;             // 콘텐츠 URL
  category: string;        // 물류 용어집 | 이커머스 트렌드 | 전문가 컬럼
  title: string;           // 콘텐츠 제목
  views: number;           // 누적 조회수 (최고 64,070 ~ 최저 5,670)
  published: string;       // 발행일 (YYYY-MM-DD)
  summary: string;         // 2~3문장 핵심 요약
  keywords: string[];      // 핵심 키워드 3~5개
  related_internal_urls: string[]; // 연관 내부 링크 최대 3개
}
```

**카테고리 분포**
| 카테고리 | 건수 |
|---|---|
| 물류 용어집 | 64건 |
| 이커머스 트렌드 | 21건 |
| 전문가 컬럼 | 15건 |

- 파일 위치: `data/content-db.json` (빌드 타임 정적 파일)
- 엑셀 → JSON 변환 스크립트: `scripts/convert-content-db.ts`

#### F-06. 내부 링크 자동 추천 (신규)
- 분석 대상 페이지의 본문 키워드와 내부 DB의 `keywords`·`summary`를 매칭해
  관련 콘텐츠 최대 5개를 추천한다.
- **매칭 방식**: 2단계 처리
  1. **1차 — 정적 사전 매칭** (API 호출 전, 서버사이드):
     - 크롤링으로 추출한 본문 텍스트에서 키워드를 추출한다.
     - `content-db.json`의 `keywords` 필드와 교집합 계산.
     - 교집합이 큰 순으로 상위 10개를 후보로 선정한다.
     - 이미 분석 대상 페이지에 링크된 URL은 제외한다.
  2. **2차 — AI 재랭킹 + 삽입 위치 제안** (Anthropic API):
     - 1차 후보 10개의 title·summary를 User Prompt에 포함해 전달한다.
     - AI가 본문 맥락을 고려해 최종 5개를 선정하고
       각 링크의 앵커 텍스트와 삽입 위치(어느 H2 단락 말미인지)를 제안한다.

- **대시보드 내 표시 형식**:

```
📎 내부 링크 추천 (GEO 내부 연결 강화)
─────────────────────────────────────────
내부 링크는 AI 크롤러가 사이트 콘텐츠 클러스터를 인식하는 신호입니다.
아래 콘텐츠를 본문에 연결하면 주제 권위(Topical Authority)가 강화됩니다.

┌─────────────────────────────────────────────────────┐
│ 1위  BAF(유류할증료) 완전 정리                       │
│      추천 이유: BAF 설명 단락과 직접 연결 가능       │
│      앵커 텍스트: "유류할증료(BAF) 산정 방식"        │
│      삽입 위치: H2-② 유류할증료(BAF) 설명 단락 말미 │
│      [URL 복사]  [링크 열기]                        │
├─────────────────────────────────────────────────────┤
│ 2위  ...                                            │
└─────────────────────────────────────────────────────┘
```

---

### 3.2 2차 배포 고려 기능 (MVP 이후)

| 기능 | 설명 |
|---|---|
| F-07. 히스토리 목록 | 이전 분석 결과 목록 조회 및 재열람 |
| F-08. 비교 뷰 | 동일 URL의 전·후 점수 비교 (재분석 시) |
| F-09. 일괄 분석 | URL 여러 개를 한 번에 입력해 배치 분석 |
| F-10. 사용자 인증 | 팀 공유를 위한 로그인 기능 (Auth.js 또는 Clerk) |
| F-11. 클라우드 저장 | 분석 결과를 서버 DB에 저장, 팀원 공유 링크 생성 |
| F-12. 내부 DB 갱신 UI | 관리자가 콘텐츠 DB를 CSV/XLSX로 업로드해 갱신 |
| F-13. 내부 링크 커버리지 뷰 | 100개 콘텐츠 중 내부 링크가 연결되지 않은 콘텐츠 현황 시각화 |

---

## 4. 시스템 아키텍처

### 4.1 전체 흐름

```
[브라우저]
  URL + 옵션 입력
      │
      ▼
[Next.js API Route — /api/analyze]
  1. URL 수신 및 유효성 검증
  2. Playwright로 서버사이드 크롤링
  3. Cheerio HTML 파싱·구조화 데이터 추출
  4. ★ content-db.json 로드 →
       본문 키워드 × DB keywords 교집합 계산 →
       내부 링크 후보 10개 선정 (이미 링크된 URL 제외)
  5. Anthropic API 호출
     (크롤링 데이터 + 내부 링크 후보 10개 포함)
  6. 응답 파싱 → AnalysisResult JSON 반환
      │
      ▼
[브라우저]
  대시보드 렌더링
  (GEO 수정 가이드 + 내부 링크 추천 섹션)
```

### 4.2 기술 스택

| 영역 | 선택 | 이유 |
|---|---|---|
| 프레임워크 | **Next.js 15 (App Router)** | API Route + SSR 통합, 배포 간편 |
| 언어 | **TypeScript** | 타입 안정성, API 응답 스키마 관리 |
| 스타일 | **Tailwind CSS** | 빠른 UI 구현 |
| 크롤링 | **Playwright** (서버) + **Cheerio** (파싱) | SPA 지원, 경량 HTML 파싱 |
| AI | **Anthropic SDK** (`@anthropic-ai/sdk`) | claude-sonnet-4-20250514 |
| 내부 DB | **정적 JSON** (`data/content-db.json`) | 빌드 타임 번들, 외부 DB 불필요 |
| 저장 | **LocalStorage** (MVP) → **Supabase** (2차) | 초기 인프라 없이 시작 |
| 배포 | **Vercel** | Next.js 최적화, 무료 티어 |
| 패키지 매니저 | **pnpm** | 속도, 디스크 효율 |

### 4.3 디렉터리 구조

```
geo-analyzer/
├── app/
│   ├── page.tsx                    # 메인 입력 화면
│   ├── result/[id]/page.tsx        # 분석 결과 대시보드
│   └── api/
│       └── analyze/
│           └── route.ts            # 크롤링 + 매칭 + AI 분석 API
│
├── components/
│   ├── UrlInputForm.tsx            # URL 입력 폼
│   ├── Dashboard/
│   │   ├── ScoreCards.tsx          # 점수 요약 카드 4개
│   │   ├── ScoreDetail.tsx         # 항목별 점수 상세 (토글)
│   │   ├── AccordionItem.tsx       # 수정 항목 아코디언
│   │   ├── CompareGrid.tsx         # 현재↔개선 2열 비교
│   │   ├── InternalLinkPanel.tsx   # ★ 내부 링크 추천 패널 (신규)
│   │   └── BottomNote.tsx          # 하단 요약 + 추정 박스
│   └── LoadingState.tsx            # 분석 진행 상태 UI
│
├── lib/
│   ├── crawler.ts                  # Playwright 크롤링 로직
│   ├── parser.ts                   # Cheerio HTML 파싱·구조화
│   ├── matcher.ts                  # ★ 내부 DB 키워드 매칭 로직 (신규)
│   ├── analyzer.ts                 # Anthropic API 호출 로직
│   ├── prompts.ts                  # System prompt (가이드 전문 포함)
│   └── types.ts                    # AnalysisResult 타입 정의
│
├── data/
│   └── content-db.json             # ★ 상위 100개 콘텐츠 정적 DB (신규)
│
├── scripts/
│   └── convert-content-db.ts       # ★ XLSX → JSON 변환 스크립트 (신규)
│
├── public/
└── .env.local                      # ANTHROPIC_API_KEY
```

---

## 5. API 설계

### 5.1 POST /api/analyze

**Request**
```json
{
  "url": "https://example.com/blog/post",
  "options": {
    "content_type": "블로그",
    "target_keyword": "키워드",
    "target_platform": "ChatGPT Search"
  }
}
```

**Response (200)**
```json
{
  "id": "uuid-v4",
  "url": "https://...",
  "analyzed_at": "ISO8601",
  "assumed": { ... },
  "scores": { ... },
  "items": [ ... ],
  "internal_link_suggestions": [ ... ]
}
```

**Error Cases**
| 상태 코드 | 사유 |
|---|---|
| 400 | URL 형식 오류 |
| 403 | 크롤링 차단 (robots.txt Disallow) |
| 408 | 크롤링 타임아웃 (15초 초과) |
| 422 | 콘텐츠 추출 실패 (본문 없음) |
| 500 | Anthropic API 오류 |
| 529 | Anthropic API 과부하 (재시도 안내) |

---

## 6. Anthropic API 연동 상세

### 6.1 모델

```
claude-sonnet-4-20250514
max_tokens: 4096
```

### 6.2 System Prompt 구성

System prompt는 세 파트로 구성한다.

**파트 1 — GEO 에디터 역할 정의** (GEO 에디터 시스템 프롬프트 v3 전문)
```
당신은 회사가 발행하는 콘텐츠를 생성형 AI 검색에서 인용되도록
개선하는 GEO 전문 콘텐츠 에디터다. ...
```

**파트 2 — 내부 링크 추천 지시문 (신규)**
```
[내부 링크 추천 추가 지시]
User Prompt 말미에 "내부 링크 후보 목록"이 제공됩니다.
분석 대상 콘텐츠의 본문 맥락을 고려해 다음을 수행하세요.

1. 후보 목록에서 본문과 가장 관련성 높은 항목 최대 5개를 선정한다.
2. 각 항목에 대해 다음을 결정한다:
   - relevance_reason: 이 링크가 왜 이 콘텐츠에 적합한지 1문장
   - suggested_anchor: 본문에 삽입할 앵커 텍스트 (자연스러운 한국어)
   - suggested_placement: 삽입 위치 (예: "H2-② 유류할증료(BAF) 설명 단락 말미")
3. 이미 분석 대상 페이지에 링크된 URL은 추천하지 않는다.
4. 관련성이 낮으면 5개 미만으로 줄일 수 있다.
결과는 internal_link_suggestions 배열에 포함한다.
```

**파트 3 — 출력 형식 강제** (JSON 전용 응답 지시)
```
[중요] 반드시 아래 JSON 스키마만 출력하십시오.
마크다운 코드펜스, 설명 텍스트 없이 순수 JSON만 출력합니다.

출력 스키마:
{
  "assumed": { ... },
  "scores": { ... },
  "items": [ ... ],
  "internal_link_suggestions": [
    {
      "rank": 1,
      "url": "",
      "title": "",
      "summary": "",
      "keywords": [],
      "relevance_reason": "",
      "suggested_anchor": "",
      "suggested_placement": ""
    }
  ]
}
```

### 6.3 User Prompt 구성

크롤링 결과와 내부 링크 후보를 아래 형식으로 전달한다.

```
[분석 대상 페이지 구조 데이터]

URL: {url}
콘텐츠 유형 (사용자 입력): {content_type | "미입력"}
타겟 키워드 (사용자 입력): {target_keyword | "미입력"}
1순위 플랫폼 (사용자 입력): {target_platform | "미입력"}

---

## 메타데이터
- Title 태그: {title} ({title.length}자)
- Meta Description: {meta_description} ({meta_description.length}자)
- datePublished: {date_published | "없음"}
- dateModified: {date_modified | "없음"}
- JSON-LD 스키마: {schema_types | "없음"}
- 현재 내부 링크: {existing_internal_links} (이 URL들은 추천에서 제외)

## 헤딩 구조
{heading_tree}

## 이미지 목록 ({image_count}개)
{image_alt_list}

## 외부 링크 ({external_link_count}개)
{external_link_domains}

## 본문 텍스트 (최대 6,000자)
{body_text}

---

## 내부 링크 후보 목록 (키워드 매칭 상위 10개)
아래 후보 중 본문과 관련성 높은 최대 5개를 선정해 internal_link_suggestions에 포함하세요.

{internal_link_candidates}
※ 형식: no. [제목] | URL | 키워드: [...] | 요약: ...
```

### 6.4 `lib/matcher.ts` — 키워드 매칭 로직

```typescript
// 1차 정적 매칭: API 호출 전 서버에서 실행
function findInternalLinkCandidates(
  bodyText: string,
  existingInternalLinks: string[],
  contentDb: ContentItem[],
  topN: number = 10
): ContentItem[] {
  // 1. 본문에서 키워드 토큰 추출 (공백·조사 기준 분리, 2자 이상)
  const bodyTokens = new Set(
    bodyText.split(/\s+/)
      .map(w => w.replace(/[^\w가-힣]/g, ''))
      .filter(w => w.length >= 2)
  );

  // 2. 각 DB 항목과 교집합 계산
  const scored = contentDb
    .filter(item => !existingInternalLinks.includes(item.url)) // 기존 링크 제외
    .map(item => ({
      item,
      score: item.keywords.filter(kw => bodyTokens.has(kw)).length
    }))
    .filter(({ score }) => score > 0) // 교집합 없으면 제외
    .sort((a, b) => b.score - a.score); // 교집합 많은 순 정렬

  return scored.slice(0, topN).map(({ item }) => item);
}
```

### 6.5 토큰 추정 및 비용

| 항목 | 추정 토큰 |
|---|---|
| System prompt (가이드 + 내부 링크 지시문) | ~8,500 tokens |
| User prompt (크롤링 데이터) | ~2,000–4,000 tokens |
| User prompt (내부 링크 후보 10개) | ~500–800 tokens |
| 응답 (JSON + 내부 링크 추천) | ~1,800–3,000 tokens |
| **1회 분석 합계** | **~13,000–16,000 tokens** |

Sonnet 4 기준 1회 분석 비용: 약 $0.05–0.07

> 비용 절감 팁: 본문 텍스트를 6,000자로 제한하고, 내부 링크 후보는
> 교집합 점수 0인 항목을 사전 필터링해 전달 토큰을 최소화한다.

---

## 7. 내부 콘텐츠 DB 구축

### 7.1 원본 데이터 (첼로스퀘어_콘텐츠목록_완성본.xlsx)

시트명: `콘텐츠목록_상위100`

| 컬럼 | 내용 |
|---|---|
| No | 순위 (1~100) |
| URL | 콘텐츠 URL |
| Category | 물류 용어집 / 이커머스 트렌드 / 전문가 컬럼 |
| Title | 콘텐츠 제목 |
| Views | 누적 조회수 |
| Published | 발행일 |
| Summary | 2~3문장 핵심 요약 (이미 작성 완료) |
| Keywords | 키워드 쉼표 구분 (이미 작성 완료) |
| Related_Internal_URLs | 연관 내부 URL 최대 3개 (이미 작성 완료) |

### 7.2 XLSX → JSON 변환

`scripts/convert-content-db.ts` 스크립트를 작성해 빌드 전에 1회 실행한다.

```typescript
// scripts/convert-content-db.ts
import * as XLSX from 'xlsx';
import * as fs from 'fs';

const wb = XLSX.readFile('첼로스퀘어_콘텐츠목록_완성본.xlsx');
const ws = wb.Sheets['콘텐츠목록_상위100'];
const rows = XLSX.utils.sheet_to_json(ws, { header: 1 }) as any[][];

// 헤더 행(0번)과 안내 행(1번) 건너뜀, 2번 행부터 데이터
const data = rows.slice(2).map(row => ({
  no: Number(row[0]),
  url: String(row[1]),
  category: String(row[2]),
  title: String(row[3]),
  views: Number(row[4]),
  published: String(row[5]),
  summary: String(row[6] || ''),
  keywords: String(row[7] || '').split(',').map((k: string) => k.trim()).filter(Boolean),
  related_internal_urls: String(row[8] || '')
    .split(',').map((u: string) => u.trim()).filter(Boolean),
})).filter(item => item.no && item.url);

fs.writeFileSync('data/content-db.json', JSON.stringify(data, null, 2), 'utf-8');
console.log(`✅ content-db.json 생성 완료: ${data.length}개 항목`);
```

`package.json` scripts에 등록:
```json
{
  "scripts": {
    "build:db": "ts-node scripts/convert-content-db.ts",
    "prebuild": "pnpm run build:db"
  }
}
```

### 7.3 DB 갱신 절차

콘텐츠가 추가·수정될 때:
1. XLSX 파일을 업데이트한다.
2. `pnpm run build:db`를 실행해 `content-db.json`을 재생성한다.
3. 앱을 재배포한다 (Vercel: `git push`로 자동 트리거).

> 2차 기능(F-12)으로 관리자 UI를 통한 DB 갱신 기능을 추가할 수 있다.

---

## 8. UI/UX 설계

### 8.1 화면 구성 (총 2개 화면)

#### 화면 1 — 입력 화면 (`/`)

```
┌─────────────────────────────────────────────┐
│  🔍 GEO Analyzer                    [히스토리]│
├─────────────────────────────────────────────┤
│                                             │
│  분석할 페이지 URL을 입력하세요               │
│  ┌─────────────────────────────────────┐   │
│  │ https://example.com/blog/post       │   │
│  └─────────────────────────────────────┘   │
│                                             │
│  ▼ 추가 정보 (선택 — 미입력 시 자동 추정)       │
│  콘텐츠 유형 [드롭다운▾]                      │
│  타겟 키워드 [텍스트 입력]                     │
│  1순위 플랫폼 [드롭다운▾]                     │
│                                             │
│        [  🚀 GEO 분석 시작  ]                │
│                                             │
└─────────────────────────────────────────────┘
```

#### 화면 2 — 결과 대시보드 (`/result/[id]`)

```
┌─────────────────────────────────────────────┐
│ ← 뒤로   GEO 실무 수정 가이드     [다운로드]  │
├─────────────────────────────────────────────┤
│ [헤더 카드] URL / 콘텐츠 유형 / 키워드 / 날짜 │
├─────────────────────────────────────────────┤
│ [점수 카드 ×4]                               │
│  현재 15/35 ❌  |  수정 후 30/35 ✅  |  ...  │
├─────────────────────────────────────────────┤
│ [점수 상세 토글]                              │
├─────────────────────────────────────────────┤
│ 🔴 필수 항목                                 │
│  ▶ ① Quick Answer 블록 강화 (+1pt)           │
│  ▶ ② H2 헤딩 질문형 재작성 (+2pt)            │
│  ...                                        │
├─────────────────────────────────────────────┤
│ 🟡 권장 항목                                 │
│  ...                                        │
├─────────────────────────────────────────────┤
│ 🔵 보강 항목                                 │
│  ...                                        │
├─────────────────────────────────────────────┤
│ ★ 📎 내부 링크 추천 (최대 5개)               │
│  ┌───────────────────────────────────────┐  │
│  │ 1. [콘텐츠 제목]                      │  │
│  │    추천 이유: ...                     │  │
│  │    앵커: "..."  |  삽입 위치: H2-②... │  │
│  │    [URL 복사] [새 탭에서 열기]        │  │
│  ├───────────────────────────────────────┤  │
│  │ 2. ...                               │  │
│  └───────────────────────────────────────┘  │
├─────────────────────────────────────────────┤
│ [하단 요약 + 임의 추정 박스]                  │
└─────────────────────────────────────────────┘
```

### 8.2 내부 링크 추천 패널 상세 (`InternalLinkPanel.tsx`)

각 추천 항목 카드의 구성:

```
┌─────────────────────────────────────────────────────┐
│  순위 배지  |  콘텐츠 제목                            │
│  카테고리 태그  |  조회수  |  발행일                  │
│                                                     │
│  💬 추천 이유: [relevance_reason]                    │
│  🔗 앵커 텍스트: "[suggested_anchor]"                │
│  📍 삽입 위치: [suggested_placement]                 │
│                                                     │
│  요약: [summary 1줄]                                │
│                                                     │
│  [📋 URL 복사]  [↗ 새 탭에서 열기]                  │
└─────────────────────────────────────────────────────┘
```

- URL 복사 버튼: `navigator.clipboard.writeText(url)` + 복사 완료 토스트
- 추천이 없을 경우 (관련 콘텐츠 없음): "내부 DB에서 관련 콘텐츠를 찾지 못했습니다." 안내

### 8.3 로딩 상태 메시지 시퀀스

```
1. "페이지 크롤링 중..." (0–5초)
2. "내부 콘텐츠 DB 매칭 중..." (5–7초)  ← 신규
3. "GEO 기준으로 평가 중..." (7–25초)
4. "내부 링크 추천 정리 중..." (25초~)  ← 신규
```

### 8.4 디자인 토큰

기존 대시보드 HTML의 색상 체계를 그대로 적용한다.

| 용도 | 값 |
|---|---|
| 배경 | `#f4f5f7` |
| 카드 배경 | `#ffffff` |
| 헤더/강조 | `#1a1d23` |
| 필수 배지 | `#fee2e2` / `#dc2626` |
| 권장 배지 | `#fef9c3` / `#b45309` |
| 보강 배지 | `#dbeafe` / `#1d4ed8` |
| 현재(빨간) | `#fff5f5` 배경 / `#fecaca` 테두리 |
| 개선(초록) | `#f0fdf4` 배경 / `#bbf7d0` 테두리 |
| 내부링크 패널 | `#f0f4ff` 배경 / `#c7d7f9` 테두리 (신규) |
| 폰트 | Noto Sans KR + JetBrains Mono |

---

## 9. 환경 변수

```env
# .env.local

# Anthropic
ANTHROPIC_API_KEY=sk-ant-...

# 크롤링 설정
CRAWL_TIMEOUT_MS=15000         # 크롤링 타임아웃 (ms)
CRAWL_BODY_MAX_CHARS=6000      # 본문 최대 글자 수

# 내부 링크 매칭 설정
INTERNAL_LINK_CANDIDATES=10    # 1차 매칭 후보 수
INTERNAL_LINK_MAX=5            # 최종 추천 수

# 기능 플래그 (MVP 이후)
ENABLE_HISTORY=true            # 히스토리 기능
ENABLE_BATCH=false             # 일괄 분석 (2차)
```

---

## 10. 개발 단계 및 우선순위

### Phase 1 — MVP (목표: 1–2일)

| # | 작업 | 담당 영역 |
|---|---|---|
| 1 | 프로젝트 초기화 (Next.js + TS + Tailwind + pnpm) | 설정 |
| 2 | `lib/types.ts` — AnalysisResult + InternalLinkSuggestion 타입 정의 | 공통 |
| 3 | **`scripts/convert-content-db.ts`** — XLSX → JSON 변환 스크립트 | ★신규 |
| 4 | **`data/content-db.json`** — 변환 스크립트 실행 및 결과 검증 | ★신규 |
| 5 | `lib/prompts.ts` — System prompt 작성 (가이드 + 내부링크 지시문 포함) | AI |
| 6 | `lib/crawler.ts` — Playwright 크롤링 구현 | 백엔드 |
| 7 | `lib/parser.ts` — Cheerio HTML 파싱·구조화 (내부링크 목록 추출 포함) | 백엔드 |
| 8 | **`lib/matcher.ts`** — 키워드 교집합 매칭 로직 | ★신규 |
| 9 | `lib/analyzer.ts` — Anthropic API 호출 (내부링크 후보 주입 포함) | 백엔드 |
| 10 | `app/api/analyze/route.ts` — API Route 조립 | 백엔드 |
| 11 | `app/page.tsx` + `UrlInputForm.tsx` — 입력 화면 | 프론트 |
| 12 | `Dashboard/*` 컴포넌트 구현 (기존 항목) | 프론트 |
| 13 | **`Dashboard/InternalLinkPanel.tsx`** — 내부 링크 추천 패널 | ★신규 |
| 14 | `app/result/[id]/page.tsx` — 결과 화면 조립 | 프론트 |
| 15 | LocalStorage 저장·불러오기 | 프론트 |
| 16 | HTML 다운로드 기능 (내부 링크 섹션 포함) | 프론트 |
| 17 | Vercel 배포 및 환경 변수 등록 | 배포 |

### Phase 2 — 안정화 (MVP 이후)

- 오류 처리 고도화 (크롤링 실패 케이스별 대응)
- 모바일 반응형 최적화
- 로딩 UX 개선 (스트리밍 응답 적용)
- 분석 히스토리 목록 화면

### Phase 3 — 확장 (추후 기획)

- 사용자 인증 + 팀 공유 링크
- Supabase 연동으로 클라우드 저장
- 일괄(Batch) URL 분석
- 재분석 전·후 점수 비교 뷰
- 내부 DB 갱신 관리자 UI (CSV/XLSX 업로드)
- 내부 링크 커버리지 시각화 대시보드

---

## 11. 주요 구현 주의 사항

### 11.1 크롤링

- **Playwright 서버 사이드 실행**: Vercel Serverless 환경에서는
  `@sparticuz/chromium` 패키지 사용 필요 (`playwright-core` + `@sparticuz/chromium`)
- **robots.txt 준수**: 크롤링 전 `robots.txt` 확인 후 Disallow 경로는 403 반환
- **타임아웃**: 15초 초과 시 408 반환
- **본문 추출 우선순위**: `<article>` → `<main>` → `<div id="content">` → `<body>`
  `<nav>`, `<footer>`, 광고 영역 제거
- **내부 링크 추출**: 크롤링 시 `<a href>` 태그 중 자사 도메인 URL만 별도 수집.
  이 목록을 User Prompt의 "현재 내부 링크" 필드에 포함해 중복 추천 방지

### 11.2 내부 링크 매칭

- **빈 Summary/Keywords 처리**: DB 항목 중 summary 또는 keywords가 비어 있으면
  매칭 대상에서 제외한다.
- **자사 URL 정규화**: DB의 URL과 크롤링으로 추출한 내부 링크 URL 모두
  쿼리스트링과 trailing slash를 제거한 뒤 비교한다.
  ```typescript
  const normalizeUrl = (url: string) =>
    url.split('?')[0].replace(/\/$/, '');
  ```
- **분석 대상 자기 자신 제외**: 분석 중인 URL 자체가 DB에 있어도 추천에서 제외한다.

### 11.3 Anthropic API

- **JSON 파싱 실패 대비**: 정규식으로 JSON 블록 추출 후 재파싱 시도
  ```typescript
  const jsonMatch = rawText.match(/\{[\s\S]*\}/);
  ```
- **스트리밍**: MVP에서는 non-streaming. 2차에서 `stream: true`로 전환
- **에러 재시도**: 529 응답 시 3초 후 1회 자동 재시도

### 11.4 보안

- `ANTHROPIC_API_KEY`는 절대 클라이언트에 노출하지 않는다.
- URL 입력값은 서버에서 `new URL(input)` 파싱으로 유효성 검증
- SSRF 방지: 사설 IP(127.x.x.x, 192.168.x.x, 10.x.x.x) 접근 차단

### 11.5 Vercel 배포 시 Playwright 설정

```bash
pnpm add playwright-core @sparticuz/chromium
```

`lib/crawler.ts` 분기 처리:
```typescript
const browser = process.env.VERCEL
  ? await chromium.launch({
      args: chromium.args,
      executablePath: await chromium.executablePath(),
      headless: true,
    })
  : await chromiumPlaywright.launch({ headless: true });
```

---

## 12. 파일 참조

이 프로젝트는 아래 세 문서를 기반으로 한다.
Codex 작업 시 세 파일을 반드시 컨텍스트에 포함한다.

| 파일 | 역할 |
|---|---|
| `GEO 콘텐츠 최적화 마스터 가이드 v2` | AI 분석 기준, 35점 체크리스트, 수정 항목 판단 기준 |
| `GEO 콘텐츠 에디터 시스템 프롬프트 v3` | API system prompt 원본, 출력 형식 규칙 |
| `첼로스퀘어_콘텐츠목록_완성본.xlsx` | 내부 콘텐츠 DB 원본. `scripts/convert-content-db.ts`로 JSON 변환 |

두 텍스트 문서의 내용을 `lib/prompts.ts`의 `SYSTEM_PROMPT` 상수에
그대로 삽입한다. XLSX는 빌드 타임에 `data/content-db.json`으로 변환해 사용한다.

---

## 13. 완료 기준 (Definition of Done)

MVP 배포 완료 조건:

- [ ] URL 입력 → 분석 결과 대시보드까지 35초 이내 동작
- [ ] 크롤링 실패 시 사용자에게 명확한 오류 메시지 표시
- [ ] 35점 체크리스트 전 항목이 대시보드에 반영됨
- [ ] 필수/권장/보강 우선순위 분류 정확도 확인 (샘플 3개 URL로 검증)
- [ ] 내부 링크 추천이 분석 대상 URL과 무관한 콘텐츠를 추천하지 않음
- [ ] 이미 본문에 링크된 URL은 추천에서 제외됨을 확인
- [ ] 대시보드 HTML 다운로드 시 내부 링크 추천 섹션도 포함됨
- [ ] Vercel 배포 후 외부 URL 접근 가능
- [ ] `ANTHROPIC_API_KEY` 클라이언트 노출 없음 확인
- [ ] `data/content-db.json` 100개 항목 정상 생성 확인

---

*본 기획서는 Codex에서 개발을 시작하기 위한 전달 문서입니다.*
*구현 중 스펙 변경이 필요한 경우 이 문서를 업데이트하며 진행합니다.*
