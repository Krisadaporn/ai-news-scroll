import type { Env } from "./types";

interface JwkKey extends JsonWebKey {
  kid?: string;
  alg?: string;
  use?: string;
}

interface JwksResponse {
  keys?: JwkKey[];
}

interface AccessJwtPayload {
  aud?: string | string[];
  iss?: string;
  exp?: number;
  nbf?: number;
  email?: string;
  common_name?: string;
  sub?: string;
}

export interface AccessVerificationResult {
  valid: boolean;
  email?: string;
  commonName?: string;
  reason?: string;
}

export interface RequestAuthResult {
  allowed: boolean;
  zeroTrustEnforced: boolean;
  accessIdentity?: string;
  viaWidgetToken?: boolean;
  viaAdminToken?: boolean;
  status?: number;
  reason?: string;
}

const WIDGET_TOKEN_PATHS = new Set([
  "/api/widget",
  "/rss.xml",
  "/api/rss.xml",
  "/data.json",
  "/api/mokris/data.json",
]);

const jwksCache = new Map<string, { fetchedAt: number; keys: JwkKey[] }>();
const JWKS_TTL_MS = 10 * 60 * 1000;

export function normalizeTeamDomain(raw?: string): string {
  if (!raw) return "";
  return raw
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/\/.*$/, "")
    .toLowerCase();
}

export function isZeroTrustConfigured(env: Env): boolean {
  return Boolean(normalizeTeamDomain(env.ACCESS_TEAM_DOMAIN) && env.ACCESS_AUD?.trim());
}

export function timingSafeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const ab = enc.encode(a);
  const bb = enc.encode(b);
  if (ab.length === 0 || ab.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < ab.length; i++) {
    diff |= ab[i] ^ bb[i];
  }
  return diff === 0;
}

