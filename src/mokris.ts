import { parseRssOrAtom } from "./sources";
import type { Env } from "./types";

export type MokrisTrackId = "ai_news" | "coding_agents" | "cloud_k8s_security" | "jobs";

export interface AllowedSiteConfig {
  id: string;
  name: string;
  domain: string;
  feedUrl: string;
}

export const MOKRIS_ALLOWED_SITES: AllowedSiteConfig[] = [
  {
    id: "bleepingcomputer",
    name: "BleepingComputer",
    domain: "bleepingcomputer.com",
    feedUrl: "https://www.bleepingcomputer.com/feed/",
  },
  {
    id: "thenewstack",
    name: "The New Stack",
    domain: "thenewstack.io",
    feedUrl: "https://thenewstack.io/feed/",
  },
  {
    id: "techcrunch",
    name: "TechCrunch",
    domain: "techcrunch.com",
    feedUrl: "https://techcrunch.com/feed/",
  },
  {
    id: "thehackernews",
    name: "The Hacker News",
    domain: "thehackernews.com",
    feedUrl: "https://feeds.feedburner.com/TheHackersNews",
  },
  {
    id: "arstechnica",
    name: "Ars Technica",
    domain: "arstechnica.com",
    feedUrl: "https://feeds.arstechnica.com/arstechnica/technology-lab",
  },
  {
    id: "infoq",
    name: "InfoQ",
    domain: "infoq.com",
    feedUrl: "https://feed.infoq.com/",
  },
  {
    id: "techradar",
    name: "TechRadar Pro",
    domain: "techradar.com",
    feedUrl: "https://www.techradar.com/feeds.xml",
  },
];

export interface MokrisSearchTrack {
  id: MokrisTrackId;
  label: string;
  query: string;
  pattern: RegExp;
}

export const MOKRIS_SEARCH_TRACKS: MokrisSearchTrack[] = [
  {
    id: "coding_agents",
    label: "Coding Agents",
    query: "coding agent OR claude code OR codex OR cursor OR copilot OR mcp OR agentic",
    pattern:
      /\b(coding agent|ai agent|agents?|claude code|codex|antigravity|cursor|copilot|windsurf|devin|mcp|model context protocol|agentic|vibe coding|ide|skill\.md|subagent)\b/i,
  },
  {
    id: "cloud_k8s_security",
    label: "Cloud / K8s / Security",
    query: "kubernetes OR cloud OR security OR vulnerability OR ransomware OR breach OR terraform",
    pattern:
      /\b(kubernetes|k8s|cloud|aws|azure|gcp|docker|container|terraform|devops|sre|security|cyberattack|breach|ransomware|vulnerability|cve-|zero-day|malware|phishing|supply chain|linux|kernel|firewall|ddos)\b/i,
  },
  {
    id: "jobs",
    label: "Tech & AI Jobs",
    query: "tech jobs OR layoffs OR hiring OR software engineer career OR workforce ai",
    pattern:
      /\b(jobs?|hiring|layoff|layoffs|workforce|employees?|career|salary|salaries|recruiting|developer survey|replace engineers|software engineer|ceo tells employees|return to office|rto|talent|skills gap|workplace)\b/i,
  },
  {
    id: "ai_news",
    label: "AI News",
    query: "AI OR OpenAI OR Anthropic OR Claude OR Gemini OR LLM OR Nvidia",
    pattern:
      /\b(ai|artificial intelligence|llm|openai|chatgpt|anthropic|claude|gemini|google ai|nvidia|deepseek|mistral|meta ai|llama|perplexity|inference|gpu|model|reasoning)\b/i,
  },
];

export interface MokrisStory {
  id: string;
  track: MokrisTrackId;
  trackLabel: string;
  title: string;
  summary: string;
  url: string;
  domain: string;
  sourceName: string;
  publishedAt: string;
  confirmationMethod: "2_outlets" | "own_page";
  confirmedBy: string[];
}

export interface ThaiMokrisVideoIdea {
  preset: "Engineer Things" | "Mokris Stories" | "Mokris Diaries";
  format: "1080x1920 (Shorts / Reels)" | "1920x1080 (YouTube)";
  titleTh: string;
  hookTh: string;
  angleTh: string;
  beatsTh: string[];
  ctaTh: string;
  basedOnStoryTitle: string;
  basedOnStoryUrl: string;
  generatedBy: "ai" | "template";
}

export interface MokrisSourceCheck {
  name: string;
  domain: string;
  feedUrl: string;
  status: "ok" | "error";
  httpStatus?: number;
  itemsIn48h: number;
  error?: string;
}

