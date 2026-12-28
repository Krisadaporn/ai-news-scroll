import type { CategoryId, DailyEdition, NewsItem } from "./types";

const VALID_CATEGORIES = new Set<string>([
  "all",
  "executive",
  "anthropic",
  "openai",
  "antigravity",
  "skills",
  "podcasts",
  "mcp",
  "community",
  "devops",
  "breaking",
  "pricing",
]);

const CATEGORY_LABELS: Record<string, string> = {
  all: "All Signals",
  executive: "Executive",
  anthropic: "Anthropic",
  openai: "OpenAI",
  antigravity: "Antigravity",
  skills: "Skills",
  podcasts: "Podcasts",
  mcp: "MCP & Hooks",
  community: "Community",
  devops: "DevOps",
  breaking: "Breaking",
  pricing: "Pricing",
};

export interface WidgetHeadline {
  id: string;
  title: string;
  product: string;
  category: CategoryId;
  priority: NewsItem["priority"];
  trust: NewsItem["trust"];
  date: string;
  duration?: string;
  summary: string;
  appUrl: string;
  sourceUrl: string;
}

export interface WidgetPayload {
  editionDate: string;
  generatedAt: string;
  sourceMode: DailyEdition["sourceMode"];
  category: string;
  categoryLabel: string;
  totalItems: number;
  p0Count: number;
  appUrl: string;
  items: WidgetHeadline[];
  latestPodcast: {
    id: string;
    title: string;
    product: string;
    duration?: string;
    appUrl: string;
  } | null;
}

function cleanOrigin(origin: string): string {
  return origin.replace(/\/+$/, "");
}

function compactSummary(text: string, maxLen = 128): string {
  const clean = String(text ?? "").replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;
  const slice = clean.slice(0, maxLen - 1);
  const lastSpace = slice.lastIndexOf(" ");
  return `${(lastSpace > 40 ? slice.slice(0, lastSpace) : slice).trim()}…`;
}

function itemAppUrl(origin: string, item: NewsItem): string {
  return `${origin}/?cat=${encodeURIComponent(item.category)}#card-${encodeURIComponent(item.id)}`;
}

export function normalizeCategory(raw?: string | null): string {
  const value = String(raw || "all").trim().toLowerCase();
  return VALID_CATEGORIES.has(value) ? value : "all";
}

export function buildWidgetPayload(
  edition: DailyEdition,
  origin: string,
  categoryParam?: string | null,
  limitParam?: string | null
): WidgetPayload {
  const baseOrigin = cleanOrigin(origin);
  const category = normalizeCategory(categoryParam);
  const parsedLimit = Number(limitParam || "6");
  const limit = Number.isFinite(parsedLimit) ? Math.max(1, Math.min(12, Math.floor(parsedLimit))) : 6;

  let filtered =
    category === "all"
      ? edition.items.filter((i) => i.category !== "executive")
      : edition.items.filter((i) => i.category === category);

  if (filtered.length === 0 && category === "all") {
    filtered = edition.items;
  }

  const items: WidgetHeadline[] = filtered.slice(0, limit).map((item) => ({
    id: item.id,
    title: item.title,
    product: item.product,
    category: item.category,
    priority: item.priority,
    trust: item.trust,
    date: item.date,
    ...(item.duration ? { duration: item.duration } : {}),
    summary: compactSummary(item.whatChanged, 128),
    appUrl: itemAppUrl(baseOrigin, item),
    sourceUrl: item.sources?.[0]?.url || itemAppUrl(baseOrigin, item),
  }));

  const podcast = edition.items.find((i) => i.category === "podcasts");

  return {
    editionDate: edition.editionDate,
    generatedAt: edition.generatedAt,
    sourceMode: edition.sourceMode,
    category,
    categoryLabel: CATEGORY_LABELS[category] || "All Signals",
    totalItems: filtered.length,
    p0Count: filtered.filter((i) => i.priority === "P0").length,
    appUrl: category === "all" ? `${baseOrigin}/` : `${baseOrigin}/?cat=${encodeURIComponent(category)}`,
    items,
    latestPodcast: podcast
      ? {
          id: podcast.id,
          title: podcast.title,
          product: podcast.product,
          ...(podcast.duration ? { duration: podcast.duration } : {}),
          appUrl: itemAppUrl(baseOrigin, podcast),
        }
      : null,
  };
}

