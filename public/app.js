const CATEGORIES = [
  { id: "all", label: "All Updates" },
  { id: "executive", label: "Executive Summary" },
  { id: "anthropic", label: "Official Anthropic" },
  { id: "openai", label: "Official OpenAI" },
  { id: "antigravity", label: "Antigravity & Google" },
  { id: "skills", label: "Community Skills" },
  { id: "mcp", label: "MCP / Plugins / Hooks" },
  { id: "podcasts", label: "Tech Era Podcasts" },
  { id: "community", label: "Community & Tools" },
  { id: "pricing", label: "Pricing & Limits" },
  { id: "breaking", label: "Breaking & Issues" },
  { id: "devops", label: "DevOps Spotlight" },
];

const STORAGE_SAVED = "ai_dev_signal_saved_v1";
const STORAGE_READ = "ai_dev_signal_read_v1";
const STORAGE_THEME = "ai_dev_signal_theme_v1";

const state = {
  edition: null,
  editionsList: [],
  selectedDate: "",
  mode: "scroll", // "scroll" | "briefing"
  category: "all",
  trust: "all",
  priority: "all",
  query: "",
  savedOnly: false,
  saved: new Set(JSON.parse(localStorage.getItem(STORAGE_SAVED) || "[]")),
  read: new Set(JSON.parse(localStorage.getItem(STORAGE_READ) || "[]")),
  activeIndex: 0,
};

const $ = (id) => document.getElementById(id);
let observer = null;

function initTheme() {
  const saved = localStorage.getItem(STORAGE_THEME);
  const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  const theme = saved || (prefersDark ? "dark" : "light");
  document.documentElement.setAttribute("data-theme", theme);
}

function toggleTheme() {
  const current = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
  const next = current === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", next);
  localStorage.setItem(STORAGE_THEME, next);
  showToast(`Switched to ${next} theme`);
}

function persistState() {
  localStorage.setItem(STORAGE_SAVED, JSON.stringify([...state.saved]));
  localStorage.setItem(STORAGE_READ, JSON.stringify([...state.read]));
}

function showToast(msg) {
  const el = $("toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => el.classList.remove("show"), 2000);
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function trustLabel(t) {
  return { official: "Official", community: "Community", experimental: "Experimental", unverified: "Unverified" }[t] || t;
}

function priorityLabel(p) {
  return { P0: "P0 Critical", P1: "P1 High", P2: "P2 Medium", P3: "P3 Watch" }[p] || p;
}

function formatWindow(startIso, endIso) {
  try {
    const fmt = (iso) =>
      new Date(iso).toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZoneName: "short",
      });
    return `${fmt(startIso)} → ${fmt(endIso)}`;
  } catch {
    return `${startIso} → ${endIso}`;
  }
}

