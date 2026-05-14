import "server-only";

import Anthropic, { APIError } from "@anthropic-ai/sdk";
import type { Message } from "@anthropic-ai/sdk/resources/messages";
import type { AIResponse, AnalyzeOptions, ContentItem, ParsedPage } from "@/lib/types";
import { buildUserPrompt, SYSTEM_PROMPT } from "@/lib/prompts";

// Claude 호출에 사용할 기본 모델은 AGENTS.md 환경 변수 기본값과 맞춘다.
const DEFAULT_MODEL = "claude-sonnet-4-20250514";

// 529 과부하 응답은 한 번만 짧게 쉬고 재시도한다.
const RETRY_DELAY_MS = 3000;

// 토큰 실측과 실제 분석 호출이 같은 요청 모양을 쓰도록 공통 payload를 만든다.
function buildMessageParams(parsed: ParsedPage, candidates: ContentItem[], options: AnalyzeOptions) {
  return {
    model: process.env.ANTHROPIC_MODEL ?? DEFAULT_MODEL,
    max_tokens: 4096,
    system: SYSTEM_PROMPT,
    messages: [
      {
        role: "user" as const,
        content: buildUserPrompt(parsed, candidates, options),
      },
    ],
  };
}

// SDK 응답의 content block 중 text block만 이어 붙여 JSON 추출 대상으로 만든다.
function getResponseText(response: Message): string {
  return response.content
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("\n")
    .trim();
}

// 모델 응답에서 순수 JSON 또는 코드펜스 주변 텍스트가 섞인 JSON 객체를 추출한다.
export function extractJsonText(responseText: string): string {
  const trimmed = responseText.trim();
  const matched = trimmed.match(/\{[\s\S]*\}/u);

  if (!matched) {
    throw new Error("Claude 응답에서 JSON 객체를 찾을 수 없습니다.");
  }

  return matched[0];
}

// JSON 파싱 실패 시 원인과 일부 응답을 함께 남겨 디버깅 가능하게 한다.
function parseAIResponse(responseText: string): AIResponse {
  const jsonText = extractJsonText(responseText);

  try {
    return JSON.parse(jsonText) as AIResponse;
  } catch (error) {
    const reason = error instanceof Error ? error.message : "알 수 없는 JSON 파싱 오류";

    throw new Error(`Claude 응답 JSON 파싱에 실패했습니다: ${reason}`);
  }
}

// API key 누락은 SDK 내부 오류보다 먼저 명확한 메시지로 차단한다.
function createAnthropicClient(): Anthropic {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error("ANTHROPIC_API_KEY 환경 변수가 설정되어 있지 않습니다.");
  }

  return new Anthropic({
    apiKey: process.env.ANTHROPIC_API_KEY,
  });
}

// 529 상태인지 안전하게 판별해 재시도 조건을 제한한다.
function isOverloadedError(error: unknown): boolean {
  return error instanceof APIError && error.status === 529;
}

// 재시도 전 대기 시간을 명시적으로 둔다.
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

// Claude Messages API를 호출해 GEO 분석 JSON을 반환한다.
export async function analyzeWithClaude(
  parsed: ParsedPage,
  candidates: ContentItem[],
  options: AnalyzeOptions = {},
): Promise<AIResponse> {
  const client = createAnthropicClient();
  const params = buildMessageParams(parsed, candidates, options);

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await client.messages.create(params);

      console.log("Anthropic token usage:", response.usage);

      return parseAIResponse(getResponseText(response));
    } catch (error) {
      if (attempt === 0 && isOverloadedError(error)) {
        console.warn("Anthropic 529 응답 수신: 3초 후 1회 재시도합니다.");
        await sleep(RETRY_DELAY_MS);
        continue;
      }

      throw error;
    }
  }

  throw new Error("Claude 분석 호출 재시도 후에도 응답을 받지 못했습니다.");
}

// System prompt 토큰 실측은 빈 ParsedPage와 빈 후보 목록으로 Messages Token Count API를 호출한다.
export async function measureEmptyPromptTokens(): Promise<number> {
  const client = createAnthropicClient();
  const params = buildMessageParams(createEmptyParsedPage(), [], {});
  const result = await client.messages.countTokens({
    model: params.model,
    system: params.system,
    messages: params.messages,
  });

  console.log(`빈 입력 기준 prompt 토큰 수: ${result.input_tokens}`);

  return result.input_tokens;
}

// 토큰 실측용 빈 ParsedPage를 만들어 실제 User Prompt 형식을 그대로 유지한다.
function createEmptyParsedPage(): ParsedPage {
  return {
    url: "",
    title: "",
    metaDescription: "",
    h1: [],
    h2: [],
    h3: [],
    images: [],
    jsonLdSchemas: [],
    bodyText: "",
    internalLinks: [],
    externalLinks: [],
    datePublished: "",
    dateModified: "",
  };
}
