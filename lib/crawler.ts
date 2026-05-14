import { assertPublicUrl } from "@/lib/url-utils";

// API 라우트가 크롤링 실패 원인을 HTTP 상태로 안정적으로 매핑하기 위한 코드다.
export type CrawlerErrorCode =
  | "ROBOTS_DISALLOWED"
  | "CRAWL_TIMEOUT"
  | "HTTP_ERROR"
  | "NON_HTML"
  | "REDIRECT_ERROR";

// fetch 단계에서 발생한 오류를 구분 가능한 형태로 전달한다.
export class CrawlerError extends Error {
  constructor(
    public readonly code: CrawlerErrorCode,
    message: string,
    public readonly status?: number,
  ) {
    super(message);
    this.name = "CrawlerError";
  }
}

// fetch 기반 크롤러의 최대 리다이렉트 횟수를 제한해 순환 리다이렉트를 막는다.
const MAX_REDIRECTS = 5;

// 크롤링 타임아웃은 환경변수에서 읽되, 잘못된 값이면 AGENTS.md 기본값을 사용한다.
function getTimeoutMs(): number {
  const value = Number(process.env.CRAWL_TIMEOUT_MS ?? "12000");

  return Number.isFinite(value) && value > 0 ? value : 12000;
}

// 외부 사이트에 보낼 User-Agent는 환경변수로 조정할 수 있게 한다.
function getUserAgent(): string {
  return process.env.CRAWL_USER_AGENT ?? "GEOAnalyzerBot/1.0";
}

// AbortController로 fetch 타임아웃을 공통 적용한다.
async function fetchWithTimeout(url: string, init: RequestInit = {}): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), getTimeoutMs());

  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        "User-Agent": getUserAgent(),
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        ...init.headers,
      },
    });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new CrawlerError(
        "CRAWL_TIMEOUT",
        `크롤링 시간이 ${getTimeoutMs()}ms를 초과했습니다.`,
      );
    }

    throw error;
  } finally {
    clearTimeout(timer);
  }
}

// robots.txt의 User-agent: * 그룹에서 명백한 Disallow 경로만 간단히 검사한다.
async function assertRobotsAllowed(url: string): Promise<void> {
  const parsed = new URL(url);
  const robotsUrl = new URL("/robots.txt", parsed.origin).toString();

  let response: Response;

  try {
    response = await fetchWithTimeout(robotsUrl, { redirect: "follow" });
  } catch {
    // robots.txt 조회 실패는 명백한 차단이 아니므로 크롤링을 계속한다.
    return;
  }

  if (!response.ok) {
    return;
  }

  const body = await response.text();
  const disallowPaths = getWildcardDisallowPaths(body);
  const pathname = `${parsed.pathname}${parsed.search}`;
  const blockedPath = disallowPaths.find(
    (disallowPath) => disallowPath !== "" && pathname.startsWith(disallowPath),
  );

  if (blockedPath) {
    throw new CrawlerError(
      "ROBOTS_DISALLOWED",
      `robots.txt에서 '${blockedPath}' 경로 크롤링을 차단했습니다.`,
    );
  }
}

// robots.txt를 줄 단위로 읽어 User-agent: * 그룹에 속한 Disallow 값만 수집한다.
function getWildcardDisallowPaths(robotsText: string): string[] {
  const disallowPaths: string[] = [];
  let appliesToWildcard = false;

  for (const rawLine of robotsText.split(/\r?\n/u)) {
    const line = rawLine.split("#")[0].trim();

    if (!line) {
      appliesToWildcard = false;
      continue;
    }

    const separatorIndex = line.indexOf(":");

    if (separatorIndex === -1) {
      continue;
    }

    const key = line.slice(0, separatorIndex).trim().toLowerCase();
    const value = line.slice(separatorIndex + 1).trim();

    if (key === "user-agent") {
      appliesToWildcard = value === "*";
      continue;
    }

    if (appliesToWildcard && key === "disallow") {
      disallowPaths.push(value);
    }
  }

  return disallowPaths;
}

// 리다이렉트 Location을 절대 URL로 바꾸고 다음 요청 전에 SSRF 검사를 다시 수행한다.
function resolveRedirectUrl(response: Response, currentUrl: string): string | null {
  const location = response.headers.get("location");

  if (!location) {
    return null;
  }

  return new URL(location, currentUrl).toString();
}

// URL을 검증하고 robots.txt를 확인한 뒤 HTML과 최종 URL을 반환한다.
export async function fetchHtml(url: string): Promise<{ html: string; finalUrl: string }> {
  let currentUrl = url;

  for (let redirectCount = 0; redirectCount <= MAX_REDIRECTS; redirectCount += 1) {
    await assertPublicUrl(currentUrl);
    await assertRobotsAllowed(currentUrl);

    const response = await fetchWithTimeout(currentUrl, { redirect: "manual" });

    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const redirectUrl = resolveRedirectUrl(response, currentUrl);

      if (!redirectUrl) {
        throw new CrawlerError(
          "REDIRECT_ERROR",
          "리다이렉트 응답에 Location 헤더가 없습니다.",
          response.status,
        );
      }

      currentUrl = redirectUrl;
      continue;
    }

    if (!response.ok) {
      throw new CrawlerError(
        "HTTP_ERROR",
        `HTTP ${response.status} 응답으로 크롤링에 실패했습니다.`,
        response.status,
      );
    }

    const contentType = response.headers.get("content-type") ?? "";

    if (!contentType.toLowerCase().includes("text/html")) {
      throw new CrawlerError(
        "NON_HTML",
        `HTML 문서가 아닙니다. content-type: ${contentType || "unknown"}`,
      );
    }

    return {
      html: await response.text(),
      finalUrl: response.url || currentUrl,
    };
  }

  throw new CrawlerError("REDIRECT_ERROR", `리다이렉트가 ${MAX_REDIRECTS}회를 초과했습니다.`);
}
