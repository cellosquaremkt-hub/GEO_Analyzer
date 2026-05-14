import type { ContentItem, InternalLinkCandidate } from "@/lib/types";
import { normalizeUrl } from "@/lib/url-utils";

// 내부 링크 후보 추출에 필요한 입력을 한 객체로 묶어 이후 API 통합 시 확장하기 쉽게 둔다.
export interface FindInternalLinkCandidatesParams {
  bodyText: string;
  targetUrl: string;
  existingInternalUrls?: string[];
  contentDb: ContentItem[];
  limit?: number;
}

// 역방향 키워드 매칭으로 본문에 DB 키워드가 포함된 콘텐츠만 내부 링크 후보로 반환한다.
export function findInternalLinkCandidates({
  bodyText,
  targetUrl,
  existingInternalUrls = [],
  contentDb,
  limit = 10,
}: FindInternalLinkCandidatesParams): InternalLinkCandidate[] {
  const normalizedBodyText = bodyText.trim();
  const excludedUrls = new Set(
    [targetUrl, ...existingInternalUrls].map((url) => safeNormalizeUrl(url)),
  );

  return contentDb
    .filter(hasRequiredContent)
    .filter((item) => !excludedUrls.has(safeNormalizeUrl(item.url)))
    .map((item) => {
      // 한국어 조사 문제를 피하기 위해 본문 토큰화 없이 키워드를 그대로 includes 검사한다.
      const matchedKeywords = item.keywords.filter((keyword) =>
        normalizedBodyText.includes(keyword.trim()),
      );

      return {
        ...item,
        matched_keywords: matchedKeywords,
        relevance_score: matchedKeywords.length,
      };
    })
    .filter((item) => item.relevance_score > 0)
    .sort((a, b) => {
      // 점수가 같으면 조회수가 높은 콘텐츠를 먼저 보여줘 실무 우선순위를 보조한다.
      if (b.relevance_score !== a.relevance_score) {
        return b.relevance_score - a.relevance_score;
      }

      return b.views - a.views;
    })
    .slice(0, limit);
}

// 추천 품질을 위해 요약과 키워드가 비어 있는 DB 항목은 후보에서 제외한다.
function hasRequiredContent(item: ContentItem): boolean {
  return item.summary.trim().length > 0 && item.keywords.some((keyword) => keyword.trim());
}

// 잘못된 URL이 DB에 섞여 있어도 전체 매칭이 깨지지 않도록 비교용 값만 안전하게 만든다.
function safeNormalizeUrl(url: string): string {
  try {
    return normalizeUrl(url);
  } catch {
    return url.trim().toLowerCase();
  }
}