function getFilteredItems() {
  if (!state.edition) return [];
  const q = state.query.trim().toLowerCase();
  return state.edition.items.filter((item) => {
    if (state.category !== "all" && item.category !== state.category) return false;
    if (state.trust !== "all" && item.trust !== state.trust) return false;
    if (state.priority !== "all" && item.priority !== state.priority) return false;
    if (state.savedOnly && !state.saved.has(item.id)) return false;
    if (q) {
      const hay = [
        item.title,
        item.product,
        item.whatChanged,
        item.whyItMatters,
        item.howToUse,
        item.commands,
        (item.tags || []).join(" "),
      ]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function renderEditionSelector() {
  const sel = $("edition-select");
  if (!state.editionsList.length) {
    sel.innerHTML = `<option value="">Latest Edition</option>`;
    return;
  }
  sel.innerHTML = state.editionsList
    .map((ed, idx) => {
      const label = `${ed.editionDate}${idx === 0 ? " (Latest)" : ""} · ${ed.totalItems} items`;
      const selected = state.selectedDate === ed.editionDate ? "selected" : "";
      return `<option value="${escapeHtml(ed.editionDate)}" ${selected}>${escapeHtml(label)}</option>`;
    })
    .join("");
}

function renderHighlights() {
  const ed = state.edition;
  if (!ed) return;
  $("edition-subtitle").textContent = `Window: ${formatWindow(ed.windowStart, ed.windowEnd)} · ${ed.cronSchedule}`;
  $("meta-source-mode").textContent = ed.sourceMode === "live" ? (ed.aiEnriched ? "LIVE + AI" : "LIVE FEED") : "SEEDED 24H";
  $("cron-badge").textContent = ed.cronSchedule;
  $("hl-releases").textContent = ed.highlights.topReleases;
  $("hl-devops").textContent = ed.highlights.securityDevOpsAlert;
  $("hl-deadlines").innerHTML = (ed.highlights.urgentDeadlines || [])
    .map((d) => `<li>${escapeHtml(d)}</li>`)
    .join("");
}

function renderCategories() {
  const items = state.edition?.items || [];
  const skillsCount = (state.edition?.communitySkills || []).length;
  const strip = $("category-strip");
  strip.innerHTML = CATEGORIES.map((cat) => {
    const liveCount = cat.id === "all" ? items.length : items.filter((i) => i.category === cat.id).length;
    const displayCount = cat.id === "skills" ? liveCount + skillsCount : liveCount;
    const active = state.category === cat.id ? "active" : "";
    return `<button data-cat="${cat.id}" class="pill-btn ${active}">${escapeHtml(cat.label)} (${displayCount})</button>`;
  }).join("");

  strip.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.category = btn.dataset.cat;
      state.activeIndex = 0;
      render();
    });
  });
}

function renderAudit() {
  const ed = state.edition;
  if (!ed) return;
  $("audit-summary-pill").textContent = `${ed.stats.sourcesSucceeded}/${ed.stats.sourcesChecked} sources reachable`;
  $("audit-subtitle").textContent = `Edition ${ed.editionDate} · Generated ${new Date(ed.generatedAt).toLocaleString()}`;

  const quietEl = $("quiet-areas-list");
  quietEl.innerHTML = ed.quietAreas.length
    ? ed.quietAreas.map((q) => `<li>${escapeHtml(q)}</li>`).join("")
    : `<li>All monitored engineering categories had verified updates in this 24-hour window.</li>`;

  const srcEl = $("source-audit-list");
  srcEl.innerHTML = (ed.sourceAudit || [])
    .map((s) => {
      const cls = `source-status-${s.status}`;
      const badge = s.status === "ok" ? `OK (${s.itemsFound})` : s.status.toUpperCase();
      return `
        <li class="source-row">
          <div>
            <a href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(s.name)}</a>
            ${s.note ? `<div class="subtitle">${escapeHtml(s.note)}</div>` : ""}
          </div>
          <span class="mono-stat ${cls}">${escapeHtml(badge)}</span>
        </li>
      `;
    })
    .join("");
}