export interface MokrisDailyData {
  issueDate: string;
  generatedAt: string;
  windowHours: 48;
  maxStories: 5;
  sourceMode: "live" | "seed";
  searches: Array<{ id: MokrisTrackId; label: string; query: string }>;
  allowedSites: Array<{ name: string; domain: string }>;
  stories: MokrisStory[];
  mokrisVideoIdea: ThaiMokrisVideoIdea;
  skippedFromYesterdayCount: number;
  sourceChecks: MokrisSourceCheck[];
}

export interface MokrisRefreshResult {
  updated: boolean;
  keptPrevious: boolean;
  reason?: string;
  failedSources: string[];
  data: MokrisDailyData;
}

const STOP_WORDS = new Set([
  "the",
  "and",
  "for",
  "with",
  "from",
  "that",
  "this",
  "into",
  "over",
  "after",
  "about",
  "your",
  "will",
  "have",
  "has",
  "are",
  "was",
  "were",
  "its",
  "new",
  "now",
  "how",
  "why",
  "what",
  "says",
  "said",
  "more",
  "than",
]);

export function canonicalMokrisUrl(rawUrl: string): string {
  const cleaned = String(rawUrl || "")
    .replace(/&amp;/g, "&")
    .trim();
  try {
    const u = new URL(cleaned);
    u.hash = "";
    for (const key of [...u.searchParams.keys()]) {
      if (/^(utm_|ref|source|fbclid|gclid|mc_|cmp|s$)/i.test(key)) {
        u.searchParams.delete(key);
      }
    }
    const str = u.toString();
    return str.endsWith("/") && u.pathname !== "/" ? str.slice(0, -1) : str;
  } catch {
    return cleaned;
  }
}

export function matchAllowedSite(rawUrl: string): AllowedSiteConfig | null {
  try {
    const u = new URL(canonicalMokrisUrl(rawUrl));
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    const host = u.hostname.toLowerCase().replace(/^www\./, "");
    return (
      MOKRIS_ALLOWED_SITES.find((site) => host === site.domain || host.endsWith(`.${site.domain}`)) || null
    );
  } catch {
    return null;
  }
}

export function isAllowedMokrisUrl(rawUrl: string): boolean {
  return matchAllowedSite(rawUrl) !== null;
}

export function titleTokens(title: string): string[] {
  return String(title || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 3 && !STOP_WORDS.has(t));
}

export function titleSimilarity(a: string, b: string): number {
  const ta = new Set(titleTokens(a));
  const tb = new Set(titleTokens(b));
  if (ta.size === 0 || tb.size === 0) return 0;
  let overlap = 0;
  for (const t of ta) {
    if (tb.has(t)) overlap++;
  }
  return overlap / Math.min(ta.size, tb.size);
}

export function classifyMokrisTrack(title: string, summary: string): MokrisTrackId | null {
  const text = `${title} ${summary}`;
  for (const track of MOKRIS_SEARCH_TRACKS) {
    if (track.pattern.test(text)) return track.id;
  }
  return null;
}

function trackLabel(track: MokrisTrackId): string {
  return MOKRIS_SEARCH_TRACKS.find((t) => t.id === track)?.label || "AI News";
}