function escapeXml(str: string): string {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function toRfc822(dateStr: string, fallbackIso: string): string {
  const parsed = Date.parse(dateStr);
  if (!Number.isNaN(parsed)) return new Date(parsed).toUTCString();
  const fallback = Date.parse(fallbackIso);
  return new Date(Number.isNaN(fallback) ? Date.now() : fallback).toUTCString();
}

export function buildRssXml(edition: DailyEdition, origin: string, categoryParam?: string | null): string {
  const baseOrigin = cleanOrigin(origin);
  const category = normalizeCategory(categoryParam);
  const feedUrl =
    category === "all" ? `${baseOrigin}/rss.xml` : `${baseOrigin}/rss.xml?category=${encodeURIComponent(category)}`;
  const channelLink =
    category === "all" ? `${baseOrigin}/` : `${baseOrigin}/?cat=${encodeURIComponent(category)}`;
  const channelTitle =
    category === "all"
      ? "AI Dev Signal — Daily 24h Developer News"
      : `AI Dev Signal — ${CATEGORY_LABELS[category] || category}`;

  let items =
    category === "all"
      ? edition.items.filter((i) => i.category !== "executive")
      : edition.items.filter((i) => i.category === category);
  if (items.length === 0) items = edition.items;

  const xmlItems = items
    .map((item) => {
      const link = item.sources?.[0]?.url || itemAppUrl(baseOrigin, item);
      const description = [
        `[${item.priority} | ${item.trust.toUpperCase()}] ${item.product}`,
        item.whatChanged,
        item.whyItMatters ? `Why it matters: ${item.whyItMatters}` : "",
        `Open in AI Dev Signal: ${itemAppUrl(baseOrigin, item)}`,
      ]
        .filter(Boolean)
        .join("\n\n");

      const enclosure = item.audioUrl
        ? `\n      <enclosure url="${escapeXml(item.audioUrl)}" type="audio/mpeg" length="0" />`
        : "";

      return `    <item>
      <title>${escapeXml(`[${item.priority}] ${item.title}`)}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="false">${escapeXml(`ai-dev-signal:${edition.editionDate}:${item.id}`)}</guid>
      <pubDate>${escapeXml(toRfc822(item.date, edition.generatedAt))}</pubDate>
      <category>${escapeXml(CATEGORY_LABELS[item.category] || item.category)}</category>
      <description>${escapeXml(description)}</description>${enclosure}
    </item>`;
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(channelTitle)}</title>
    <link>${escapeXml(channelLink)}</link>
    <description>${escapeXml("Daily auto-updating AI developer news covering Claude, OpenAI, Codex, Antigravity, MCP, Community Skills, Tech Podcasts, and DevOps.")}</description>
    <language>en-us</language>
    <lastBuildDate>${escapeXml(toRfc822(edition.generatedAt, edition.generatedAt))}</lastBuildDate>
    <atom:link href="${escapeXml(feedUrl)}" rel="self" type="application/rss+xml" />
${xmlItems}
  </channel>
</rss>
`;
}

export function buildScriptableCode(origin: string, widgetToken?: string): string {
  const baseOrigin = cleanOrigin(origin);
  const safeToken = (widgetToken || "").replace(/["\\\r\n]/g, "");
  return `// AI Dev Signal — iPhone Home Screen & Lock Screen Widget (Scriptable)
// Hosted by: ${baseOrigin}
//
// SETUP (1 minute):
// 1. Paste this script into the free "Scriptable" iOS app and name it "AI Dev Signal".
// 2. If your Worker is behind Cloudflare Zero Trust, paste your Service Token below
//    (Zero Trust -> Access -> Service Auth -> Service Tokens).
// 3. Long-press your iPhone Home Screen -> "+" -> Scriptable -> Small, Medium, or Large.
// 4. Tap the widget -> Script: "AI Dev Signal" -> When Interacting: "Open URL".
// 5. Optional Parameter: leave blank for All, or enter:
//    top5 | anthropic | openai | antigravity | podcasts | skills | devops | mcp | breaking | community | pricing

const BASE_URL = "${baseOrigin}";
const CF_ACCESS_CLIENT_ID = "";     // Optional: Cloudflare Zero Trust Service Token Client ID
const CF_ACCESS_CLIENT_SECRET = ""; // Optional: Cloudflare Zero Trust Service Token Client Secret
const WIDGET_TOKEN = "${safeToken}"; // Optional: Worker WIDGET_TOKEN (if using a Zero Trust Bypass path)
const CATEGORY = (args.widgetParameter || "all").trim().toLowerCase() || "all";
const FAMILY = config.widgetFamily || "medium";

const COLORS = {
  bgTop: Color.dynamic(new Color("#FAF9F6"), new Color("#11161C")),
  bgBottom: Color.dynamic(new Color("#F2F0EA"), new Color("#0B0F14")),
  card: Color.dynamic(new Color("#FFFFFF", 0.85), new Color("#19212B", 0.92)),
  text: Color.dynamic(new Color("#14191F"), new Color("#F3F6FA")),
  muted: Color.dynamic(new Color("#5A6572"), new Color("#93A1B2")),
  accent: Color.dynamic(new Color("#0D9488"), new Color("#2DD4BF")),
  divider: Color.dynamic(new Color("#E3E0D7"), new Color("#232E3B")),
  p0: Color.dynamic(new Color("#DC2626"), new Color("#F87171")),
  p1: Color.dynamic(new Color("#D97706"), new Color("#FBBF24")),
  p2: Color.dynamic(new Color("#0D9488"), new Color("#2DD4BF")),
  p3: Color.dynamic(new Color("#64748B"), new Color("#94A3B8")),
};

function priorityColor(priority) {
  if (priority === "P0") return COLORS.p0;
  if (priority === "P1") return COLORS.p1;
  if (priority === "P2") return COLORS.p2;
  return COLORS.p3;
}

async function fetchWidgetData() {
  const fm = FileManager.local();
  const safeCat = CATEGORY.replace(/[^a-z0-9_-]/g, "") || "all";
  const cachePath = fm.joinPath(fm.cacheDirectory(), "ai_dev_signal_" + safeCat + ".json");
  const limit = FAMILY === "large" ? 6 : FAMILY === "small" ? 2 : 3;
  const endpoint = BASE_URL + "/api/widget?category=" + encodeURIComponent(safeCat) + "&limit=" + limit;

  try {
    const req = new Request(endpoint);
    req.timeoutInterval = 12;
    const headers = {};
    if (CF_ACCESS_CLIENT_ID && CF_ACCESS_CLIENT_SECRET) {
      headers["CF-Access-Client-Id"] = CF_ACCESS_CLIENT_ID;
      headers["CF-Access-Client-Secret"] = CF_ACCESS_CLIENT_SECRET;
    }
    if (WIDGET_TOKEN) {
      headers["X-Widget-Token"] = WIDGET_TOKEN;
    }
    if (Object.keys(headers).length > 0) {
      req.headers = headers;
    }
    const data = await req.loadJSON();
    if (data && Array.isArray(data.items)) {
      fm.writeString(cachePath, JSON.stringify(data));
      return { data, offline: false };
    }
  } catch (e) {
    // Fall back to cached snapshot when offline
  }

  if (fm.fileExists(cachePath)) {
    try {
      return { data: JSON.parse(fm.readString(cachePath)), offline: true };
    } catch (e) {}
  }

  return {
    offline: true,
    data: {
      editionDate: "",
      categoryLabel: "AI Dev Signal",
      totalItems: 0,
      p0Count: 0,
      appUrl: BASE_URL + "/",
      items: [],
      latestPodcast: null,
    },
  };
}

function addHeader(w, data, offline, compact) {
  const row = w.addStack();
  row.layoutHorizontally();
  row.centerAlignContent();

  const badge = row.addStack();
  badge.backgroundColor = COLORS.accent;
  badge.cornerRadius = 4;
  badge.setPadding(2, 5, 2, 5);
  const badgeTxt = badge.addText("24H");
  badgeTxt.font = Font.boldMonospacedSystemFont(compact ? 9 : 10);
  badgeTxt.textColor = new Color("#091114");

  row.addSpacer(6);

  const titleTxt = row.addText(
    data.category === "all" || !data.category ? "AI Dev Signal" : "Signal · " + data.categoryLabel
  );
  titleTxt.font = Font.boldSystemFont(compact ? 11 : 13);
  titleTxt.textColor = COLORS.text;
  titleTxt.lineLimit = 1;

  row.addSpacer();

  if (!compact) {
    if (data.p0Count > 0) {
      const p0Pill = row.addStack();
      p0Pill.backgroundColor = new Color("#EF4444", 0.16);
      p0Pill.cornerRadius = 5;
      p0Pill.setPadding(2, 6, 2, 6);
      const p0Txt = p0Pill.addText(data.p0Count + " P0");
      p0Txt.font = Font.boldMonospacedSystemFont(9);
      p0Txt.textColor = COLORS.p0;
      row.addSpacer(5);
    }

    const meta = row.addText(
      (offline ? "Offline · " : "") + (data.editionDate ? data.editionDate.slice(5) : "") + " · " + data.totalItems
    );
    meta.font = Font.mediumMonospacedSystemFont(10);
    meta.textColor = COLORS.muted;
    meta.lineLimit = 1;
  }
}

function addHeadlineRow(parent, item, compact, showSummary) {
  const row = parent.addStack();
  row.layoutVertically();
  row.url = item.appUrl || BASE_URL;
  row.spacing = 2;

  const top = row.addStack();
  top.layoutHorizontally();
  top.centerAlignContent();
  top.spacing = 5;

  const pTxt = top.addText(item.priority || "P2");
  pTxt.font = Font.boldMonospacedSystemFont(compact ? 8 : 9);
  pTxt.textColor = priorityColor(item.priority);

  const prod = top.addText(item.product || item.category || "");
  prod.font = Font.mediumMonospacedSystemFont(compact ? 8 : 9);
  prod.textColor = COLORS.muted;
  prod.lineLimit = 1;

  if (item.duration && !compact) {
    top.addSpacer();
    const dur = top.addText(item.duration);
    dur.font = Font.mediumMonospacedSystemFont(8);
    dur.textColor = COLORS.accent;
  }

  const title = row.addText(item.title || "");
  title.font = Font.semiboldSystemFont(compact ? 11 : 12.5);
  title.textColor = COLORS.text;
  title.lineLimit = compact ? 2 : showSummary ? 2 : 1;

  if (showSummary && item.summary) {
    const sub = row.addText(item.summary);
    sub.font = Font.regularSystemFont(10.5);
    sub.textColor = COLORS.muted;
    sub.lineLimit = 1;
  }
}

function buildLockScreenWidget(data) {
  const w = new ListWidget();
  w.url = data.appUrl || BASE_URL;
  const top = data.items && data.items[0];
  if (FAMILY === "accessoryInline") {
    w.addText(top ? "24H: " + top.title : "AI Dev Signal");
    return w;
  }
  const head = w.addText("24H AI SIGNAL" + (data.p0Count ? " · " + data.p0Count + " P0" : ""));
  head.font = Font.boldMonospacedSystemFont(10);
  head.textOpacity = 0.75;
  w.addSpacer(2);
  const body = w.addText(top ? "[" + top.priority + "] " + top.title : "Tap to open daily updates");
  body.font = Font.semiboldSystemFont(12);
  body.lineLimit = 2;
  return w;
}

async function createWidget() {
  const { data, offline } = await fetchWidgetData();

  if (FAMILY === "accessoryRectangular" || FAMILY === "accessoryInline") {
    return buildLockScreenWidget(data);
  }

  const w = new ListWidget();
  const grad = new LinearGradient();
  grad.locations = [0, 1];
  grad.colors = [COLORS.bgTop, COLORS.bgBottom];
  w.backgroundGradient = grad;
  w.url = data.appUrl || BASE_URL;
  w.refreshAfterDate = new Date(Date.now() + 30 * 60 * 1000);

  const isSmall = FAMILY === "small";
  const isLarge = FAMILY === "large";
  w.setPadding(isSmall ? 12 : 14, isSmall ? 12 : 15, isSmall ? 11 : 13, isSmall ? 12 : 15);

  addHeader(w, data, offline, isSmall);
  w.addSpacer(isSmall ? 7 : 9);

  const maxRows = isSmall ? 2 : isLarge ? 5 : 3;
  const items = (data.items || []).slice(0, maxRows);

  if (items.length === 0) {
    w.addSpacer();
    const empty = w.addText("No updates cached yet. Tap to open AI Dev Signal.");
    empty.font = Font.mediumSystemFont(12);
    empty.textColor = COLORS.muted;
    w.addSpacer();
  } else {
    items.forEach((item, idx) => {
      addHeadlineRow(w, item, isSmall, isLarge && idx === 0);
      if (idx < items.length - 1) {
        w.addSpacer(isSmall ? 5 : 6);
        const line = w.addStack();
        line.backgroundColor = COLORS.divider;
        line.size = new Size(0, 0.75);
        w.addSpacer(isSmall ? 5 : 6);
      }
    });
  }

  w.addSpacer();

  if (isLarge && data.latestPodcast && data.category !== "podcasts") {
    const pod = w.addStack();
    pod.layoutHorizontally();
    pod.centerAlignContent();
    pod.backgroundColor = COLORS.card;
    pod.cornerRadius = 8;
    pod.setPadding(6, 8, 6, 8);
    pod.url = data.latestPodcast.appUrl;

    const podLabel = pod.addText("POD");
    podLabel.font = Font.boldMonospacedSystemFont(8.5);
    podLabel.textColor = COLORS.accent;
    pod.addSpacer(6);

    const podTitle = pod.addText(
      data.latestPodcast.product + ": " + data.latestPodcast.title
    );
    podTitle.font = Font.mediumSystemFont(10.5);
    podTitle.textColor = COLORS.text;
    podTitle.lineLimit = 1;
  } else if (isSmall) {
    const foot = w.addText(
      (data.p0Count > 0 ? data.p0Count + " P0 · " : "") + data.totalItems + " updates"
    );
    foot.font = Font.mediumMonospacedSystemFont(9);
    foot.textColor = COLORS.muted;
  }

  return w;
}

const widget = await createWidget();
if (config.runsInWidget) {
  Script.setWidget(widget);
} else {
  await widget.presentMedium();
}
Script.complete();
`;
}