function renderScrollCard(item, idx, total) {
  const isSaved = state.saved.has(item.id);
  const isRead = state.read.has(item.id);
  const num = String(idx + 1).padStart(2, "0");

  const audioHtml = item.audioUrl
    ? `
      <div class="audio-wrap">
        <div class="audio-head">
          <span class="card-label">Listen Inline${item.duration ? ` · ${escapeHtml(item.duration)}` : ""}</span>
          <a href="${escapeHtml(item.audioUrl)}" target="_blank" rel="noopener noreferrer" class="link-btn">Direct MP3 ↗</a>
        </div>
        <audio controls preload="none" class="audio-player" src="${escapeHtml(item.audioUrl)}">
          Your browser does not support inline audio playback.
        </audio>
      </div>
    `
    : "";

  const cmdHtml = item.commands
    ? `
      <div class="cmd-wrap">
        <div class="cmd-head">
          <span class="card-label">Verified Command / Snippet</span>
          <button data-copy-cmd="${item.id}" class="link-btn">Copy</button>
        </div>
        <pre class="cmd-pre">${escapeHtml(item.commands)}</pre>
      </div>
    `
    : "";

  const sourcesHtml = (item.sources || [])
    .map(
      (s) =>
        `<a href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer" class="source-chip">${escapeHtml(s.label)} ↗</a>`
    )
    .join("");

  return `
    <article id="card-${escapeHtml(item.id)}" data-index="${idx}" data-id="${escapeHtml(item.id)}" class="snap-card ${isRead ? "is-read" : ""}">
      <div class="card-meta">
        <div class="badge-group">
          <span class="mono-stat">${num}/${String(total).padStart(2, "0")}</span>
          <span class="badge badge-${item.priority.toLowerCase()}">${priorityLabel(item.priority)}</span>
          <span class="badge badge-${item.trust}">${trustLabel(item.trust)}</span>
          <span class="mono-tag">${escapeHtml(item.product)}</span>
          ${item.duration ? `<span class="mono-tag">⏱ ${escapeHtml(item.duration)}</span>` : ""}
        </div>
        <span class="mono-stat">${escapeHtml(item.date)}</span>
      </div>

      <h2 class="card-title">${escapeHtml(item.title)}</h2>

      <div class="card-section">
        <div class="card-label">${item.category === "podcasts" ? "Episode Summary" : "What Changed"}</div>
        <p class="card-prose">${escapeHtml(item.whatChanged)}</p>
      </div>

      <div class="why-box">
        <div class="card-label">Why It Matters</div>
        <p class="card-prose">${escapeHtml(item.whyItMatters)}</p>
      </div>

      ${audioHtml}
      ${cmdHtml}

      <div class="specs-grid">
        <div class="spec-cell">
          <div class="spec-cell-title">How to Enable / Use</div>
          <p>${escapeHtml(item.howToUse)}</p>
        </div>
        <div class="spec-cell">
          <div class="spec-cell-title">Availability</div>
          <p>${escapeHtml(item.availability)}</p>
        </div>
        <div class="spec-cell">
          <div class="spec-cell-title">Prerequisites</div>
          <p>${escapeHtml(item.prerequisites)}</p>
        </div>
      </div>

      <div class="card-footer">
        <div class="source-links">${sourcesHtml}</div>
        <div class="card-actions">
          <button data-action="save" data-id="${escapeHtml(item.id)}" class="pill-btn ${isSaved ? "active" : ""}">
            ${isSaved ? "★ Saved" : "☆ Save"}
          </button>
          <button data-action="read" data-id="${escapeHtml(item.id)}" class="pill-btn ${isRead ? "active" : ""}">
            ${isRead ? "✓ Read" : "Mark Read"}
          </button>
          <button data-action="copy-md" data-id="${escapeHtml(item.id)}" class="pill-btn">Copy MD</button>
        </div>
      </div>
    </article>
  `;
}

