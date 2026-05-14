import * as cheerio from "cheerio";
import type { CheerioAPI } from "cheerio";
import type { ParsedImage, ParsedLink, ParsedPage } from "@/lib/types";
import { isSameDomain, normalizeUrl } from "@/lib/url-utils";

// 본문 최대 길이는 환경변수에서 읽고, 잘못된 값이면 AGENTS.md 기본값을 사용한다.
function getBodyMaxChars(): number {
  const value = Number(process.env.CRAWL_BODY_MAX_CHARS ?? "6000");

  return Number.isFinite(value) && value > 0 ? value : 6000;
}

// HTML 텍스트에서 반복 공백을 줄여 AI 입력에 적합한 본문 문자열로 만든다.
function cleanText(value: string): string {
  return value.replace(/\s+/gu, " ").trim();
}

// 선택자 결과를 텍스트 배열로 바꿔 빈 제목을 제외한다.
function getTexts($: CheerioAPI, selector: string): string[] {
  return $(selector)
    .toArray()
    .map((element) => cleanText($(element).text()))
    .filter(Boolean);
}

// 상대 경로 URL을 baseUrl 기준 절대 경로로 바꾸고 실패한 값은 제외한다.
function toAbsoluteUrl(value: string | undefined, baseUrl: string): string | null {
  if (!value) {
    return null;
  }

  try {
    return new URL(value, baseUrl).toString();
  } catch {
    return null;
  }
}

// JSON-LD script가 배열 또는 객체로 들어와도 객체 배열로 펼쳐서 반환한다.
function parseJsonLdSchemas($: CheerioAPI): unknown[] {
  return $('script[type="application/ld+json"]')
    .toArray()
    .flatMap((element) => {
      const raw = $(element).contents().text().trim();

      if (!raw) {
        return [];
      }

      try {
        const parsed: unknown = JSON.parse(raw);

        return Array.isArray(parsed) ? parsed : [parsed];
      } catch {
        return [];
      }
    });
}

// JSON-LD 객체를 깊게 훑어 날짜 필드 후보를 처음 발견한 문자열로 반환한다.
function findJsonLdDate(schemas: unknown[], fieldName: "datePublished" | "dateModified"): string {
  for (const schema of schemas) {
    const found = findFieldValue(schema, fieldName);

    if (typeof found === "string" && found.trim()) {
      return found.trim();
    }
  }

  return "";
}

// 중첩 JSON-LD에서 datePublished/dateModified를 찾기 위한 재귀 탐색이다.
function findFieldValue(value: unknown, fieldName: string): unknown {
  if (!value || typeof value !== "object") {
    return undefined;
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findFieldValue(item, fieldName);

      if (found !== undefined) {
        return found;
      }
    }

    return undefined;
  }

  const record = value as Record<string, unknown>;

  if (record[fieldName] !== undefined) {
    return record[fieldName];
  }

  for (const nested of Object.values(record)) {
    const found = findFieldValue(nested, fieldName);

    if (found !== undefined) {
      return found;
    }
  }

  return undefined;
}

// meta 태그에서 발행일과 수정일 후보를 우선순위대로 추출한다.
function getMetaDate($: CheerioAPI, selectors: string[]): string {
  for (const selector of selectors) {
    const value = $(selector).attr("content")?.trim();

    if (value) {
      return value;
    }
  }

  return "";
}

// article, main, #content, body 순서로 본문 컨테이너를 찾는다.
function selectContentRoot($: CheerioAPI) {
  for (const selector of ["article", "main", "div#content", "body"]) {
    const selected = $(selector).first();

    if (selected.length > 0) {
      return selected.clone();
    }
  }

  return $("body").clone();
}

// 본문에서 분석에 방해되는 내비게이션, 스크립트, 보조 영역을 제거하고 텍스트만 추출한다.
function extractBodyText($: CheerioAPI): string {
  const root = selectContentRoot($);

  root.find("nav, footer, script, style, aside").remove();

  return cleanText(root.text()).slice(0, getBodyMaxChars());
}

// 이미지 src를 절대 URL로 변환하고 alt 텍스트를 함께 수집한다.
function extractImages($: CheerioAPI, baseUrl: string): ParsedImage[] {
  return $("img")
    .toArray()
    .map((element) => {
      const src = toAbsoluteUrl($(element).attr("src"), baseUrl);

      if (!src) {
        return null;
      }

      return {
        src,
        alt: cleanText($(element).attr("alt") ?? ""),
      };
    })
    .filter((image): image is ParsedImage => image !== null);
}

// 링크를 내부/외부로 분리하고 내부 링크는 normalizeUrl 기준으로 중복 제거한다.
function extractLinks(
  $: CheerioAPI,
  baseUrl: string,
): { internalLinks: ParsedLink[]; externalLinks: ParsedLink[] } {
  const internalMap = new Map<string, ParsedLink>();
  const externalMap = new Map<string, ParsedLink>();

  $("a[href]").each((_, element) => {
    const absoluteUrl = toAbsoluteUrl($(element).attr("href"), baseUrl);

    if (!absoluteUrl || !["http:", "https:"].includes(new URL(absoluteUrl).protocol)) {
      return;
    }

    const link: ParsedLink = {
      href: isSameDomain(absoluteUrl, baseUrl) ? normalizeUrl(absoluteUrl) : absoluteUrl,
      text: cleanText($(element).text()),
    };
    const key = isSameDomain(absoluteUrl, baseUrl) ? link.href : absoluteUrl;

    if (isSameDomain(absoluteUrl, baseUrl)) {
      internalMap.set(key, link);
    } else {
      externalMap.set(key, link);
    }
  });

  return {
    internalLinks: [...internalMap.values()],
    externalLinks: [...externalMap.values()],
  };
}

// HTML을 GEO 분석에 필요한 구조화 데이터로 파싱한다.
export function parseHtml(html: string, baseUrl: string): ParsedPage {
  const $ = cheerio.load(html);
  const jsonLdSchemas = parseJsonLdSchemas($);
  const { internalLinks, externalLinks } = extractLinks($, baseUrl);
  const datePublished =
    getMetaDate($, [
      'meta[property="article:published_time"]',
      'meta[name="article:published_time"]',
      'meta[name="date"]',
      'meta[itemprop="datePublished"]',
    ]) || findJsonLdDate(jsonLdSchemas, "datePublished");
  const dateModified =
    getMetaDate($, [
      'meta[property="article:modified_time"]',
      'meta[name="article:modified_time"]',
      'meta[itemprop="dateModified"]',
      'meta[name="last-modified"]',
    ]) || findJsonLdDate(jsonLdSchemas, "dateModified");

  return {
    url: normalizeUrl(baseUrl),
    title: cleanText($("title").first().text()),
    metaDescription: cleanText(
      $('meta[name="description"]').attr("content") ??
        $('meta[property="og:description"]').attr("content") ??
        "",
    ),
    h1: getTexts($, "h1"),
    h2: getTexts($, "h2"),
    h3: getTexts($, "h3"),
    images: extractImages($, baseUrl),
    jsonLdSchemas,
    bodyText: extractBodyText($),
    internalLinks,
    externalLinks,
    datePublished,
    dateModified,
  };
}
