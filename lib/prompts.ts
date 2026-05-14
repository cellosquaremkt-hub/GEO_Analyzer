import "server-only";

import { readFileSync } from "node:fs";
import path from "node:path";
import type { AnalyzeOptions, ContentItem, ParsedPage } from "@/lib/types";

// 문서 경로는 서버 런타임의 프로젝트 루트 기준으로 고정해 Vercel 빌드에서도 동일하게 읽는다.
const docsRoot = path.join(process.cwd(), "docs");
const geoGuide = readFileSync(path.join(docsRoot, "geo-guide-v2.md"), "utf8");
const editorPrompt = readFileSync(path.join(docsRoot, "editor-prompt-v3.md"), "utf8");

// 기획서 6.2 파트 2의 내부 링크 추천 지시문을 System Prompt에 그대로 포함한다.
const internalLinkInstruction = `[내부 링크 추천 추가 지시]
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

후보가 비어 있으면 internal_link_suggestions를 빈 배열로 반환한다.`;

// 기획서 6.2 파트 3의 JSON 전용 응답 지시로 후처리 파싱 실패 가능성을 낮춘다.
const outputFormatInstruction = `[중요] 반드시 아래 JSON 스키마만 출력하십시오.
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
}`;

// GEO 가이드와 에디터 프롬프트 전문에 Phase 3에서 필요한 추가 지시를 결합한다.
export const SYSTEM_PROMPT = [
  editorPrompt,
  "",
  "[GEO 콘텐츠 최적화 마스터 가이드 v2]",
  geoGuide,
  "",
  internalLinkInstruction,
  "",
  outputFormatInstruction,
].join("\n");

// 값이 없을 때 기획서 6.3의 "미입력" 표기를 일관되게 적용한다.
function optionalText(value: string | undefined): string {
  return value && value.trim() ? value.trim() : "미입력";
}

// JSON-LD에서 @type을 모아 User Prompt의 스키마 요약 줄로 만든다.
function formatSchemaTypes(parsed: ParsedPage): string {
  const schemaTypes = parsed.jsonLdSchemas
    .map((schema) => {
      if (!schema || typeof schema !== "object") {
        return "";
      }

      const type = (schema as Record<string, unknown>)["@type"];

      return Array.isArray(type) ? type.join(", ") : String(type ?? "");
    })
    .map((type) => type.trim())
    .filter(Boolean);

  return schemaTypes.length > 0 ? schemaTypes.join(", ") : "없음";
}

// h1-h3 배열을 기획서의 heading_tree 자리에 들어갈 읽기 쉬운 목록으로 만든다.
function formatHeadingTree(parsed: ParsedPage): string {
  const lines = [
    ...parsed.h1.map((heading) => `- H1: ${heading}`),
    ...parsed.h2.map((heading) => `- H2: ${heading}`),
    ...parsed.h3.map((heading) => `- H3: ${heading}`),
  ];

  return lines.length > 0 ? lines.join("\n") : "없음";
}

// 이미지 alt 목록은 누락 여부가 드러나도록 alt가 없는 이미지도 표시한다.
function formatImageAltList(parsed: ParsedPage): string {
  if (parsed.images.length === 0) {
    return "없음";
  }

  return parsed.images
    .map((image, index) => `${index + 1}. ${image.src} | alt: ${image.alt || "없음"}`)
    .join("\n");
}

// 외부 링크는 도메인 단위로 요약해 AI가 신뢰 신호를 빠르게 판단하게 한다.
function formatExternalLinkDomains(parsed: ParsedPage): string {
  const domains = [
    ...new Set(
      parsed.externalLinks
        .map((link) => {
          try {
            return new URL(link.href).hostname;
          } catch {
            return "";
          }
        })
        .filter(Boolean),
    ),
  ];

  return domains.length > 0 ? domains.join(", ") : "없음";
}

// 현재 내부 링크 URL 목록은 중복 추천 제외 조건으로 Claude에 전달한다.
function formatExistingInternalLinks(parsed: ParsedPage): string {
  return parsed.internalLinks.length > 0
    ? parsed.internalLinks.map((link) => link.href).join(", ")
    : "없음";
}

// 내부 링크 후보는 기획서 6.3의 한 줄 형식에 맞춰 최대 10개까지 전달한다.
function formatInternalLinkCandidates(candidates: ContentItem[]): string {
  if (candidates.length === 0) {
    return "없음";
  }

  return candidates
    .slice(0, 10)
    .map(
      (candidate) =>
        `${candidate.no}. [${candidate.title}] | ${candidate.url} | 키워드: [${candidate.keywords.join(
          ", ",
        )}] | 요약: ${candidate.summary}`,
    )
    .join("\n");
}

// 기획서 6.3 형식으로 크롤링 결과와 내부 링크 후보를 User Prompt로 조립한다.
export function buildUserPrompt(
  parsed: ParsedPage,
  candidates: ContentItem[],
  options: AnalyzeOptions = {},
): string {
  return `[분석 대상 페이지 구조 데이터]

URL: ${parsed.url}
콘텐츠 유형 (사용자 입력): ${optionalText(options.contentType)}
타겟 키워드 (사용자 입력): ${optionalText(options.targetKeyword)}
1순위 플랫폼 (사용자 입력): ${optionalText(options.targetPlatform)}

---

## 메타데이터
- Title 태그: ${parsed.title} (${parsed.title.length}자)
- Meta Description: ${parsed.metaDescription} (${parsed.metaDescription.length}자)
- datePublished: ${parsed.datePublished || "없음"}
- dateModified: ${parsed.dateModified || "없음"}
- JSON-LD 스키마: ${formatSchemaTypes(parsed)}
- 현재 내부 링크: ${formatExistingInternalLinks(parsed)} (이 URL들은 추천에서 제외)

## 헤딩 구조
${formatHeadingTree(parsed)}

## 이미지 목록 (${parsed.images.length}개)
${formatImageAltList(parsed)}

## 외부 링크 (${parsed.externalLinks.length}개)
${formatExternalLinkDomains(parsed)}

## 본문 텍스트 (최대 6,000자)
${parsed.bodyText}

---

## 내부 링크 후보 목록 (키워드 매칭 상위 10개)
아래 후보 중 본문과 관련성 높은 최대 5개를 선정해 internal_link_suggestions에 포함하세요.

${formatInternalLinkCandidates(candidates)}
※ 형식: no. [제목] | URL | 키워드: [...] | 요약: ...`;
}