function renderBriefing(items) {
  return CATEGORIES.filter((c) => c.id !== "all")
    .map((group) => {
      const groupItems = items.filter((i) => i.category === group.id);
      if (!groupItems.length) return "";
      const rows = groupItems
        .map((item) => {
          const isSaved = state.saved.has(item.id);
          return `
            <details class="briefing-item" open>
              <summary>
                <div>
                  <div class="badge-group">
                    <span class="badge badge-${item.priority.toLowerCase()}">${item.priority}</span>
                    <span class="badge badge-${item.trust}">${trustLabel(item.trust)}</span>
                    <span class="mono-stat">${escapeHtml(item.product)}${item.duration ? ` · ⏱ ${escapeHtml(item.duration)}` : ""} · ${escapeHtml(item.date)}</span>
                  </div>
                  <div class="briefing-title">${escapeHtml(item.title)}</div>
                </div>
                <button data-action="save" data-id="${escapeHtml(item.id)}" class="pill-btn ${isSaved ? "active" : ""}">
                  ${isSaved ? "★" : "☆"}
                </button>
              </summary>
              <div class="briefing-body">
                <p><strong>${item.category === "podcasts" ? "Summary:" : "What changed:"}</strong> ${escapeHtml(item.whatChanged)}</p>
                <p><strong>Why it matters:</strong> ${escapeHtml(item.whyItMatters)}</p>
                <p><strong>How to use:</strong> ${escapeHtml(item.howToUse)}</p>
                <p><strong>Availability:</strong> ${escapeHtml(item.availability)} · <strong>Prerequisites:</strong> ${escapeHtml(item.prerequisites)}</p>
                ${item.audioUrl ? `<audio controls preload="none" class="audio-player" src="${escapeHtml(item.audioUrl)}"></audio>` : ""}
                ${item.commands ? `<pre class="cmd-pre">${escapeHtml(item.commands)}</pre>` : ""}
                <div class="source-links">
                  ${(item.sources || [])
                    .map(
                      (s) =>
                        `<a href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer" class="source-chip">${escapeHtml(s.label)} ↗</a>`
                    )
                    .join("")}
                </div>
              </div>
            </details>
          `;
        })
        .join("");

      return `
        <section class="briefing-group">
          <div class="briefing-group-head">
            <h2>${escapeHtml(group.label)}</h2>
            <span class="mono-stat">${groupItems.length} item${groupItems.length === 1 ? "" : "s"}</span>
          </div>
          <div class="briefing-list">${rows}</div>
        </section>
      `;
    })
    .join("");
}

function updateNavCounter(total) {
  const pill = $("scroll-nav-pill");
  if (state.mode !== "scroll" || total === 0) {
    pill.classList.add("hidden");
    return;
  }
  pill.classList.remove("hidden");
  const current = Math.min(state.activeIndex + 1, total);
  $("nav-counter").textContent = `${String(current).padStart(2, "0")} / ${String(total).padStart(2, "0")}`;
}

function setupObserver(items) {
  if (observer) observer.disconnect();
  if (state.mode !== "scroll" || !items.length) return;
  const cards = document.querySelectorAll(".snap-card");
  observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          state.activeIndex = Number(entry.target.dataset.index);
          updateNavCounter(items.length);
          cards.forEach((c) => c.classList.remove("active-card"));
          entry.target.classList.add("active-card");
        }
      });
    },
    { rootMargin: "-25% 0px -55% 0px", threshold: 0.05 }
  );
  cards.forEach((c) => observer.observe(c));
}

function attachCardHandlers() {
  document.querySelectorAll("[data-action='save']").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const id = btn.dataset.id;
      if (state.saved.has(id)) {
        state.saved.delete(id);
        showToast("Removed from saved");
      } else {
        state.saved.add(id);
        showToast("Saved to reading list");
      }
      persistState();
      render();
    });
  });

  document.querySelectorAll("[data-action='read']").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.id;
      if (state.read.has(id)) state.read.delete(id);
      else state.read.add(id);
      persistState();
      render();
    });
  });

  document.querySelectorAll("[data-copy-cmd]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const item = state.edition?.items.find((i) => i.id === btn.dataset.copyCmd);
      if (item) navigator.clipboard.writeText(item.commands).then(() => showToast("Command copied"));
    });
  });

  document.querySelectorAll("[data-action='copy-md']").forEach((btn) => {
    btn.addEventListener("click", () => {
      const item = state.edition?.items.find((i) => i.id === btn.dataset.id);
      if (!item) return;
      const md = [
        `### [${item.priority} | ${trustLabel(item.trust)}] ${item.title}`,
        `- **Date:** ${item.date} | **Product:** ${item.product}`,
        `- **What changed:** ${item.whatChanged}`,
        `- **Why it matters:** ${item.whyItMatters}`,
        `- **How to use:** ${item.howToUse}`,
        `- **Sources:** ${(item.sources || []).map((s) => `[${s.label}](${s.url})`).join(", ")}`,
      ].join("\n");
      navigator.clipboard.writeText(md).then(() => showToast("Markdown brief copied"));
    });
  });
}

