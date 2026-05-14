import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

// SSRF 차단 시 API Route에서 그대로 사용자에게 전달할 수 있는 명확한 에러다.
export class BlockedUrlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BlockedUrlError";
  }
}

// URL 비교 기준을 하나로 통일하기 위해 쿼리스트링, 프래그먼트, trailing slash를 제거한다.
export function normalizeUrl(url: string): string {
  const parsed = new URL(url);
  const pathname =
    parsed.pathname === "/" ? "" : parsed.pathname.replace(/\/+$/u, "");

  return `${parsed.protocol.toLowerCase()}//${parsed.host.toLowerCase()}${pathname}`;
}

// 크롤링 대상 URL이 공개 HTTP(S) 주소인지 DNS 조회까지 수행해 검증한다.
export async function assertPublicUrl(url: string): Promise<void> {
  let parsed: URL;

  try {
    parsed = new URL(url);
  } catch {
    throw new BlockedUrlError("유효한 URL 형식이 아닙니다.");
  }

  if (!["http:", "https:"].includes(parsed.protocol)) {
    throw new BlockedUrlError("http 또는 https URL만 분석할 수 있습니다.");
  }

  const hostname = stripIpv6Brackets(parsed.hostname.toLowerCase());

  if (isBlockedHostname(hostname)) {
    throw new BlockedUrlError("localhost 또는 내부 호스트는 분석할 수 없습니다.");
  }

  const literalIpVersion = isIP(hostname);
  const addresses = literalIpVersion
    ? [{ address: hostname, family: literalIpVersion }]
    : await lookup(hostname, { all: true, verbatim: true });

  if (addresses.length === 0) {
    throw new BlockedUrlError("도메인의 IP 주소를 확인할 수 없습니다.");
  }

  for (const address of addresses) {
    if (isPrivateAddress(address.address)) {
      throw new BlockedUrlError(
        `공개 인터넷 주소가 아닌 IP(${address.address})로 연결되어 차단했습니다.`,
      );
    }
  }
}

// 내부 링크 판별을 위해 URL 두 개의 hostname이 같은지 비교한다.
export function isSameDomain(a: string, b: string): boolean {
  try {
    return (
      stripIpv6Brackets(new URL(a).hostname.toLowerCase()) ===
      stripIpv6Brackets(new URL(b).hostname.toLowerCase())
    );
  } catch {
    return false;
  }
}

// URL.hostname이 IPv6 리터럴에 붙일 수 있는 대괄호를 DNS/IP 검사 전에 제거한다.
function stripIpv6Brackets(hostname: string): string {
  return hostname.replace(/^\[/u, "").replace(/\]$/u, "");
}

// localhost 계열 이름은 DNS 조회 전에 빠르게 차단한다.
function isBlockedHostname(hostname: string): boolean {
  return (
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname === "metadata.google.internal"
  );
}

// IPv4와 IPv6의 사설, 루프백, 링크로컬, 메타데이터 주소 대역을 차단한다.
function isPrivateAddress(address: string): boolean {
  const ipv4 = toIpv4Octets(address);

  if (ipv4) {
    const [a, b] = ipv4;

    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 198 && (b === 18 || b === 19)) ||
      a >= 224
    );
  }

  const normalized = address.toLowerCase();

  return (
    normalized === "::1" ||
    normalized === "::" ||
    normalized.startsWith("fc") ||
    normalized.startsWith("fd") ||
    normalized.startsWith("fe8") ||
    normalized.startsWith("fe9") ||
    normalized.startsWith("fea") ||
    normalized.startsWith("feb")
  );
}

// IPv4 리터럴과 IPv4-mapped IPv6 주소를 동일한 사설망 검사 로직으로 처리한다.
function toIpv4Octets(address: string): number[] | null {
  const mappedPrefix = "::ffff:";
  const candidate = address.toLowerCase().startsWith(mappedPrefix)
    ? address.slice(mappedPrefix.length)
    : address;
  const parts = candidate.split(".");

  if (parts.length !== 4) {
    return null;
  }

  const octets = parts.map((part) => Number(part));

  if (
    octets.some(
      (octet, index) =>
        !Number.isInteger(octet) ||
        octet < 0 ||
        octet > 255 ||
        parts[index] === "",
    )
  ) {
    return null;
  }

  return octets;
}