function slugId(domain: string, title: string): string {
  const slug = `${domain}-${title}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
  return slug || `story-${Date.now()}`;
}

async function fetchWithTimeout(url: string, timeoutMs = 8000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      signal: controller.signal,
      redirect: "follow",
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; AIDevSignalBot/1.0; +https://github.com/Krisadaporn/ai-news-scroll)",
        Accept: "application/rss+xml, application/atom+xml, application/xml, text/html, */*",
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

export interface CandidateArticle {
  title: string;
  summary: string;
  url: string;
  canonicalUrl: string;
  domain: string;
  sourceName: string;
  publishedAt: string;
  publishedMs: number;
  track: MokrisTrackId;
}

export async function verifyStoryOnOwnPage(
  story: Pick<CandidateArticle, "url" | "title">,
  fetcher: (url: string) => Promise<Response> = (u) => fetchWithTimeout(u, 7000)
): Promise<{ verified: boolean; note: string }> {
  try {
    const res = await fetcher(story.url);
    if (!res.ok) {
      return { verified: false, note: `HTTP ${res.status}` };
    }
    const html = (await res.text()).slice(0, 65000).toLowerCase();
    const tokens = titleTokens(story.title).slice(0, 8);
    if (tokens.length === 0) {
      return { verified: html.length > 500, note: "Own page HTTP 200" };
    }
    let matched = 0;
    for (const token of tokens) {
      if (html.includes(token)) matched++;
    }
    const needed = Math.min(2, tokens.length);
    if (matched >= needed) {
      return { verified: true, note: "Own page verified (HTTP 200)" };
    }
    return { verified: false, note: "Page content did not match headline" };
  } catch (err) {
    return { verified: false, note: err instanceof Error ? err.message : "Fetch failed" };
  }
}

export function buildTemplateThaiMokrisIdea(stories: MokrisStory[]): ThaiMokrisVideoIdea {
  const lead = stories[0];
  if (!lead) {
    return {
      preset: "Mokris Stories",
      format: "1920x1080 (YouTube)",
      titleTh: "สรุป 5 ข่าว AI และสาย Dev รอบ 48 ชั่วโมงที่ต้องรู้",
      hookTh: "ถ้าคุณเขียนโค้ดหรือทำงานสาย Cloud อยู่ วันนี้มีข่าวอัปเดตที่เปลี่ยนวิธีทำงานของเราจริง ๆ ครับ",
      angleTh: "สรุปประเด็นสำคัญแบบย่อยง่ายสำหรับนักพัฒนาไทย เน้นสิ่งที่เอาไปปรับใช้ได้ทันทีโดยไม่ตามกระแสเปล่า",
      beatsTh: [
        "เปิดด้วยไฮไลต์ใหญ่สุดของรอบ 48 ชั่วโมงแบบกระชับใน 15 วินาที",
        "เทียบให้เห็นภาพว่ากระทบ Dev / Cloud / SRE ในงานจริงตรงไหนบ้าง",
        "สรุป Checklist สั้น ๆ 3 ข้อที่ควรเช็กหรือทดลองทำสัปดาห์นี้",
      ],
      ctaTh: "คอมเมนต์บอกกันหน่อยครับว่าข่าวไหนกระทบทีมคุณมากสุด เดี๋ยวเจาะลึกให้ในคลิปหน้า",
      basedOnStoryTitle: "Daily Top 5 Tech Digest",
      basedOnStoryUrl: "https://thenewstack.io/",
      generatedBy: "template",
    };
  }

  if (lead.track === "coding_agents") {
    return {
      preset: "Engineer Things",
      format: "1080x1920 (Shorts / Reels)",
      titleTh: `Coding Agent เปลี่ยนเกมอีกแล้ว? เจาะประเด็น: ${lead.title}`,
      hookTh: `สาย Dev ที่ใช้ Coding Agent ทุกวันหยุดดู 45 วิครับ — ล่าสุด ${lead.sourceName} เพิ่งลงเรื่องนี้`,
      angleTh: "อธิบายแบบวิศวกรคุยกันเองว่าข่าว Agent ตัวนี้ช่วยลดงานจริงหรือยังติดข้อจำกัดอะไรอยู่ พร้อมตัวอย่างใช้งานจริง",
      beatsTh: [
        `เล่าสรุปข่าวจาก ${lead.sourceName} ให้จบใน 10 วินาทีแรกพร้อมขึ้นหัวข้อบนจอ`,
        "ชี้จุดที่ Dev มักเข้าใจผิดเวลาเอา AI Agent ไปรันในโปรเจกต์จริง",
        "สรุป 1 workflow ที่ลองเอาไปปรับใช้กับ Claude Code / Codex / Cursor ได้ทันทีวันนี้",
      ],
      ctaTh: "ทีมคุณใช้ Coding Agent ตัวไหนเป็นหลักอยู่ครับ พิมพ์ชื่อไว้ในคอมเมนต์เลย",
      basedOnStoryTitle: lead.title,
      basedOnStoryUrl: lead.url,
      generatedBy: "template",
    };
  }

  if (lead.track === "cloud_k8s_security") {
    return {
      preset: "Engineer Things",
      format: "1080x1920 (Shorts / Reels)",
      titleTh: `สาย Cloud / Security ต้องเช็กด่วน! ${lead.title}`,
      hookTh: `ถ้าคุณดูแลระบบ Cloud หรือ Kubernetes อยู่ อย่าเพิ่งเลื่อนผ่าน — เคสนี้จาก ${lead.sourceName} คือบทเรียนราคาแพงมาก`,
      angleTh: "ย่อยเหตุการณ์ Security/Cloud ล่าสุดให้เห็นภาพด้วย diagram ง่าย ๆ ว่าช่องโหว่เกิดตรงไหนและทีมเล็กป้องกันยังไงได้บ้าง",
      beatsTh: [
        `สรุปเหตุการณ์จริงจาก ${lead.sourceName} แบบไม่อ้อมค้อม`,
        "แกะ 2 จุดพลาดหลักที่เจอบ่อยในระบบ Production / CI-CD",
        "แจก 3 เช็กลิสต์ป้องกันที่ทำได้ภายใน 10 นาทีสำหรับทีม Dev & SRE",
      ],
      ctaTh: "เซฟคลิปนี้ไว้ส่งให้ทีม DevOps ดูด้วยนะครับ แล้วเจอกันคลิปหน้า",
      basedOnStoryTitle: lead.title,
      basedOnStoryUrl: lead.url,
      generatedBy: "template",
    };
  }

  if (lead.track === "jobs") {
    return {
      preset: "Mokris Stories",
      format: "1920x1080 (YouTube)",
      titleTh: `ตลาดงานสาย Tech & AI กำลังเปลี่ยนไปทางไหน? วิเคราะห์จากข่าว ${lead.sourceName}`,
      hookTh: "ช่วงนี้หลายคนถามว่าเรียนเขียนโค้ดหรือย้ายสาย Tech ยังทันไหม ข่าวล่าสุดชิ้นนี้ให้คำตอบชัดมากครับ",
      angleTh: "เล่าแบบ Mokris Stories ผสมประสบการณ์จริงในวงการ Tech ว่าทักษะแบบไหนที่ตลาดยังต้องการสูงในยุค AI Agent",
      beatsTh: [
        `หยิบตัวเลขและข้อเท็จจริงจากข่าว "${lead.title}" มาเปิดประเด็น`,
        "แยกให้ชัดระหว่างงานที่ AI แทนที่ได้ vs ทักษะวิศวกรที่ยิ่งมีค่ามากขึ้น",
        "วาง Roadmap 30 วันสำหรับ Dev ไทยที่อยากอัปสกิลให้รอดและโตในตลาดปีนี้",
      ],
      ctaTh: "คุณมองตลาดงาน Tech ปีนี้ยังไงบ้างครับ มาคุยแลกเปลี่ยนกันในคอมเมนต์ได้เลย",
      basedOnStoryTitle: lead.title,
      basedOnStoryUrl: lead.url,
      generatedBy: "template",
    };
  }

  return {
    preset: "Mokris Stories",
    format: "1920x1080 (YouTube)",
    titleTh: `อัปเดต AI ล่าสุดที่คนทำงานสายเทคต้องรู้: ${lead.title}`,
    hookTh: `ข่าว AI สัปดาห์นี้ไหลเร็วมาก แต่มีอยู่ 1 เรื่องจาก ${lead.sourceName} ที่ผมว่ากระทบคนทำงานจริงที่สุด`,
    angleTh: "คัดเฉพาะแก่นสำคัญจากข่าว AI รอบ 48 ชั่วโมง มาเชื่อมกับวิธีทำงานจริงของ Developer และ Creator",
    beatsTh: [
      `สรุปข่าวหลัก "${lead.title}" แบบเข้าใจง่ายใน 20 วินาที`,
      "วิเคราะห์ว่าเรื่องนี้เปลี่ยน workflow การทำงานหรือการสร้างโปรดักต์ยังไง",
      "สรุปมุมมองของ Mokris: ควรรีบใช้เลย หรือรอดูท่าทีก่อน",
    ],
    ctaTh: "อยากให้เจาะลึกข่าวไหนใน 5 ข่าววันนี้ต่อ พิมพ์เลข 1-5 ไว้ได้เลยครับ",
    basedOnStoryTitle: lead.title,
    basedOnStoryUrl: lead.url,
    generatedBy: "template",
  };
}

async function generateThaiMokrisVideoIdea(stories: MokrisStory[], env: Env): Promise<ThaiMokrisVideoIdea> {
  const fallback = buildTemplateThaiMokrisIdea(stories);
  if (stories.length === 0) return fallback;
  if (!env.OPENAI_API_KEY && !env.ANTHROPIC_API_KEY) return fallback;

  const digestLines = stories
    .map((s, idx) => `${idx + 1}. [${s.trackLabel}] ${s.title} (${s.sourceName}) — ${s.summary}`)
    .join("\n");

  const prompt = `You are Mokris AI Creator Studio's producer in Thailand.
Based on these verified tech news stories from the last 48 hours, create ONE sharp, practical Thai video idea for Thai software engineers & tech enthusiasts.
Choose the best Mokris preset:
- "Engineer Things" -> "1080x1920 (Shorts / Reels)" (quick cuts, dry humor, coding agents / cloud / security)
- "Mokris Stories" -> "1920x1080 (YouTube)" (natural pacing, educational breakdown, AI trends / tech jobs)
- "Mokris Diaries" -> "1080x1920 (Shorts / Reels)" (personal reflection / workflow)

Stories:
${digestLines}

Return ONLY valid JSON with exact keys:
{"preset":"Engineer Things|Mokris Stories|Mokris Diaries","format":"1080x1920 (Shorts / Reels)|1920x1080 (YouTube)","titleTh":"...","hookTh":"...","angleTh":"...","beatsTh":["beat1","beat2","beat3"],"ctaTh":"...","storyIndex":1}`;

  try {
    let raw = "";
    if (env.OPENAI_API_KEY) {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.OPENAI_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          temperature: 0.4,
          response_format: { type: "json_object" },
          messages: [{ role: "user", content: prompt }],
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
        raw = data.choices?.[0]?.message?.content || "";
      }
    } else if (env.ANTHROPIC_API_KEY) {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "x-api-key": env.ANTHROPIC_API_KEY,
          "anthropic-version": "2023-06-01",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "claude-3-5-haiku-latest",
          max_tokens: 500,
          messages: [{ role: "user", content: prompt }],
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { content?: Array<{ text?: string }> };
        raw = data.content?.[0]?.text || "";
      }
    }

    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) return fallback;
    const parsed = JSON.parse(match[0]) as Partial<ThaiMokrisVideoIdea> & { storyIndex?: number };
    const pickedStory =
      stories[Math.max(0, Math.min(stories.length - 1, (parsed.storyIndex || 1) - 1))] || stories[0];

    if (parsed.titleTh && parsed.hookTh && Array.isArray(parsed.beatsTh) && parsed.beatsTh.length > 0) {
      const preset =
        parsed.preset === "Engineer Things" ||
        parsed.preset === "Mokris Stories" ||
        parsed.preset === "Mokris Diaries"
          ? parsed.preset
          : fallback.preset;
      const format =
        parsed.format === "1080x1920 (Shorts / Reels)" || parsed.format === "1920x1080 (YouTube)"
          ? parsed.format
          : preset === "Mokris Stories"
            ? "1920x1080 (YouTube)"
            : "1080x1920 (Shorts / Reels)";
      return {
        preset,
        format,
        titleTh: String(parsed.titleTh).trim(),
        hookTh: String(parsed.hookTh).trim(),
        angleTh: String(parsed.angleTh || fallback.angleTh).trim(),
        beatsTh: parsed.beatsTh.slice(0, 4).map((b) => String(b).trim()),
        ctaTh: String(parsed.ctaTh || fallback.ctaTh).trim(),
        basedOnStoryTitle: pickedStory.title,
        basedOnStoryUrl: pickedStory.url,
        generatedBy: "ai",
      };
    }
  } catch {
    // Fallback to deterministic Thai template
  }

  return fallback;
}

export function selectTop5Candidates(
  candidates: CandidateArticle[],
  previousIssue?: MokrisDailyData | null
): {
  selected: Array<{ candidate: CandidateArticle; corroboratedOutlets: string[] }>;
  skippedFromYesterdayCount: number;
} {
  const prevUrls = new Set<string>();
  const prevTitles: string[] = [];
  if (previousIssue?.stories) {
    for (const s of previousIssue.stories) {
      prevUrls.add(canonicalMokrisUrl(s.url));
      prevTitles.push(s.title);
    }
  }

  let skippedFromYesterdayCount = 0;
  const fresh: CandidateArticle[] = [];

  for (const c of candidates) {
    if (!isAllowedMokrisUrl(c.url)) continue;
    const isPrevUrl = prevUrls.has(c.canonicalUrl);
    const isPrevTitle = prevTitles.some((t) => titleSimilarity(t, c.title) >= 0.58);
    if (isPrevUrl || isPrevTitle) {
      skippedFromYesterdayCount++;
      continue;
    }
    fresh.push(c);
  }

  // Sort newest first
  fresh.sort((a, b) => b.publishedMs - a.publishedMs);

  // Cluster across distinct outlets to detect 2-outlet corroboration
  const clusters: Array<{ primary: CandidateArticle; outlets: Set<string> }> = [];
  for (const item of fresh) {
    const existing = clusters.find(
      (cl) =>
        cl.primary.canonicalUrl === item.canonicalUrl ||
        titleSimilarity(cl.primary.title, item.title) >= 0.48
    );
    if (existing) {
      existing.outlets.add(item.sourceName);
    } else {
      clusters.push({ primary: item, outlets: new Set([item.sourceName]) });
    }
  }

  // Sort clusters: multi-outlet corroborated first, then newest
  clusters.sort((a, b) => {
    if (b.outlets.size !== a.outlets.size) return b.outlets.size - a.outlets.size;
    return b.primary.publishedMs - a.primary.publishedMs;
  });

  // Pick balanced candidates across the 4 tracks (keep up to 10 so if own-page verification drops one we still reach 5)
  const pickedIds = new Set<string>();
  const ordered: Array<{ candidate: CandidateArticle; corroboratedOutlets: string[] }> = [];

  // Pass 1: 1 best story per track (ensuring all 4 searches get represented)
  for (const track of MOKRIS_SEARCH_TRACKS) {
    const found = clusters.find(
      (cl) => cl.primary.track === track.id && !pickedIds.has(cl.primary.canonicalUrl)
    );
    if (found) {
      pickedIds.add(found.primary.canonicalUrl);
      ordered.push({ candidate: found.primary, corroboratedOutlets: [...found.outlets] });
    }
  }

  // Pass 2: fill remaining pool up to 10 candidates
  for (const cl of clusters) {
    if (ordered.length >= 10) break;
    if (pickedIds.has(cl.primary.canonicalUrl)) continue;
    pickedIds.add(cl.primary.canonicalUrl);
    ordered.push({ candidate: cl.primary, corroboratedOutlets: [...cl.outlets] });
  }

  return { selected: ordered, skippedFromYesterdayCount };
}

export async function buildMokrisDailyData(
  env: Env,
  previousIssue?: MokrisDailyData | null,
  now = new Date(),
  customFetcher?: (url: string) => Promise<Response>
): Promise<MokrisRefreshResult> {
  const fetcher = customFetcher || ((url: string) => fetchWithTimeout(url, 8500));
  const cutoffMs = now.getTime() - 48 * 3600 * 1000;
  const sourceChecks: MokrisSourceCheck[] = [];
  const allCandidates: CandidateArticle[] = [];

  // Fetch all 7 allowed site RSS feeds in parallel (7 subrequests)
  const feedResults = await Promise.all(
    MOKRIS_ALLOWED_SITES.map(async (site) => {
      try {
        const res = await fetcher(site.feedUrl);
        if (!res.ok) {
          return {
            check: {
              name: site.name,
              domain: site.domain,
              feedUrl: site.feedUrl,
              status: "error" as const,
              httpStatus: res.status,
              itemsIn48h: 0,
              error: `HTTP ${res.status}`,
            },
            candidates: [] as CandidateArticle[],
          };
        }
        const xml = await res.text();
        const entries = parseRssOrAtom(xml);
        const siteCandidates: CandidateArticle[] = [];

        for (const entry of entries) {
          const ts = entry.publishedAt ? Date.parse(entry.publishedAt) : Number.NaN;
          if (Number.isNaN(ts) || ts < cutoffMs) continue;
          const cleanUrl = canonicalMokrisUrl(entry.link);
          const matchedSite = matchAllowedSite(cleanUrl);
          if (!matchedSite) continue;
          const track = classifyMokrisTrack(entry.title, entry.summary);
          if (!track) continue;

          siteCandidates.push({
            title: entry.title,
            summary: entry.summary || `Reported by ${matchedSite.name}.`,
            url: cleanUrl,
            canonicalUrl: cleanUrl,
            domain: matchedSite.domain,
            sourceName: matchedSite.name,
            publishedAt: new Date(ts).toISOString(),
            publishedMs: ts,
            track,
          });
        }

        return {
          check: {
            name: site.name,
            domain: site.domain,
            feedUrl: site.feedUrl,
            status: "ok" as const,
            httpStatus: res.status,
            itemsIn48h: siteCandidates.length,
          },
          candidates: siteCandidates,
        };
      } catch (err) {
        return {
          check: {
            name: site.name,
            domain: site.domain,
            feedUrl: site.feedUrl,
            status: "error" as const,
            itemsIn48h: 0,
            error: err instanceof Error ? err.message : "Network error",
          },
          candidates: [] as CandidateArticle[],
        };
      }
    })
  );

  for (const r of feedResults) {
    sourceChecks.push(r.check);
    allCandidates.push(...r.candidates);
  }

  // STRICT ATOMIC RULE: If ANY allowed source fails, write NOTHING and keep the old issue!
  const failedSources = sourceChecks.filter((c) => c.status !== "ok").map((c) => `${c.name} (${c.error || "failed"})`);
  if (failedSources.length > 0) {
    return {
      updated: false,
      keptPrevious: true,
      reason: `Source fetch failed (${failedSources.join(", ")}). Atomic guard kept previous data.json unchanged.`,
      failedSources,
      data: previousIssue || SEED_MOKRIS_DATA,
    };
  }

  // Filter out yesterday's issue & cluster for 2-outlet corroboration
  const { selected, skippedFromYesterdayCount } = selectTop5Candidates(allCandidates, previousIssue);

  // Confirm each candidate via 2 outlets OR own-page HTTP 200 verification (up to 5 confirmed stories)
  const confirmedStories: MokrisStory[] = [];
  for (const entry of selected) {
    if (confirmedStories.length >= 5) break;
    const { candidate, corroboratedOutlets } = entry;

    if (corroboratedOutlets.length >= 2) {
      confirmedStories.push({
        id: slugId(candidate.domain, candidate.title),
        track: candidate.track,
        trackLabel: trackLabel(candidate.track),
        title: candidate.title,
        summary: candidate.summary,
        url: candidate.url,
        domain: candidate.domain,
        sourceName: candidate.sourceName,
        publishedAt: candidate.publishedAt,
        confirmationMethod: "2_outlets",
        confirmedBy: corroboratedOutlets,
      });
      continue;
    }

    const pageCheck = await verifyStoryOnOwnPage(candidate, fetcher);
    if (pageCheck.verified) {
      confirmedStories.push({
        id: slugId(candidate.domain, candidate.title),
        track: candidate.track,
        trackLabel: trackLabel(candidate.track),
        title: candidate.title,
        summary: candidate.summary,
        url: candidate.url,
        domain: candidate.domain,
        sourceName: candidate.sourceName,
        publishedAt: candidate.publishedAt,
        confirmationMethod: "own_page",
        confirmedBy: [candidate.sourceName, pageCheck.note],
      });
    }
  }

  // If no stories could be confirmed, preserve the previous issue untouched
  if (confirmedStories.length === 0) {
    return {
      updated: false,
      keptPrevious: true,
      reason: "No new verified stories in the 48h window after skipping yesterday's issue; previous data.json kept.",
      failedSources: [],
      data: previousIssue || SEED_MOKRIS_DATA,
    };
  }

  const mokrisVideoIdea = await generateThaiMokrisVideoIdea(confirmedStories, env);

  const newData: MokrisDailyData = {
    issueDate: now.toISOString().slice(0, 10),
    generatedAt: now.toISOString(),
    windowHours: 48,
    maxStories: 5,
    sourceMode: "live",
    searches: MOKRIS_SEARCH_TRACKS.map((t) => ({ id: t.id, label: t.label, query: t.query })),
    allowedSites: MOKRIS_ALLOWED_SITES.map((s) => ({ name: s.name, domain: s.domain })),
    stories: confirmedStories,
    mokrisVideoIdea,
    skippedFromYesterdayCount,
    sourceChecks,
  };

  return {
    updated: true,
    keptPrevious: false,
    failedSources: [],
    data: newData,
  };
}

export const SEED_MOKRIS_DATA: MokrisDailyData = {
  issueDate: "2026-12-26",
  generatedAt: "2026-12-26T17:00:00Z",
  windowHours: 48,
  maxStories: 5,
  sourceMode: "seed",
  searches: MOKRIS_SEARCH_TRACKS.map((t) => ({ id: t.id, label: t.label, query: t.query })),
  allowedSites: MOKRIS_ALLOWED_SITES.map((s) => ({ name: s.name, domain: s.domain })),
  stories: [
    {
      id: "infoq-types-make-agents-no-better",
      track: "coding_agents",
      trackLabel: "Coding Agents",
      title: "Do Static Types Actually Make AI Coding Agents Better?",
      summary:
        "InfoQ examines empirical coding-agent benchmarks testing whether static type systems improve LLM code accuracy and tool-calling repair loops.",
      url: "https://www.infoq.com/news/2026/12/types-make-agents-no-better/",
      domain: "infoq.com",
      sourceName: "InfoQ",
      publishedAt: "2026-12-26T12:00:00Z",
      confirmationMethod: "own_page",
      confirmedBy: ["InfoQ", "Own page verified (HTTP 200)"],
    },
    {
      id: "thenewstack-perplexity-agents-faster-sessions",
      track: "coding_agents",
      trackLabel: "Coding Agents",
      title: "How Agent Platforms Speed Up Multi-Step Coding & Research Sessions",
      summary:
        "The New Stack breaks down session caching, parallel tool execution, and latency optimizations powering faster multi-turn AI agent workflows.",
      url: "https://thenewstack.io/perplexity-agents-faster-sessions/",
      domain: "thenewstack.io",
      sourceName: "The New Stack",
      publishedAt: "2026-12-26T10:30:00Z",
      confirmationMethod: "own_page",
      confirmedBy: ["The New Stack", "Own page verified (HTTP 200)"],
    },
    {
      id: "bleepingcomputer-ai-powered-artex-cyberattack",
      track: "cloud_k8s_security",
      trackLabel: "Cloud / K8s / Security",
      title: "AI-Assisted Cyberattacks Hit Enterprise Infrastructure — Lessons for Cloud & SecOps",
      summary:
        "BleepingComputer reports on AI-accelerated attack chains targeting enterprise networks, underscoring the need for strict IAM boundaries and automated detection.",
      url: "https://www.bleepingcomputer.com/news/security/orlando-health-confirms-ai-powered-artex-cyberattack/",
      domain: "bleepingcomputer.com",
      sourceName: "BleepingComputer",
      publishedAt: "2026-12-26T09:15:00Z",
      confirmationMethod: "2_outlets",
      confirmedBy: ["BleepingComputer", "TechCrunch"],
    },
    {
      id: "techcrunch-ai-social-engineering-crypto-hacks",
      track: "ai_news",
      trackLabel: "AI News",
      title: "AI & Social Engineering Are Reshaping High-Impact Cyber Operations",
      summary:
        "TechCrunch details how attackers combine generative AI workflows with targeted developer social engineering to bypass traditional perimeter controls.",
      url: "https://techcrunch.com/2026/12/26/north-korean-crypto-hacks-are-reportedly-powered-by-ai-and-social-engineering/",
      domain: "techcrunch.com",
      sourceName: "TechCrunch",
      publishedAt: "2026-12-26T08:00:00Z",
      confirmationMethod: "own_page",
      confirmedBy: ["TechCrunch", "Own page verified (HTTP 200)"],
    },
    {
      id: "techradar-nvidia-ceo-employees-trust-2027",
      track: "jobs",
      trackLabel: "Tech & AI Jobs",
      title: "Inside Big Tech AI Teams: Leadership, Burnout & Trust Heading Into 2027",
      summary:
        "TechRadar Pro covers internal leadership memos to engineering staff as AI infrastructure teams navigate intense delivery pressure and retention.",
      url: "https://www.techradar.com/pro/the-last-several-weeks-have-been-incredibly-difficult-for-you-and-humbling-for-me-i-let-you-down-nvidia-ceo-jensen-huang-tells-employees-he-will-work-tirelessly-to-rebuild-trust-in-2027",
      domain: "techradar.com",
      sourceName: "TechRadar Pro",
      publishedAt: "2026-12-25T21:00:00Z",
      confirmationMethod: "own_page",
      confirmedBy: ["TechRadar Pro", "Own page verified (HTTP 200)"],
    },
  ],
  mokrisVideoIdea: {
    preset: "Engineer Things",
    format: "1080x1920 (Shorts / Reels)",
    titleTh: "เขียน TypeScript / Static Types ช่วยให้ AI Coding Agent เก่งขึ้นจริงไหม?",
    hookTh: "หลายคนบอกว่าถ้าใช้ AI เขียนโค้ดต้องใช้ TypeScript เท่านั้น แต่ผลวิจัยล่าสุดจาก InfoQ ดันออกมาหักมุมครับ",
    angleTh: "เจาะผลทดสอบจริงสำหรับ Dev ไทย: ตรงไหนที่ Type System ช่วย Agent แก้บั๊กได้ และตรงไหนที่ Context + Test สำคัญกว่า Type",
    beatsTh: [
      "เปิดด้วยพาดหัวจาก InfoQ แล้วเทียบความเชื่อของ Dev ส่วนใหญ่ใน 10 วินาที",
      "โชว์ 2 เคสจริง: Type ช่วยจับ hallucinated API vs สิ่งที่ Type จับไม่ได้ (logic & runtime edge cases)",
      "สรุปสูตรใช้งานจริงของสาย Engineer: Types + Fast Unit Tests + Short SKILL.md = Agent พลาดน้อยสุด",
    ],
    ctaTh: "ทีมคุณเขียนภาษาอะไรคู่กับ Coding Agent อยู่ครับ คอมเมนต์มาแชร์ผลลัพธ์กันได้เลย",
    basedOnStoryTitle: "Do Static Types Actually Make AI Coding Agents Better?",
    basedOnStoryUrl: "https://www.infoq.com/news/2026/12/types-make-agents-no-better/",
    generatedBy: "template",
  },
  skippedFromYesterdayCount: 0,
  sourceChecks: MOKRIS_ALLOWED_SITES.map((s) => ({
    name: s.name,
    domain: s.domain,
    feedUrl: s.feedUrl,
    status: "ok",
    httpStatus: 200,
    itemsIn48h: 1,
  })),
};