function getFilteredSkills() {
  const list = state.edition?.communitySkills || [];
  const q = state.query.trim().toLowerCase();
  return list.filter((sk) => {
    if (state.trust !== "all" && sk.trust !== state.trust) return false;
    if (state.savedOnly && !state.saved.has(`skill:${sk.id}`)) return false;
    if (q) {
      const hay = [sk.name, sk.repo, sk.summary, sk.bestFor, sk.installCommands, (sk.agents || []).join(" ")]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function renderSkillsDirectory() {
  const mount = $("skills-directory");
  const showDirectory = state.category === "skills" || state.query.trim() !== "";
  if (!showDirectory) {
    mount.classList.add("hidden");
    mount.innerHTML = "";
    return 0;
  }

  const skills = getFilteredSkills();
  if (!skills.length) {
    mount.classList.add("hidden");
    mount.innerHTML = "";
    return 0;
  }

  mount.classList.remove("hidden");
  mount.innerHTML = `
    <div class="skills-head">
      <div>
        <h2>Popular Community Agent Skills &amp; Frameworks</h2>
        <p class="subtitle">Verified SKILL.md packs used across Claude Code, Antigravity, Codex, and Cursor — 1-click install commands</p>
      </div>
      <span class="mono-tag">${skills.length} skill pack${skills.length === 1 ? "" : "s"}</span>
    </div>
    <div class="skills-grid">
      ${skills
        .map((sk) => {
          const saveKey = `skill:${sk.id}`;
          const isSaved = state.saved.has(saveKey);
          return `
            <article class="skill-card">
              <div class="card-meta">
                <div class="badge-group">
                  <span class="badge badge-${sk.trust}">${trustLabel(sk.trust)}</span>
                  <span class="mono-tag">★ ${escapeHtml(sk.stars)}</span>
                  <span class="mono-tag">${escapeHtml(sk.license)}</span>
                </div>
                <button data-action="save-skill" data-id="${escapeHtml(saveKey)}" class="pill-btn ${isSaved ? "active" : ""}">
                  ${isSaved ? "★ Saved" : "☆ Save"}
                </button>
              </div>
              <h3 class="skill-title">
                <a href="${escapeHtml(sk.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(sk.name)}</a>
                <span class="mono-stat">(${escapeHtml(sk.repo)})</span>
              </h3>
              <p class="card-prose">${escapeHtml(sk.summary)}</p>
              <p class="skill-best"><strong>Best for:</strong> ${escapeHtml(sk.bestFor)}</p>
              <div class="agent-pills">
                ${(sk.agents || []).map((a) => `<span class="mono-tag">${escapeHtml(a)}</span>`).join("")}
              </div>
              <div class="cmd-wrap">
                <div class="cmd-head">
                  <span class="card-label">Install Commands</span>
                  <button data-copy-skill="${escapeHtml(sk.id)}" class="link-btn">Copy</button>
                </div>
                <pre class="cmd-pre">${escapeHtml(sk.installCommands)}</pre>
              </div>
            </article>
          `;
        })
        .join("")}
    </div>
  `;

  mount.querySelectorAll("[data-copy-skill]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const sk = (state.edition?.communitySkills || []).find((s) => s.id === btn.dataset.copySkill);
      if (sk) navigator.clipboard.writeText(sk.installCommands).then(() => showToast(`Copied ${sk.name} install commands`));
    });
  });

  mount.querySelectorAll("[data-action='save-skill']").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.id;
      if (state.saved.has(id)) {
        state.saved.delete(id);
        showToast("Removed skill from saved");
      } else {
        state.saved.add(id);
        showToast("Saved skill pack");
      }
      persistState();
      render();
    });
  });

  return skills.length;
}

