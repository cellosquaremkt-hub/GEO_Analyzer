import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as XLSX from "xlsx";
import type { ContentCategory, ContentItem } from "../lib/types";

// 로컬 변환 스크립트는 프로젝트 루트를 기준으로 입력 XLSX와 출력 JSON 위치를 고정한다.
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, "..");
const inputPath = path.join(projectRoot, "첼로스퀘어_콘텐츠목록_완성본.xlsx");
const outputPath = path.join(projectRoot, "data", "content-db.json");
const sheetName = "콘텐츠목록_상위100";

// 원본 XLSX의 카테고리 값이 조금 달라도 앱에서 쓰는 세 가지 값으로 정규화한다.
const categoryMap: Record<string, ContentCategory> = {
  "물류 용어집": "물류 용어집",
  "이커머스 트렌드": "이커머스 트렌드",
  "전문가 컬럼": "전문가 컬럼",
};

// 헤더가 없거나 깨진 경우에도 처리할 수 있도록 기본 컬럼 순서를 둔다.
const fallbackColumns = [
  "no",
  "category",
  "title",
  "url",
  "views",
  "published",
  "summary",
  "keywords",
  "related_internal_urls",
] as const;

// 쉼표로 관리되는 키워드와 관련 URL 셀을 배열로 바꾸고 빈 값을 제거한다.
function splitList(value: unknown): string[] {
  return String(value ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

// 숫자 셀과 문자열 숫자를 모두 안전하게 number로 변환한다.
function toNumber(value: unknown): number {
  const parsed = Number(String(value ?? "").replaceAll(",", "").trim());

  return Number.isFinite(parsed) ? parsed : 0;
}

// 날짜 셀은 XLSX 숫자 날짜와 일반 문자열 날짜를 모두 JSON에 저장 가능한 문자열로 맞춘다.
function toDateString(value: unknown): string {
  if (typeof value === "number") {
    const parsed = XLSX.SSF.parse_date_code(value);

    if (parsed) {
      return `${parsed.y}-${String(parsed.m).padStart(2, "0")}-${String(parsed.d).padStart(2, "0")}`;
    }
  }

  return String(value ?? "").trim();
}

// 여러 이름으로 들어올 수 있는 헤더를 내부 필드명으로 매핑한다.
function normalizeHeader(header: unknown): string {
  const value = String(header ?? "").replace(/\s+/g, "").toLowerCase();
  const headerMap: Record<string, string> = {
    no: "no",
    번호: "no",
    카테고리: "category",
    분류: "category",
    title: "title",
    제목: "title",
    url: "url",
    링크: "url",
    조회수: "views",
    views: "views",
    발행일: "published",
    published: "published",
    요약: "summary",
    summary: "summary",
    키워드: "keywords",
    keywords: "keywords",
    관련url: "related_internal_urls",
    관련내부url: "related_internal_urls",
    related_internal_urls: "related_internal_urls",
  };

  return headerMap[value] ?? value;
}

// 헤더 행처럼 보이는지 판단해 원본의 앞 2행 제거 이후 구조를 유연하게 처리한다.
function looksLikeHeader(row: unknown[]): boolean {
  return row
    .map(normalizeHeader)
    .some((header) => ["url", "title", "keywords", "summary"].includes(header));
}

// 한 행 객체를 ContentItem 스키마로 변환하고 필수 값이 없으면 null로 제외한다.
function toContentItem(row: Record<string, unknown>, index: number): ContentItem | null {
  const keywords = splitList(row.keywords);
  const relatedUrls = splitList(row.related_internal_urls);
  const category = categoryMap[String(row.category ?? "").trim()];
  const url = String(row.url ?? "").trim();
  const title = String(row.title ?? "").trim();
  const summary = String(row.summary ?? "").trim();

  if (!url || !title || !summary || keywords.length === 0) {
    return null;
  }

  return {
    no: toNumber(row.no) || index + 1,
    url,
    category: category ?? "전문가 컬럼",
    title,
    views: toNumber(row.views),
    published: toDateString(row.published),
    summary,
    keywords,
    related_internal_urls: relatedUrls,
  };
}

// XLSX의 2행 헤더 영역을 건너뛴 뒤, 헤더 유무에 맞춰 행 데이터를 객체로 바꾼다.
function rowsToObjects(rows: unknown[][]): Record<string, unknown>[] {
  const meaningfulRows = rows.filter((row) =>
    row.some((cell) => String(cell ?? "").trim() !== ""),
  );

  if (meaningfulRows.length === 0) {
    return [];
  }

  if (looksLikeHeader(meaningfulRows[0])) {
    const headers = meaningfulRows[0].map(normalizeHeader);

    return meaningfulRows.slice(1).map((row) =>
      Object.fromEntries(headers.map((header, index) => [header, row[index]])),
    );
  }

  return meaningfulRows.map((row) =>
    Object.fromEntries(fallbackColumns.map((column, index) => [column, row[index]])),
  );
}

// 변환 스크립트의 진입점이며, 결과 JSON만 레포에 커밋하는 운영 방식을 따른다.
async function main() {
  const workbook = XLSX.readFile(inputPath);
  const worksheet = workbook.Sheets[sheetName];

  if (!worksheet) {
    throw new Error(`시트 '${sheetName}'을 찾을 수 없습니다.`);
  }

  const rows = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
    header: 1,
    defval: "",
    blankrows: false,
    range: 2,
  });
  const contentItems = rowsToObjects(rows)
    .map(toContentItem)
    .filter((item): item is ContentItem => item !== null);

  await mkdir(path.dirname(outputPath), { recursive: true });
  await writeFile(outputPath, `${JSON.stringify(contentItems, null, 2)}\n`, "utf8");

  console.log(`content-db.json 변환 완료: ${contentItems.length}건`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
