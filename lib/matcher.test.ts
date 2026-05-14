import contentDb from "@/data/content-db.json";
import { findInternalLinkCandidates } from "@/lib/matcher";
import type { ContentItem } from "@/lib/types";

// 정식 테스트 프레임워크 도입 전까지 매칭 결과를 눈으로 확인하는 간단한 실행 스크립트다.
const sampleBodyText = `
크로스보더 이커머스 운영자는 해외배송 리드타임과 통관 이슈를 함께 관리해야 한다.
또한 물류센터 기반 풀필먼트 전략을 설계하면 주문 처리와 반품 대응을 안정화할 수 있다.
`;

// 자기 자신과 이미 연결된 내부 링크가 후보에서 제외되는지 확인하기 위한 샘플 입력이다.
const candidates = findInternalLinkCandidates({
  bodyText: sampleBodyText,
  targetUrl: "https://www.cello-square.com/kr-ko/blog/view-999.html?utm_source=test",
  existingInternalUrls: ["https://www.cello-square.com/kr-ko/blog/view-101.html/"],
  contentDb: contentDb as ContentItem[],
  limit: 10,
});

console.log(
  candidates.map((candidate) => ({
    title: candidate.title,
    url: candidate.url,
    relevance_score: candidate.relevance_score,
    matched_keywords: candidate.matched_keywords,
  })),
);