function render() {
  if (!state.edition) return;
  renderCategories();
  renderHighlights();
  renderAudit();

  const items = getFilteredItems();
  const renderedSkillsCount = renderSkillsDirectory();
  const totalInEdition = state.edition.items.length;

  $("saved-count").textContent = String(state.saved.size);
  const readInEdition = state.edition.items.filter((i) => state.read.has(i.id)).length;
  $("read-progress").textContent = `${readInEdition}/${totalInEdition} read`;

  const hasFilter =
    state.category !== "all" ||
    state.trust !== "all" ||
    state.priority !== "all" ||
    state.query.trim() !== "" ||
    state.savedOnly;
  $("btn-reset-filters").classList.toggle("hidden", !hasFilter);
  $("btn-saved-only").classList.toggle("active", state.savedOnly);
  $("results-meta").textContent =
    state.category === "skills"
      ? `Showing ${items.length} fresh 24h skill update${items.length === 1 ? "" : "s"} + ${renderedSkillsCount} community skill packs`
      : hasFilter
        ? `Showing ${items.length} of ${totalInEdition} updates (${state.edition.editionDate})${renderedSkillsCount ? ` + ${renderedSkillsCount} matching skill packs` : ""}`
        : `Showing all ${totalInEdition} updates for ${state.edition.editionDate}`;

  $("btn-mode-scroll").classList.toggle("active", state.mode === "scroll");
  $("btn-mode-briefing").classList.toggle("active", state.mode === "briefing");
  $("btn-mode-scroll").setAttribute("aria-selected", String(state.mode === "scroll"));
  $("btn-mode-briefing").setAttribute("aria-selected", String(state.mode === "briefing"));

  const container = $("feed-container");
  const empty = $("empty-state");

  if (!items.length && renderedSkillsCount === 0) {
    container.innerHTML = "";
    empty.classList.remove("hidden");
    updateNavCounter(0);
    return;
  }

  empty.classList.add("hidden");
  container.innerHTML = !items.length
    ? ""
    : state.mode === "scroll"
      ? items.map((item, idx) => renderScrollCard(item, idx, items.length)).join("")
      : renderBriefing(items);

  attachCardHandlers();
  setupObserver(items);
  updateNavCounter(items.length);
}

function scrollToCard(delta) {
  const cards = Array.from(document.querySelectorAll(".snap-card"));
  if (!cards.length) return;
  state.activeIndex = Math.max(0, Math.min(cards.length - 1, state.activeIndex + delta));
  cards[state.activeIndex].scrollIntoView({ behavior: "smooth", block: "start" });
  updateNavCounter(cards.length);
}

function resetFilters() {
  state.category = "all";
  state.trust = "all";
  state.priority = "all";
  state.query = "";
  state.savedOnly = false;
  state.activeIndex = 0;
  $("search-input").value = "";
  $("filter-trust").value = "all";
  $("filter-priority").value = "all";
  render();
}

async function loadEditionsAndNews(dateParam = "") {
  try {
    const [editionsRes, newsRes] = await Promise.all([
      fetch("/api/editions"),
      fetch(dateParam ? `/api/news?date=${encodeURIComponent(dateParam)}` : "/api/news"),
    ]);
    if (editionsRes.ok) {
      const data = await editionsRes.json();
      state.editionsList = data.editions || [];
    }
    if (!newsRes.ok) throw new Error(`HTTP ${newsRes.status}`);
    state.edition = await newsRes.json();
    state.selectedDate = state.edition.editionDate;
    renderEditionSelector();
    render();
  } catch (err) {
    $("results-meta").textContent = `Failed to load feed: ${err.message}`;
  }
}

