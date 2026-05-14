// 콘텐츠 DB의 카테고리를 고정해 XLSX 변환 결과와 분석 로직의 입력을 맞춘다.
export type ContentCategory = "물류 용어집" | "이커머스 트렌드" | "전문가 컬럼";

// 분석 항목의 우선순위를 UI 색상과 작업 순서에 그대로 연결하기 위한 타입이다.
export type AnalysisPriority = "must" | "recommend" | "enhance";

// 체크리스트 개별 항목의 판정 상태를 제한해 AI 응답 파싱 오류를 줄인다.
export type ScoreStatus = "pass" | "partial" | "fail";

// GEO 점수 영역은 35점 체크리스트의 네 구간과 1:1로 대응한다.
export type ScoreSectionKey = "structure" | "content" | "multimodal" | "technical";

// 내부 콘텐츠 DB 한 행을 표현하며, JSON으로 커밋되는 정적 데이터의 기준 스키마다.
export interface ContentItem {
  no: number;
  url: string;
  category: ContentCategory;
  title: string;
  views: number;
  published: string;
  summary: string;
  keywords: string[];
  related_internal_urls: string[];
}

// 매칭 단계에서 AI에 넘기기 전 후보의 근거와 점수를 함께 들고 가기 위한 타입이다.
export interface InternalLinkCandidate extends ContentItem {
  matched_keywords: string[];
  relevance_score: number;
}

// AI가 최종 반환하는 내부 링크 제안이며, 대시보드의 추천 패널에 그대로 표시한다.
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

// 크롤링 전에 API Route에서 받는 최소 입력값을 명시한다.
export interface AnalyzeRequest {
  url: string;
}

// API Route의 성공 응답은 결과 페이지 저장과 렌더링에 필요한 전체 분석 결과를 포함한다.
export interface AnalyzeSuccessResponse {
  ok: true;
  result: AnalysisResult;
}

// API Route의 실패 응답은 화면에서 사람이 이해할 수 있는 메시지와 기계 판별용 코드를 함께 둔다.
export interface AnalyzeErrorResponse {
  ok: false;
  error: {
    code: AnalyzeErrorCode;
    message: string;
  };
}

// HTTP 상태와 별도로 내부 분기에서 사용할 안정적인 에러 코드를 정의한다.
export type AnalyzeErrorCode =
  | "INVALID_URL"
  | "BLOCKED_URL"
  | "CRAWL_TIMEOUT"
  | "CRAWL_FAILED"
  | "PARSE_FAILED"
  | "AI_FAILED"
  | "RATE_LIMITED"
  | "UNKNOWN";

// API 응답 타입을 단일 유니온으로 묶어 클라이언트 분기 처리를 단순화한다.
export type AnalyzeResponse = AnalyzeSuccessResponse | AnalyzeErrorResponse;

// fetch 기반 크롤러가 반환하는 원본 HTML과 네트워크 메타데이터다.
export interface CrawlResult {
  requested_url: string;
  final_url: string;
  status: number;
  content_type: string;
  fetched_at: string;
  html: string;
}

// 파서가 HTML에서 뽑아낸 GEO 분석 입력값이며, AI 프롬프트의 핵심 재료다.
export interface ParsedPage {
  url: string;
  title: string;
  metaDescription: string;
  h1: string[];
  h2: string[];
  h3: string[];
  images: ParsedImage[];
  jsonLdSchemas: unknown[];
  bodyText: string;
  internalLinks: ParsedLink[];
  externalLinks: ParsedLink[];
  datePublished: string;
  dateModified: string;
}

// 멀티모달 평가에서 이미지 alt와 출처를 점검하기 위한 최소 이미지 정보다.
export interface ParsedImage {
  src: string;
  alt: string;
}

// 내부 링크와 외부 링크 분리는 parser 단계에서 처리하고 이후 UI에서도 재사용한다.
export interface ParsedLink {
  href: string;
  text: string;
}

// 분석 요청에서 사용자가 선택적으로 제공할 콘텐츠 맥락 값이다.
export interface AnalyzeOptions {
  contentType?: string;
  targetKeyword?: string;
  targetPlatform?: string;
}

// AI 호출에 넘기는 입력 묶음으로 크롤링, 파싱, 내부 링크 후보를 한 번에 전달한다.
export interface AnalysisInput {
  url: string;
  crawled: CrawlResult;
  parsed: ParsedPage;
  internal_link_candidates: InternalLinkCandidate[];
}

// AI가 가정한 콘텐츠 맥락을 분리해 대시보드 상단에서 명확히 노출한다.
export interface AnalysisAssumption {
  content_type: string;
  target_keyword: string;
  target_platform: string;
}

// 점수 구간별 현재 점수와 최대 점수를 같은 모양으로 관리한다.
export interface ScoreSection {
  current: number;
  max: number;
}

// 네 개 점수 구간을 고정 키로 관리해 UI 카드 순서를 안정화한다.
export type ScoreBreakdown = Record<ScoreSectionKey, ScoreSection>;

// 35점 체크리스트의 세부 항목별 판정과 짧은 근거를 저장한다.
export interface ScoreDetailItem {
  label: string;
  current_pt: number;
  max_pt: number;
  status: ScoreStatus;
  note: string;
}

// 전체 점수 객체는 현재 점수, 개선 후 예상 점수, 통과 여부를 함께 제공한다.
export interface AnalysisScores {
  current_total: number;
  max_total: 35;
  after_fix_total: number;
  pass: boolean;
  breakdown: ScoreBreakdown;
  detail: ScoreDetailItem[];
}

// 작업 담당과 액션을 분리해 에디터, 개발자, SEO 담당자별 할 일을 명확히 표시한다.
export interface AnalysisAction {
  role: string;
  action: string;
}

// 개선 항목 하나는 현상, 개선안, 실행 액션, 참고 기준을 모두 포함한다.
export interface AnalysisItem {
  id: string;
  priority: AnalysisPriority;
  title: string;
  score_impact: string;
  current: string;
  improvement: string;
  actions: AnalysisAction[];
  reference: string;
}

// 최종 분석 결과는 LocalStorage 저장 단위이자 결과 페이지 렌더링의 단일 소스다.
export interface AnalysisResult {
  id: string;
  url: string;
  analyzed_at: string;
  assumed: AnalysisAssumption;
  scores: AnalysisScores;
  items: AnalysisItem[];
  internal_link_suggestions: InternalLinkSuggestion[];
}

// Claude가 직접 반환하는 JSON 본문은 저장용 메타데이터를 제외한 분석 결과다.
export type AIResponse = Pick<
  AnalysisResult,
  "assumed" | "scores" | "items" | "internal_link_suggestions"
>;