function base64UrlToUint8Array(input: string): Uint8Array {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (input.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function decodeBase64UrlJson<T>(segment: string): T | null {
  try {
    const bytes = base64UrlToUint8Array(segment);
    return JSON.parse(new TextDecoder().decode(bytes)) as T;
  } catch {
    return null;
  }
}

function extractAccessJwt(request: Request): string {
  const headerToken = request.headers.get("Cf-Access-Jwt-Assertion");
  if (headerToken && headerToken.trim()) return headerToken.trim();

  const cookie = request.headers.get("Cookie") || "";
  const match = cookie.match(/(?:^|;\s*)CF_Authorization=([^;]+)/);
  return match ? decodeURIComponent(match[1]).trim() : "";
}

async function loadJwks(
  teamDomain: string,
  forceRefresh = false,
  customFetcher?: (url: string) => Promise<Response>
): Promise<JwkKey[]> {
  const cached = jwksCache.get(teamDomain);
  if (!forceRefresh && cached && Date.now() - cached.fetchedAt < JWKS_TTL_MS) {
    return cached.keys;
  }
  const url = `https://${teamDomain}/cdn-cgi/access/certs`;
  const res = await (customFetcher ? customFetcher(url) : fetch(url));
  if (!res.ok) {
    throw new Error(`Failed to fetch Cloudflare Access JWKS (HTTP ${res.status})`);
  }
  const data = (await res.json()) as JwksResponse;
  const keys = Array.isArray(data.keys) ? data.keys : [];
  jwksCache.set(teamDomain, { fetchedAt: Date.now(), keys });
  return keys;
}

export async function verifyCloudflareAccessJwt(
  token: string,
  env: Env,
  options?: { nowSec?: number; jwksKeys?: JwkKey[]; fetcher?: (url: string) => Promise<Response> }
): Promise<AccessVerificationResult> {
  const teamDomain = normalizeTeamDomain(env.ACCESS_TEAM_DOMAIN);
  const expectedAud = (env.ACCESS_AUD || "").trim();
  if (!teamDomain || !expectedAud) {
    return { valid: false, reason: "Zero Trust env vars not configured" };
  }
  if (!token) {
    return { valid: false, reason: "Missing Cloudflare Access JWT" };
  }

  const parts = token.split(".");
  if (parts.length !== 3) {
    return { valid: false, reason: "Malformed JWT" };
  }

  const [headerB64, payloadB64, sigB64] = parts;
  const header = decodeBase64UrlJson<{ alg?: string; kid?: string }>(headerB64);
  const payload = decodeBase64UrlJson<AccessJwtPayload>(payloadB64);
  if (!header || !payload) {
    return { valid: false, reason: "Invalid JWT encoding" };
  }
  if (header.alg !== "RS256") {
    return { valid: false, reason: `Unsupported JWT alg: ${header.alg || "none"}` };
  }

  const nowSec = options?.nowSec ?? Math.floor(Date.now() / 1000);
  if (typeof payload.exp !== "number" || payload.exp <= nowSec) {
    return { valid: false, reason: "Access JWT expired" };
  }
  if (typeof payload.nbf === "number" && payload.nbf > nowSec + 60) {
    return { valid: false, reason: "Access JWT not yet valid" };
  }

  const expectedIss = `https://${teamDomain}`;
  if (payload.iss !== expectedIss) {
    return { valid: false, reason: "Access JWT issuer mismatch" };
  }

  const audList = Array.isArray(payload.aud) ? payload.aud : payload.aud ? [payload.aud] : [];
  if (!audList.includes(expectedAud)) {
    return { valid: false, reason: "Access JWT audience mismatch" };
  }

  let keys: JwkKey[];
  try {
    keys = options?.jwksKeys ?? (await loadJwks(teamDomain, false, options?.fetcher));
    if (header.kid && !keys.some((k) => k.kid === header.kid) && !options?.jwksKeys) {
      // Key rotation refresh
      keys = await loadJwks(teamDomain, true, options?.fetcher);
    }
  } catch (err) {
    return { valid: false, reason: err instanceof Error ? err.message : "JWKS load error" };
  }

  const candidateKeys = header.kid ? keys.filter((k) => k.kid === header.kid) : keys;
  if (candidateKeys.length === 0) {
    return { valid: false, reason: "No matching Access signing key found" };
  }

  const signingInput = new TextEncoder().encode(`${headerB64}.${payloadB64}`);
  const signature = base64UrlToUint8Array(sigB64);

  for (const jwk of candidateKeys) {
    try {
      const cryptoKey = await crypto.subtle.importKey(
        "jwk",
        jwk,
        { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
        false,
        ["verify"]
      );
      const ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", cryptoKey, signature, signingInput);
      if (ok) {
        return {
          valid: true,
          email: payload.email,
          commonName: payload.common_name,
        };
      }
    } catch {
      // Try next candidate key
    }
  }

  return { valid: false, reason: "Invalid Access JWT signature" };
}

export function hasValidAdminToken(request: Request, env: Env): boolean {
  const expected = (env.ADMIN_TOKEN || "").trim();
  if (!expected) return false;
  const provided =
    request.headers.get("X-Admin-Token") ||
    request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "") ||
    "";
  return timingSafeEqual(provided.trim(), expected);
}

export function hasValidWidgetToken(request: Request, env: Env): boolean {
  const expected = (env.WIDGET_TOKEN || "").trim();
  if (!expected) return false;
  const url = new URL(request.url);
  const provided = url.searchParams.get("token") || request.headers.get("X-Widget-Token") || "";
  return timingSafeEqual(provided.trim(), expected);
}

export async function authorizeRequest(
  request: Request,
  env: Env,
  options?: { nowSec?: number; jwksKeys?: JwkKey[]; fetcher?: (url: string) => Promise<Response> }
): Promise<RequestAuthResult> {
  const url = new URL(request.url);
  const zeroTrustEnforced = isZeroTrustConfigured(env);
  const adminOk = hasValidAdminToken(request, env);
  const widgetPath = WIDGET_TOKEN_PATHS.has(url.pathname);
  const widgetTokenConfigured = Boolean(env.WIDGET_TOKEN?.trim());
  const widgetTokenOk = widgetPath && hasValidWidgetToken(request, env);

  if (!zeroTrustEnforced) {
    // Even without Zero Trust JWT vars, if WIDGET_TOKEN is explicitly configured, protect widget/RSS/data routes
    // unless caller has a valid widget token or same-origin browser request (for webapp's own /data.json fetch).
    const secFetchSite = request.headers.get("Sec-Fetch-Site") || "";
    const isSameOriginFetch = secFetchSite === "same-origin";
    if (widgetPath && widgetTokenConfigured && !widgetTokenOk && !adminOk && !isSameOriginFetch) {
      return {
        allowed: false,
        zeroTrustEnforced: false,
        status: 401,
        reason: "Unauthorized: valid ?token= or X-Widget-Token required.",
      };
    }
    return {
      allowed: true,
      zeroTrustEnforced: false,
      viaAdminToken: adminOk,
      viaWidgetToken: widgetTokenOk,
    };
  }

  // Read-only public headline feed for iOS Scriptable Home Screen widget (no tokens on phone required).
  // All other routes (/, /api/news, /data.json, /rss.xml, /api/health, /api/refresh*) remain behind Zero Trust.
  if (url.pathname === "/api/widget" && request.method === "GET") {
    return { allowed: true, zeroTrustEnforced: true, viaWidgetToken: true };
  }

  // Zero Trust IS configured: require verified Cloudflare Access JWT, OR valid WIDGET_TOKEN on widget/RSS/data paths,
  // OR valid ADMIN_TOKEN on API health/refresh endpoints (for CI smoke tests).
  if (widgetTokenOk) {
    return { allowed: true, zeroTrustEnforced: true, viaWidgetToken: true };
  }

  if (
    adminOk &&
    (url.pathname === "/api/health" ||
      url.pathname === "/api/refresh" ||
      url.pathname === "/api/mokris/refresh" ||
      url.pathname === "/api/widget" ||
      url.pathname === "/data.json" ||
      url.pathname === "/rss.xml" ||
      url.pathname === "/scriptable.js")
  ) {
    return { allowed: true, zeroTrustEnforced: true, viaAdminToken: true };
  }

  const jwt = extractAccessJwt(request);
  const verified = await verifyCloudflareAccessJwt(jwt, env, options);
  if (verified.valid) {
    return {
      allowed: true,
      zeroTrustEnforced: true,
      accessIdentity: verified.email || verified.commonName || "service-token",
    };
  }

  return {
    allowed: false,
    zeroTrustEnforced: true,
    status: 403,
    reason: `Cloudflare Zero Trust Access required (${verified.reason || "unauthenticated"}).`,
  };
}

export function resolveCorsOrigin(request: Request, env: Env): string {
  const configured = (env.ALLOWED_ORIGIN || "").trim();
  if (configured) return configured;
  if (isZeroTrustConfigured(env)) {
    return new URL(request.url).origin;
  }
  return "*";
}

export function withSecurityHeaders(response: Response, env: Env): Response {
  const headers = new Headers(response.headers);
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("X-Frame-Options", "DENY");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  if (isZeroTrustConfigured(env)) {
    headers.set("Cache-Control", "private, no-store");
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