async function triggerLiveRefresh() {
  const btn = $("btn-refresh");
  btn.disabled = true;
  btn.textContent = "↻ Fetching…";
  try {
    let token = sessionStorage.getItem("ai_dev_signal_admin_token") || "";
    let res = await fetch("/api/refresh", {
      method: "POST",
      headers: token ? { "X-Admin-Token": token } : {},
    });

    if (res.status === 401) {
      const input = window.prompt("This Worker protects manual refresh with ADMIN_TOKEN. Enter your admin token:");
      if (!input) {
        showToast("Refresh canceled");
        return;
      }
      token = input.trim();
      res = await fetch("/api/refresh", {
        method: "POST",
        headers: { "X-Admin-Token": token },
      });
      if (res.ok) sessionStorage.setItem("ai_dev_signal_admin_token", token);
    }

    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.error || `HTTP ${res.status}`);
    }

    const data = await res.json();
    state.edition = data.edition;
    state.selectedDate = data.edition.editionDate;
    await loadEditionsAndNews(state.selectedDate);
    showToast(`Updated: ${data.edition.stats.totalItems} items from live sources`);
  } catch (err) {
    showToast(`Refresh failed: ${err.message}`);
  } finally {
    btn.disabled = false;
    btn.textContent = "↻ Refresh";
  }
}

// Event Listeners
$("btn-mode-scroll").addEventListener("click", () => { state.mode = "scroll"; render(); });
$("btn-mode-briefing").addEventListener("click", () => { state.mode = "briefing"; render(); });
$("btn-theme").addEventListener("click", toggleTheme);
$("btn-refresh").addEventListener("click", triggerLiveRefresh);
$("edition-select").addEventListener("change", (e) => loadEditionsAndNews(e.target.value));
$("search-input").addEventListener("input", (e) => { state.query = e.target.value; state.activeIndex = 0; render(); });
$("filter-trust").addEventListener("change", (e) => { state.trust = e.target.value; state.activeIndex = 0; render(); });
$("filter-priority").addEventListener("change", (e) => { state.priority = e.target.value; state.activeIndex = 0; render(); });
$("btn-saved-only").addEventListener("click", () => { state.savedOnly = !state.savedOnly; state.activeIndex = 0; render(); });
$("btn-reset-filters").addEventListener("click", resetFilters);
$("btn-empty-reset").addEventListener("click", resetFilters);
$("btn-prev-card").addEventListener("click", () => scrollToCard(-1));
$("btn-next-card").addEventListener("click", () => scrollToCard(1));
$("btn-scroll-top").addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));

$("btn-mobile-filters").addEventListener("click", () => {
  const panel = $("filter-panel");
  const open = panel.classList.toggle("open");
  $("btn-mobile-filters").setAttribute("aria-expanded", String(open));
});

document.addEventListener("keydown", (e) => {
  const tag = (e.target?.tagName || "").toLowerCase();
  if (tag === "input" || tag === "textarea" || tag === "select") {
    if (e.key === "Escape") e.target.blur();
    return;
  }
  if (e.key === "/") {
    e.preventDefault();
    $("filter-panel").classList.add("open");
    $("search-input").focus();
  } else if (e.key === "j" || e.key === "J" || e.key === "ArrowDown") {
    if (state.mode === "scroll") { e.preventDefault(); scrollToCard(1); }
  } else if (e.key === "k" || e.key === "K" || e.key === "ArrowUp") {
    if (state.mode === "scroll") { e.preventDefault(); scrollToCard(-1); }
  } else if (e.key === "v" || e.key === "V") {
    state.mode = state.mode === "scroll" ? "briefing" : "scroll";
    render();
    showToast(`Switched to ${state.mode} mode`);
  } else if (e.key === "t" || e.key === "T") {
    toggleTheme();
  } else if (e.key === "b" || e.key === "B") {
    const active = getFilteredItems()[state.activeIndex];
    if (!active) return;
    if (state.saved.has(active.id)) { state.saved.delete(active.id); showToast("Removed from saved"); }
    else { state.saved.add(active.id); showToast("Saved item"); }
    persistState();
    render();
  } else if (e.key === "m" || e.key === "M") {
    const active = getFilteredItems()[state.activeIndex];
    if (!active) return;
    if (state.read.has(active.id)) state.read.delete(active.id);
    else state.read.add(active.id);
    persistState();
    render();
  }
});

initTheme();
loadEditionsAndNews();
