import { readFile } from "node:fs/promises";
import path from "node:path";
import { APIError } from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { v4 as uuidv4 } from "uuid";
import { analyzeWithClaude } from "@/lib/analyzer";
import { CrawlerError, fetchHtml } from "@/lib/crawler";
import { findInternalLinkCandidates } from "@/lib/matcher";
import { parseHtml } from "@/lib/parser";
import type { AIResponse, AnalysisResult, AnalyzeOptions, ContentItem } from "@/lib/types";
import { assertPublicUrl, BlockedUrlError } from "@/lib/url-utils";

// Vercel Function이 크롤링과 AI 호출을 처리할 수 있도록 최대 실행 시간을 늘린다.
export const maxDuration = 60;

// content-db.json은 정적 파일이므로 서버 프로세스 메모리에 한 번만 캐시한다.
let contentDbCache: ContentItem[] | null = null;

// API 에러 응답의 code 값을 한 곳에서 관리해 클라이언트 분기를 단순화한다.
type ApiErrorCode =
  | "INVALID_URL"
  | "BLOCKED_URL"
  | "ROBOTS_DISALLOWED"
  | "CRAWL_TIMEOUT"
  | "CRAWL_FAILED"
  | "PARSE_FAILED"
  | "AI_OVERLOADED"
  | "AI_FAILED"
  | "INVALID_REQUEST";

// 요청 본문은 외부 입력이므로 런타임에서 필요한 최소 형태만 검증한다.
interface AnalyzeRouteBody {
  url?: unknown;
  options?: unknown;
}

// 에러 응답 형식을 { error: { code, message } }로 통일한다.
function errorResponse(code: ApiErrorCode, message: string, status: number) {
  return NextResponse.json(
    {
      error: {
        code,
        message,
      },
    },
    { status },
  );
}

// 알 수 없는 에러 객체에서도 사용자에게 보일 수 있는 메시지를 안전하게 꺼낸다.
function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "알 수 없는 오류가 발생했습니다.";
}

// content-db.json을 서버 메모리 캐시에 적재한다.
async function loadContentDb(): Promise<ContentItem[]> {
  if (contentDbCache) {
    return contentDbCache;
  }

  const dbPath = path.join(process.cwd(), "data", "content-db.json");
  const raw = await readFile(dbPath, "utf8");
  contentDbCache = JSON.parse(raw) as ContentItem[];

  return contentDbCache;
}

// options는 선택 입력이므로 객체일 때만 문자열 필드를 골라 AnalyzeOptions로 정리한다.
function parseAnalyzeOptions(value: unknown): AnalyzeOptions {
  if (!value || typeof value !== "object") {
    return {};
  }

  const record = value as Record<string, unknown>;

  return {
    contentType: typeof record.contentType === "string" ? record.contentType : undefined,
    targetKeyword: typeof record.targetKeyword === "string" ? record.targetKeyword : undefined,
    targetPlatform: typeof record.targetPlatform === "string" ? record.targetPlatform : undefined,
  };
}

// Claude 응답에 저장 메타데이터를 덧붙여 AnalysisResult 형태로 완성한다.
function buildAnalysisResult(url: string, aiResponse: AIResponse): AnalysisResult {
  return {
    id: uuidv4(),
    url,
    analyzed_at: new Date().toISOString(),
    ...aiResponse,
  };
}

// Anthropic SDK 오류를 정식 API 상태 코드와 내부 code로 변환한다.
function handleAnalyzeError(error: unknown) {
  if (error instanceof APIError && error.status === 529) {
    return errorResponse("AI_OVERLOADED", getErrorMessage(error), 529);
  }

  return errorResponse("AI_FAILED", getErrorMessage(error), 500);
}

// URL 검증부터 크롤링, 파싱, 내부 링크 매칭, AI 분석까지 한 번에 수행하는 정식 분석 API다.
export async function POST(request: Request) {
  let body: AnalyzeRouteBody;

  try {
    body = (await request.json()) as AnalyzeRouteBody;
  } catch {
    return errorResponse("INVALID_REQUEST", "요청 본문은 JSON 형식이어야 합니다.", 400);
  }

  if (typeof body.url !== "string" || body.url.trim() === "") {
    return errorResponse("INVALID_URL", "url은 비어 있지 않은 문자열이어야 합니다.", 400);
  }

  const rawUrl = body.url.trim();
  const options = parseAnalyzeOptions(body.options);

  try {
    new URL(rawUrl);
  } catch {
    return errorResponse("INVALID_URL", "유효한 URL 형식이 아닙니다.", 400);
  }

  try {
    await assertPublicUrl(rawUrl);
  } catch (error) {
    if (error instanceof BlockedUrlError) {
      return errorResponse("BLOCKED_URL", error.message, 400);
    }

    return errorResponse("BLOCKED_URL", getErrorMessage(error), 400);
  }

  let html: string;
  let finalUrl: string;

  try {
    const crawled = await fetchHtml(rawUrl);
    html = crawled.html;
    finalUrl = crawled.finalUrl;
  } catch (error) {
    if (error instanceof CrawlerError) {
      if (error.code === "ROBOTS_DISALLOWED") {
        return errorResponse("ROBOTS_DISALLOWED", error.message, 403);
      }

      if (error.code === "CRAWL_TIMEOUT") {
        return errorResponse("CRAWL_TIMEOUT", error.message, 408);
      }

      if (error.code === "HTTP_ERROR" || error.code === "NON_HTML") {
        return errorResponse("CRAWL_FAILED", error.message, 422);
      }
    }

    return errorResponse("CRAWL_FAILED", getErrorMessage(error), 422);
  }

  let parsed;

  try {
    parsed = parseHtml(html, finalUrl);
  } catch (error) {
    return errorResponse("PARSE_FAILED", getErrorMessage(error), 422);
  }

  if (!parsed.bodyText.trim()) {
    return errorResponse("PARSE_FAILED", "본문 텍스트를 추출할 수 없습니다.", 422);
  }

  const contentDb = await loadContentDb();
  const candidates = findInternalLinkCandidates({
    bodyText: parsed.bodyText,
    targetUrl: parsed.url,
    existingInternalUrls: parsed.internalLinks.map((link) => link.href),
    contentDb,
    limit: 10,
  });

  try {
    const aiResponse = await analyzeWithClaude(parsed, candidates, options);
    const result = buildAnalysisResult(parsed.url, aiResponse);

    return NextResponse.json({ result });
  } catch (error) {
    return handleAnalyzeError(error);
  }
}
