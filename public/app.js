const CATEGORIES = [
  { id: "all", label: "All Updates", dot: null },
  { id: "mokris", label: "Top 5 + Mokris", dot: "#38bdf8" },
  { id: "executive", label: "Executive", dot: null },
  { id: "anthropic", label: "Anthropic", dot: "var(--cat-anthropic)" },
  { id: "openai", label: "OpenAI", dot: "var(--cat-openai)" },
  { id: "antigravity", label: "Antigravity", dot: "var(--cat-antigravity)" },
  { id: "skills", label: "Community Skills", dot: "var(--cat-skills)" },
  { id: "podcasts", label: "Tech Podcasts", dot: "var(--cat-podcasts)" },
  { id: "mcp", label: "MCP & Hooks", dot: "var(--accent)" },
  { id: "community", label: "Community", dot: "var(--link)" },
  { id: "devops", label: "DevOps", dot: "var(--cat-devops)" },
  { id: "breaking", label: "Breaking", dot: "var(--danger)" },
  { id: "pricing", label: "Pricing", dot: "var(--warning)" },
];

const STORAGE_SAVED = "ai_dev_signal_saved_v1";
const STORAGE_READ = "ai_dev_signal_read_v1";
const STORAGE_THEME = "ai_dev_signal_theme_v1";
const STORAGE_HERO = "ai_dev_signal_hero_collapsed_v1";
const STORAGE_HIDE_READ = "ai_dev_signal_hide_read_v1";

const state = {
  edition: null,
  mokrisData: null,
  editionsList: [],
  selectedDate: "",
  mode: "scroll",
  category: "all",
  trust: "all",
  priority: "all",
  query: "",
  savedOnly: false,
  hideRead: localStorage.getItem(STORAGE_HIDE_READ) !== "0", // Default ON: clean out read items
  drawerOpen: false,
  highlightsOpen: localStorage.getItem(STORAGE_HERO) !== "1",
  saved: new Set(JSON.parse(localStorage.getItem(STORAGE_SAVED) || "[]")),
  read: new Set(JSON.parse(localStorage.getItem(STORAGE_READ) || "[]")),
  activeIndex: 0,
};

const $ = (id) => document.getElementById(id);
let observer = null;
let undoHandler = null;

function initTheme() {
  const saved = localStorage.getItem(STORAGE_THEME);
  const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  document.documentElement.setAttribute("data-theme", saved || (prefersDark ? "dark" : "light"));
}

function toggleTheme() {
  const current = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
  const next = current === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", next);
  localStorage.setItem(STORAGE_THEME, next);
  showToast(`${next === "dark" ? "Dark" : "Light"} theme`);
}

function persistState() {
  localStorage.setItem(STORAGE_SAVED, JSON.stringify([...state.saved]));
  localStorage.setItem(STORAGE_READ, JSON.stringify([...state.read]));
  localStorage.setItem(STORAGE_HIDE_READ, state.hideRead ? "1" : "0");
}

function showToast(msg, onUndo = null) {
  const el = $("toast");
  const msgEl = $("toast-msg");
  const undoBtn = $("toast-undo");
  msgEl.textContent = msg;
  undoHandler = onUndo;
  undoBtn.classList.toggle("hidden", !onUndo);
  el.classList.add("show");
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => {
    el.classList.remove("show");
    undoHandler = null;
  }, onUndo ? 4200 : 1900);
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
      });
    return `${fmt(startIso)} → ${fmt(endIso)}`;
  } catch {
    return `${startIso} → ${endIso}`;
  }
}

function renderFormattedSummary(text) {
  const raw = String(text ?? "").trim();
  const parts = raw
    .split(/\s+•\s+/)
    .map((p) => p.trim())
    .filter(Boolean);

  if (parts.length >= 2) {
    return `<ul class="changelog-bullets">${parts.map((p) => `<li>${escapeHtml(p)}</li>`).join("")}</ul>`;
  }
  return `<p class="card-prose">${escapeHtml(raw)}</p>`;
}

function getBaseFilteredItems() {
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

function getFilteredItems() {
  const base = getBaseFilteredItems();
  if (!state.hideRead || state.savedOnly) return base;
  return base.filter((item) => !state.read.has(item.id));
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

function setDrawerOpen(open, focusSearch = false) {
  state.drawerOpen = open;
  $("utility-drawer").classList.toggle("hidden", !open);
  $("btn-search-toggle").setAttribute("aria-expanded", String(open));
  $("btn-filters-toggle").setAttribute("aria-expanded", String(open));
  $("btn-search-toggle").classList.toggle("active-btn", open);
  $("btn-filters-toggle").classList.toggle("active-btn", open || activeFilterCount() > 0);
  if (open && focusSearch) {
    setTimeout(() => $("search-input").focus(), 20);
  }
}

function activeFilterCount() {
  let count = 0;
  if (state.trust !== "all") count++;
  if (state.priority !== "all") count++;
  if (state.savedOnly) count++;
  if (state.query.trim() !== "") count++;
  return count;
}

function markItemReadWithAnimation(id, cardShellEl = null) {
  const wasRead = state.read.has(id);
  if (wasRead) {
    state.read.delete(id);
    persistState();
    render();
    showToast("Marked unread");
    return;
  }

  const commit = () => {
    state.read.add(id);
    persistState();
    render();
    showToast("Cleared read item", () => {
      state.read.delete(id);
      persistState();
      render();
    });
  };

  if (state.hideRead && !state.savedOnly && cardShellEl) {
    const card = cardShellEl.querySelector(".snap-card");
    if (card) card.style.transform = "translateX(-108%)";
    cardShellEl.classList.add("exiting");
    setTimeout(commit, 190);
  } else {
    commit();
  }
}

function markVisibleAllRead() {
  const visible = getFilteredItems().filter((i) => !state.read.has(i.id));
  if (!visible.length) {
    showToast("Already caught up");
    return;
  }
  const newlyMarked = visible.map((i) => i.id);
  newlyMarked.forEach((id) => state.read.add(id));
  persistState();
  render();
  showToast(`Cleared ${newlyMarked.length} item${newlyMarked.length === 1 ? "" : "s"}`, () => {
    newlyMarked.forEach((id) => state.read.delete(id));
    persistState();
    render();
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
  const unreadTotal = ed.items.filter((i) => !state.read.has(i.id)).length;
  $("edition-date-pill").textContent = `${ed.editionDate} · ${unreadTotal} unread`;
  $("edition-subtitle").textContent = `${formatWindow(ed.windowStart, ed.windowEnd)} · ${ed.cronSchedule}`;
  $("meta-source-mode").textContent = ed.sourceMode === "live" ? (ed.aiEnriched ? "LIVE + AI" : "LIVE") : "SEEDED";
  $("cron-badge").textContent = ed.cronSchedule;
  $("hl-releases").textContent = ed.highlights.topReleases;
  $("hl-devops").textContent = ed.highlights.securityDevOpsAlert;
  $("hl-deadlines").innerHTML = (ed.highlights.urgentDeadlines || [])
    .map((d) => `<li>${escapeHtml(d)}</li>`)
    .join("");

  $("highlights-grid").classList.toggle("hidden", !state.highlightsOpen);
  $("btn-toggle-highlights").textContent = state.highlightsOpen ? "Hide summary" : "Show summary";
  $("btn-toggle-highlights").setAttribute("aria-expanded", String(state.highlightsOpen));
}

function renderCategories() {
  const allItems = state.edition?.items || [];
  const pool = state.hideRead && !state.savedOnly ? allItems.filter((i) => !state.read.has(i.id)) : allItems;
  const skillsCount = (state.edition?.communitySkills || []).length;
  const mokrisCount = (state.mokrisData?.stories || []).length;
  const strip = $("category-strip");

  strip.innerHTML = CATEGORIES.map((cat) => {
    const liveCount =
      cat.id === "all"
        ? pool.length
        : cat.id === "mokris"
          ? mokrisCount
          : pool.filter((i) => i.category === cat.id).length;
    const displayCount = cat.id === "skills" ? liveCount + skillsCount : liveCount;
    const active = state.category === cat.id ? "active" : "";
    const dotHtml = cat.dot ? `<span class="cat-dot" style="background:${cat.dot}"></span>` : "";
    return `
      <button data-cat="${cat.id}" class="cat-tab ${active}">
        ${dotHtml}
        <span>${escapeHtml(cat.label)}</span>
        <span class="cat-count">${displayCount}</span>
      </button>
    `;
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
  $("audit-summary-pill").textContent = `${ed.stats.sourcesSucceeded}/${ed.stats.sourcesChecked} sources ok`;
  $("audit-subtitle").textContent = `Edition ${ed.editionDate} · Updated ${new Date(ed.generatedAt).toLocaleString()}`;

  const quietEl = $("quiet-areas-list");
  quietEl.innerHTML = ed.quietAreas.length
    ? ed.quietAreas.map((q) => `<li>${escapeHtml(q)}</li>`).join("")
    : `<li>All monitored engineering tracks had verified updates in this window.</li>`;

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
  const primaryUrl = item.sources?.[0]?.url;

  const audioHtml = item.audioUrl
    ? `
      <div class="audio-deck">
        <div class="audio-head">
          <span class="audio-badge">● Podcast Episode${item.duration ? ` · ${escapeHtml(item.duration)}` : ""}</span>
          <a href="${escapeHtml(item.audioUrl)}" target="_blank" rel="noopener noreferrer" class="link-btn">MP3 ↗</a>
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
          <span class="card-label">Verified Command</span>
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

  const specsOpenAttr = item.priority === "P0" ? "open" : "";
  const titleHtml = primaryUrl
    ? `<a href="${escapeHtml(primaryUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.title)}</a>`
    : escapeHtml(item.title);

  return `
    <div class="swipe-shell" data-shell-id="${escapeHtml(item.id)}">
      <div class="swipe-backdrop" aria-hidden="true"></div>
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

        <h2 class="card-title">${titleHtml}</h2>

        <div class="card-section">
          <div class="card-label">${item.category === "podcasts" ? "Episode Summary" : "What Changed"}</div>
          ${renderFormattedSummary(item.whatChanged)}
        </div>

        <div class="why-quote">
          <div class="card-label">Why It Matters</div>
          <p>${escapeHtml(item.whyItMatters)}</p>
        </div>

        ${audioHtml}
        ${cmdHtml}

        <details class="specs-disclosure" ${specsOpenAttr}>
          <summary>
            <span>Implementation, Availability &amp; Prerequisites</span>
            <span aria-hidden="true">▾</span>
          </summary>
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
        </details>

        <div class="card-footer">
          <div class="source-links">${sourcesHtml}</div>
          <div class="card-actions">
            <button data-action="save" data-id="${escapeHtml(item.id)}" class="pill-btn ${isSaved ? "active" : ""}">
              ${isSaved ? "★ Saved" : "☆ Save"}
            </button>
            <button data-action="read" data-id="${escapeHtml(item.id)}" class="pill-btn ${isRead ? "active" : ""}">
              ${isRead ? "↺ Unread" : "✓ Done"}
            </button>
            <button data-action="copy-md" data-id="${escapeHtml(item.id)}" class="pill-btn">Copy MD</button>
          </div>
        </div>
      </article>
    </div>
  `;
}

function renderBriefing(items) {
  return CATEGORIES.filter((c) => c.id !== "all")
    .map((group) => {
      const groupItems = items.filter((i) => i.category === group.id);
      if (!groupItems.length) return "";
      const dotHtml = group.dot ? `<span class="cat-dot" style="background:${group.dot}"></span>` : "";
      const rows = groupItems
        .map((item) => {
          const isSaved = state.saved.has(item.id);
          const isRead = state.read.has(item.id);
          return `
            <details class="briefing-item ${isRead ? "is-read" : ""}" open>
              <summary>
                <div>
                  <div class="badge-group">
                    <span class="badge badge-${item.priority.toLowerCase()}">${item.priority}</span>
                    <span class="badge badge-${item.trust}">${trustLabel(item.trust)}</span>
                    <span class="mono-stat">${escapeHtml(item.product)}${item.duration ? ` · ⏱ ${escapeHtml(item.duration)}` : ""} · ${escapeHtml(item.date)}</span>
                  </div>
                  <div class="briefing-title">${escapeHtml(item.title)}</div>
                </div>
                <div class="card-actions">
                  <button data-action="save" data-id="${escapeHtml(item.id)}" class="pill-btn ${isSaved ? "active" : ""}">
                    ${isSaved ? "★" : "☆"}
                  </button>
                  <button data-action="read" data-id="${escapeHtml(item.id)}" class="pill-btn ${isRead ? "active" : ""}" title="${isRead ? "Mark unread" : "Mark read & clear"}">
                    ${isRead ? "↺" : "✓"}
                  </button>
                </div>
              </summary>
              <div class="briefing-body">
                ${renderFormattedSummary(item.whatChanged)}
                <p><strong>Why it matters:</strong> ${escapeHtml(item.whyItMatters)}</p>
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
            <h2>${dotHtml}${escapeHtml(group.label)}</h2>
            <span class="mono-stat">${groupItems.length} item${groupItems.length === 1 ? "" : "s"}</span>
          </div>
          <div class="briefing-list">${rows}</div>
        </section>
      `;
    })
    .join("");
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
        <h2>Community Agent Skills &amp; Frameworks</h2>
        <p class="subtitle">Popular SKILL.md packs for Claude Code, Antigravity, Codex, and Cursor — 1-click copy install commands</p>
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
              <div>
                <h3 class="skill-title">
                  <a href="${escapeHtml(sk.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(sk.name)} ↗</a>
                </h3>
                <div class="skill-repo">${escapeHtml(sk.repo)}</div>
              </div>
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
      if (sk) navigator.clipboard.writeText(sk.installCommands).then(() => showToast(`Copied ${sk.name} commands`));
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

function attachSwipeGestures() {
  const THRESHOLD = 92;
  document.querySelectorAll(".swipe-shell").forEach((shell) => {
    const card = shell.querySelector(".snap-card");
    const backdrop = shell.querySelector(".swipe-backdrop");
    const id = shell.dataset.shellId;
    if (!card || !backdrop || !id) return;

    let startX = 0;
    let startY = 0;
    let dx = 0;
    let tracking = false;
    let lockedHorizontal = false;

    card.addEventListener(
      "touchstart",
      (e) => {
        if (e.touches.length !== 1) return;
        const target = e.target;
        if (target && target.closest("pre, code, audio, button, a, input, select, summary")) return;
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
        dx = 0;
        tracking = true;
        lockedHorizontal = false;
      },
      { passive: true }
    );

    card.addEventListener(
      "touchmove",
      (e) => {
        if (!tracking || e.touches.length !== 1) return;
        const curX = e.touches[0].clientX;
        const curY = e.touches[0].clientY;
        const deltaX = curX - startX;
        const deltaY = curY - startY;

        if (!lockedHorizontal) {
          if (Math.abs(deltaY) > 12 && Math.abs(deltaY) > Math.abs(deltaX)) {
            tracking = false;
            return;
          }
          if (Math.abs(deltaX) > 14 && Math.abs(deltaX) > Math.abs(deltaY) * 1.35) {
            lockedHorizontal = true;
            card.classList.add("dragging");
          } else {
            return;
          }
        }

        dx = deltaX;
        const clamped = Math.max(-180, Math.min(180, dx));
        card.style.transform = `translateX(${clamped}px)`;

        if (clamped < -16) {
          const isRead = state.read.has(id);
          backdrop.className = "swipe-backdrop reveal-read";
          backdrop.textContent =
            clamped <= -THRESHOLD
              ? isRead
                ? "↺ Release to Unread"
                : "✓ Release to Clear"
              : isRead
                ? "← Mark Unread"
                : "← Mark Read";
        } else if (clamped > 16) {
          const isSaved = state.saved.has(id);
          backdrop.className = "swipe-backdrop reveal-save";
          backdrop.textContent = clamped >= THRESHOLD ? (isSaved ? "☆ Release to Unsave" : "★ Release to Save") : isSaved ? "Unsave →" : "★ Save →";
        } else {
          backdrop.className = "swipe-backdrop";
          backdrop.textContent = "";
        }
      },
      { passive: true }
    );

    const finishTouch = () => {
      if (!tracking) return;
      tracking = false;
      card.classList.remove("dragging");

      if (lockedHorizontal && dx <= -THRESHOLD) {
        markItemReadWithAnimation(id, shell);
        return;
      }

      if (lockedHorizontal && dx >= THRESHOLD) {
        if (state.saved.has(id)) {
          state.saved.delete(id);
          showToast("Removed from saved");
        } else {
          state.saved.add(id);
          showToast("Saved to reading list");
        }
        persistState();
        card.style.transform = "";
        backdrop.className = "swipe-backdrop";
        setTimeout(() => render(), 160);
        return;
      }

      card.style.transform = "";
      backdrop.className = "swipe-backdrop";
    };

    card.addEventListener("touchend", finishTouch, { passive: true });
    card.addEventListener("touchcancel", finishTouch, { passive: true });
  });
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
    { rootMargin: "-20% 0px -58% 0px", threshold: 0.05 }
  );
  cards.forEach((c) => observer.observe(c));
}

function attachCardHandlers() {
  document.querySelectorAll("[data-action='save']").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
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
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      const id = btn.dataset.id;
      const shell = btn.closest(".swipe-shell");
      markItemReadWithAnimation(id, shell);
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
        `- **Sources:** ${(item.sources || []).map((s) => `[${s.label}](${s.url})`).join(", ")}`,
      ].join("\n");
      navigator.clipboard.writeText(md).then(() => showToast("Markdown copied"));
    });
  });
}

async function triggerMokrisRefresh() {
  const btn = $("btn-refresh-mokris");
  if (btn) {
    btn.disabled = true;
    btn.textContent = "Verifying 7 sites…";
  }
  try {
    let token = sessionStorage.getItem("ai_dev_signal_admin_token") || "";
    let res = await fetch("/api/mokris/refresh", {
      method: "POST",
      headers: token ? { "X-Admin-Token": token } : {},
    });

    if (res.status === 401) {
      const input = window.prompt("This Worker protects refresh with ADMIN_TOKEN. Enter your admin token:");
      if (!input) {
        showToast("Refresh canceled");
        return;
      }
      token = input.trim();
      res = await fetch("/api/mokris/refresh", {
        method: "POST",
        headers: { "X-Admin-Token": token },
      });
      if (res.ok) sessionStorage.setItem("ai_dev_signal_admin_token", token);
    }

    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.error || `HTTP ${res.status}`);

    if (body.data) state.mokrisData = body.data;
    render();
    if (body.updated) {
      showToast(`data.json updated (${body.data.stories.length} verified stories)`);
    } else {
      showToast(body.reason || "Source failed — kept previous data.json unchanged");
    }
  } catch (err) {
    showToast(`Top 5 refresh failed: ${err.message}`);
  } finally {
    const b = $("btn-refresh-mokris");
    if (b) {
      b.disabled = false;
      b.textContent = "Refresh Top 5";
    }
  }
}

function renderMokrisPanel() {
  const mount = $("mokris-panel");
  if (state.category !== "mokris") {
    mount.classList.add("hidden");
    mount.innerHTML = "";
    return false;
  }

  mount.classList.remove("hidden");
  const data = state.mokrisData;
  if (!data) {
    mount.innerHTML = `<div class="empty-state"><p class="empty-title">Loading Top 5 + Mokris…</p></div>`;
    return true;
  }

  const idea = data.mokrisVideoIdea;
  const stories = data.stories || [];
  const checks = data.sourceChecks || [];

  const ideaHtml = idea
    ? `
      <article class="mokris-idea-card thai-copy">
        <div class="card-meta">
          <div class="badge-group">
            <span class="badge badge-official">Thai Mokris Video Idea</span>
            <span class="mono-tag">${escapeHtml(idea.preset)}</span>
            <span class="mono-tag">${escapeHtml(idea.format)}</span>
          </div>
          <button id="btn-copy-mokris-idea" class="pill-btn">Copy Thai Pitch</button>
        </div>

        <h2 class="mokris-idea-title">${escapeHtml(idea.titleTh)}</h2>

        <div class="mokris-hook-box">
          <div class="card-label">Hook (3 วินาทีแรก)</div>
          <div>${escapeHtml(idea.hookTh)}</div>
        </div>

        <p class="card-prose"><strong>มุมเล่าเรื่อง:</strong> ${escapeHtml(idea.angleTh)}</p>

        <div>
          <div class="card-label">Script Beats</div>
          <ol class="mokris-beats">
            ${(idea.beatsTh || []).map((b) => `<li>${escapeHtml(b)}</li>`).join("")}
          </ol>
        </div>

        <p class="card-prose"><strong>CTA:</strong> ${escapeHtml(idea.ctaTh)}</p>

        <div class="card-footer">
          <a href="${escapeHtml(idea.basedOnStoryUrl)}" target="_blank" rel="noopener noreferrer" class="source-chip">
            Based on: ${escapeHtml(idea.basedOnStoryTitle)} ↗
          </a>
        </div>
      </article>
    `
    : "";

  const storiesHtml = stories
    .map((s, idx) => {
      const verifyLabel =
        s.confirmationMethod === "2_outlets"
          ? `✓ Confirmed by ${s.confirmedBy.length} outlets`
          : "✓ Confirmed on own page";
      return `
        <article class="mokris-story-card">
          <div class="card-meta">
            <div class="badge-group">
              <span class="mono-stat">0${idx + 1}/0${stories.length}</span>
              <span class="badge badge-community">${escapeHtml(s.trackLabel)}</span>
              <span class="verify-badge">${escapeHtml(verifyLabel)}</span>
              <span class="mono-tag">${escapeHtml(s.domain)}</span>
            </div>
            <span class="mono-stat">${escapeHtml((s.publishedAt || "").slice(0, 10))}</span>
          </div>

          <h3 class="mokris-story-title">
            <a href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(s.title)} ↗</a>
          </h3>

          <p class="card-prose">${escapeHtml(s.summary)}</p>

          <div class="card-footer">
            <div class="source-links">
              <a href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer" class="source-chip">
                ${escapeHtml(s.sourceName)} ↗
              </a>
              ${(s.confirmedBy || [])
                .map((c) => `<span class="mono-tag">${escapeHtml(c)}</span>`)
                .join("")}
            </div>
          </div>
        </article>
      `;
    })
    .join("");

  const checksHtml = checks
    .map((c) => {
      const ok = c.status === "ok";
      return `<span class="mono-tag ${ok ? "" : "tag-danger"}">${ok ? "✓" : "✕"} ${escapeHtml(c.name)} (${c.itemsIn48h})</span>`;
    })
    .join("");

  mount.innerHTML = `
    <div class="mokris-topbar">
      <div class="mokris-topbar-meta">
        <span class="status-chip">${data.sourceMode === "live" ? "LIVE 48H" : "SEEDED"}</span>
        <span class="mono-stat">Issue ${escapeHtml(data.issueDate)} · ${stories.length}/5 verified stories · ${data.skippedFromYesterdayCount || 0} skipped from yesterday</span>
      </div>
      <div class="mokris-topbar-actions">
        <a href="/data.json" target="_blank" rel="noopener noreferrer" class="icon-pill">data.json ↗</a>
        <button id="btn-refresh-mokris" class="primary-btn">Refresh Top 5</button>
      </div>
    </div>

    ${ideaHtml}

    <div class="mokris-story-list">
      ${storiesHtml}
    </div>

    <div class="site-health-row">
      <span class="card-label" style="margin:0 6px 0 0">7 Allowed Sites (Atomic Guard):</span>
      ${checksHtml}
    </div>
  `;

  const copyBtn = $("btn-copy-mokris-idea");
  if (copyBtn && idea) {
    copyBtn.addEventListener("click", () => {
      const pitch = [
        `[${idea.preset} · ${idea.format}]`,
        `Title: ${idea.titleTh}`,
        `Hook: ${idea.hookTh}`,
        `Angle: ${idea.angleTh}`,
        `Beats:\n${(idea.beatsTh || []).map((b, i) => `${i + 1}. ${b}`).join("\n")}`,
        `CTA: ${idea.ctaTh}`,
        `Source: ${idea.basedOnStoryUrl}`,
      ].join("\n\n");
      copyTextSafe(pitch, "Thai Mokris video pitch copied");
    });
  }

  const refreshBtn = $("btn-refresh-mokris");
  if (refreshBtn) {
    refreshBtn.addEventListener("click", triggerMokrisRefresh);
  }

  return true;
}

function render() {
  if (!state.edition) return;
  renderCategories();
  renderHighlights();
  renderAudit();

  const container = $("feed-container");
  const empty = $("empty-state");

  if (renderMokrisPanel()) {
    container.innerHTML = "";
    $("skills-directory").classList.add("hidden");
    $("skills-directory").innerHTML = "";
    empty.classList.add("hidden");
    const count = state.mokrisData?.stories?.length || 0;
    $("results-meta").textContent = `${count} verified Top 5 stories (48h · 7 allowed sites) + 1 Thai Mokris idea`;
    updateNavCounter(0);
    return;
  }

  const baseItems = getBaseFilteredItems();
  const items = getFilteredItems();
  const renderedSkillsCount = renderSkillsDirectory();
  const totalInEdition = state.edition.items.length;

  const unreadInBase = baseItems.filter((i) => !state.read.has(i.id)).length;
  const readInEdition = state.edition.items.filter((i) => state.read.has(i.id)).length;

  $("saved-count").textContent = String(state.saved.size);
  $("read-progress").textContent = `${readInEdition}/${totalInEdition} read`;
  $("unread-count").textContent = String(unreadInBase);

  $("btn-filter-unread").classList.toggle("active", state.hideRead);
  $("btn-filter-all-read").classList.toggle("active", !state.hideRead);
  $("btn-mark-all-read").classList.toggle("hidden", unreadInBase === 0);

  const filterNum = activeFilterCount();
  const badge = $("active-filter-badge");
  badge.textContent = String(filterNum);
  badge.classList.toggle("hidden", filterNum === 0);
  $("btn-filters-toggle").classList.toggle("active-btn", state.drawerOpen || filterNum > 0);
  $("btn-clear-search").classList.toggle("hidden", state.query.trim() === "");

  const hasFilter = state.category !== "all" || filterNum > 0;
  $("btn-reset-filters").classList.toggle("hidden", !hasFilter);
  $("btn-saved-only").classList.toggle("active", state.savedOnly);
  $("results-meta").textContent =
    state.category === "skills"
      ? `${items.length} fresh · ${renderedSkillsCount} skill packs`
      : state.hideRead && !state.savedOnly
        ? `${items.length} left to read (${baseItems.length - items.length} cleared)`
        : `${items.length} of ${totalInEdition} items`;

  $("btn-mode-scroll").classList.toggle("active", state.mode === "scroll");
  $("btn-mode-briefing").classList.toggle("active", state.mode === "briefing");
  $("btn-mode-scroll").setAttribute("aria-selected", String(state.mode === "scroll"));
  $("btn-mode-briefing").setAttribute("aria-selected", String(state.mode === "briefing"));

  if (!items.length && renderedSkillsCount === 0) {
    container.innerHTML = "";
    empty.classList.remove("hidden");
    const caughtUp = state.hideRead && baseItems.length > 0 && !state.savedOnly;
    $("empty-title").textContent = caughtUp ? "All caught up ✓" : "No matching items in this view";
    $("empty-sub").textContent = caughtUp
      ? `You've cleared all ${baseItems.length} item${baseItems.length === 1 ? "" : "s"} in this view.`
      : "Adjust your search or filters to see all verified updates and community skill packs.";
    $("btn-empty-show-read").classList.toggle("hidden", !caughtUp);
    $("btn-empty-reset-read").classList.toggle("hidden", !caughtUp);
    $("btn-empty-reset").classList.toggle("hidden", caughtUp);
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
  if (state.mode === "scroll") attachSwipeGestures();
  setupObserver(items);
  updateNavCounter(items.length);
}

function scrollToCard(delta) {
  const shells = Array.from(document.querySelectorAll(".swipe-shell"));
  if (!shells.length) return;
  state.activeIndex = Math.max(0, Math.min(shells.length - 1, state.activeIndex + delta));
  shells[state.activeIndex].scrollIntoView({ behavior: "smooth", block: "start" });
  updateNavCounter(shells.length);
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

function updateScrollProgress() {
  const doc = document.documentElement;
  const max = doc.scrollHeight - window.innerHeight;
  const pct = max > 0 ? Math.min(100, Math.max(0, (window.scrollY / max) * 100)) : 0;
  $("reading-progress-fill").style.width = `${pct.toFixed(1)}%`;
}

let cachedScriptableCode = "";
let initialDeepLinkHandled = false;

function applyDeepLinkIfPresent() {
  if (initialDeepLinkHandled || !state.edition) return;
  initialDeepLinkHandled = true;

  const params = new URLSearchParams(window.location.search);
  const catParam = (params.get("cat") || "").trim().toLowerCase();
  if (catParam && CATEGORIES.some((c) => c.id === catParam)) {
    state.category = catParam;
  }

  const hash = window.location.hash || "";
  let targetCardId = "";
  if (hash.startsWith("#card-")) {
    targetCardId = decodeURIComponent(hash.slice(6));
    const exists = state.edition.items.some((i) => i.id === targetCardId);
    if (exists && state.hideRead && state.read.has(targetCardId)) {
      state.hideRead = false;
    }
  }

  render();

  if (targetCardId) {
    setTimeout(() => {
      const card = document.getElementById(`card-${targetCardId}`);
      if (card) {
        card.scrollIntoView({ behavior: "smooth", block: "start" });
        card.classList.add("deep-linked");
        setTimeout(() => card.classList.remove("deep-linked"), 2400);
      }
    }, 60);
  }

  if (params.get("widget") === "1") {
    openWidgetModal("scriptable");
  }
}

function updateRssUrlDisplay() {
  const cat = $("rss-category-select").value || "all";
  const url =
    cat === "all"
      ? `${window.location.origin}/rss.xml`
      : `${window.location.origin}/rss.xml?category=${encodeURIComponent(cat)}`;
  $("rss-url-input").value = url;
  $("rss-open-link").href = url;
}

function switchWidgetTab(tabName) {
  document.querySelectorAll("[data-widget-tab]").forEach((btn) => {
    const active = btn.dataset.widgetTab === tabName;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-selected", String(active));
  });
  ["scriptable", "rss", "pwa"].forEach((id) => {
    const panel = $(`panel-${id}`);
    if (panel) panel.classList.toggle("hidden", id !== tabName);
  });
}

function openWidgetModal(defaultTab = "scriptable") {
  $("widget-modal").classList.remove("hidden");
  switchWidgetTab(defaultTab);
  updateRssUrlDisplay();
  // Pre-fetch Scriptable code so iOS Safari clipboard copy stays inside tap gesture
  if (!cachedScriptableCode) {
    fetch("/scriptable.js")
      .then((res) => (res.ok ? res.text() : ""))
      .then((text) => {
        if (text) cachedScriptableCode = text;
      })
      .catch(() => {});
  }
}

function closeWidgetModal() {
  $("widget-modal").classList.add("hidden");
}

async function copyTextSafe(text, successMsg) {
  try {
    await navigator.clipboard.writeText(text);
    showToast(successMsg);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      showToast(successMsg);
      return true;
    } catch {
      return false;
    }
  }
}

async function loadEditionsAndNews(dateParam = "") {
  try {
    const [editionsRes, newsRes, mokrisRes] = await Promise.all([
      fetch("/api/editions"),
      fetch(dateParam ? `/api/news?date=${encodeURIComponent(dateParam)}` : "/api/news"),
      fetch("/data.json").catch(() => null),
    ]);
    if (editionsRes.ok) {
      const data = await editionsRes.json();
      state.editionsList = data.editions || [];
    }
    if (mokrisRes && mokrisRes.ok) {
      state.mokrisData = await mokrisRes.json();
    }
    if (!newsRes.ok) throw new Error(`HTTP ${newsRes.status}`);
    state.edition = await newsRes.json();
    state.selectedDate = state.edition.editionDate;
    renderEditionSelector();
    if (!initialDeepLinkHandled) {
      applyDeepLinkIfPresent();
    } else {
      render();
    }
  } catch (err) {
    $("results-meta").textContent = `Failed to load feed: ${err.message}`;
  }
}

async function triggerLiveRefresh() {
  const btn = $("btn-refresh");
  const icon = $("refresh-icon");
  btn.disabled = true;
  icon.classList.add("spin");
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
    showToast(`Updated: ${data.edition.stats.totalItems} live items`);
  } catch (err) {
    showToast(`Refresh failed: ${err.message}`);
  } finally {
    btn.disabled = false;
    icon.classList.remove("spin");
  }
}

// Event bindings
$("btn-mode-scroll").addEventListener("click", () => { state.mode = "scroll"; render(); });
$("btn-mode-briefing").addEventListener("click", () => { state.mode = "briefing"; render(); });
$("btn-theme").addEventListener("click", toggleTheme);
$("btn-refresh").addEventListener("click", triggerLiveRefresh);
$("btn-widget-modal").addEventListener("click", () => openWidgetModal("scriptable"));
$("btn-close-widget-modal").addEventListener("click", closeWidgetModal);
$("widget-modal").addEventListener("click", (e) => {
  if (e.target === $("widget-modal")) closeWidgetModal();
});
document.querySelectorAll("[data-widget-tab]").forEach((btn) => {
  btn.addEventListener("click", () => switchWidgetTab(btn.dataset.widgetTab));
});
$("btn-copy-scriptable").addEventListener("click", async () => {
  if (cachedScriptableCode) {
    const ok = await copyTextSafe(cachedScriptableCode, "Widget script copied! Paste in Scriptable.");
    if (!ok) window.open("/scriptable.js", "_blank", "noopener");
    return;
  }
  try {
    const res = await fetch("/scriptable.js");
    const text = await res.text();
    cachedScriptableCode = text;
    const ok = await copyTextSafe(text, "Widget script copied! Paste in Scriptable.");
    if (!ok) window.open("/scriptable.js", "_blank", "noopener");
  } catch {
    showToast("Could not load script — open Raw Script link");
  }
});
$("rss-category-select").addEventListener("change", updateRssUrlDisplay);
$("btn-copy-rss").addEventListener("click", () => {
  copyTextSafe($("rss-url-input").value, "RSS feed URL copied");
});
$("btn-search-toggle").addEventListener("click", () => setDrawerOpen(!state.drawerOpen, !state.drawerOpen));
$("btn-filters-toggle").addEventListener("click", () => setDrawerOpen(!state.drawerOpen, false));
$("btn-clear-search").addEventListener("click", () => {
  state.query = "";
  $("search-input").value = "";
  $("search-input").focus();
  render();
});
$("btn-toggle-highlights").addEventListener("click", () => {
  state.highlightsOpen = !state.highlightsOpen;
  localStorage.setItem(STORAGE_HERO, state.highlightsOpen ? "0" : "1");
  renderHighlights();
});

$("btn-filter-unread").addEventListener("click", () => {
  state.hideRead = true;
  state.activeIndex = 0;
  persistState();
  render();
});
$("btn-filter-all-read").addEventListener("click", () => {
  state.hideRead = false;
  state.activeIndex = 0;
  persistState();
  render();
});
$("btn-mark-all-read").addEventListener("click", markVisibleAllRead);
$("btn-empty-show-read").addEventListener("click", () => {
  state.hideRead = false;
  persistState();
  render();
});
$("btn-empty-reset-read").addEventListener("click", () => {
  const prev = [...state.read];
  state.read.clear();
  persistState();
  render();
  showToast("Reset read history", () => {
    prev.forEach((id) => state.read.add(id));
    persistState();
    render();
  });
});
$("toast-undo").addEventListener("click", () => {
  if (typeof undoHandler === "function") {
    const fn = undoHandler;
    undoHandler = null;
    $("toast").classList.remove("show");
    fn();
  }
});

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

window.addEventListener("scroll", updateScrollProgress, { passive: true });

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !$("widget-modal").classList.contains("hidden")) {
    closeWidgetModal();
    return;
  }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    setDrawerOpen(true, true);
    return;
  }
  const tag = (e.target?.tagName || "").toLowerCase();
  if (tag === "input" || tag === "textarea" || tag === "select") {
    if (e.key === "Escape") {
      e.target.blur();
      setDrawerOpen(false);
    }
    return;
  }
  if (e.key === "/") {
    e.preventDefault();
    setDrawerOpen(true, true);
  } else if (e.key === "u" || e.key === "U") {
    state.hideRead = !state.hideRead;
    persistState();
    render();
    showToast(state.hideRead ? "Showing unread only" : "Showing all items");
  } else if (e.key === "j" || e.key === "J" || e.key === "ArrowDown") {
    if (state.mode === "scroll") { e.preventDefault(); scrollToCard(1); }
  } else if (e.key === "k" || e.key === "K" || e.key === "ArrowUp") {
    if (state.mode === "scroll") { e.preventDefault(); scrollToCard(-1); }
  } else if (e.key === "v" || e.key === "V") {
    state.mode = state.mode === "scroll" ? "briefing" : "scroll";
    render();
    showToast(`${state.mode === "scroll" ? "Scroll" : "Briefing"} view`);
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
    const shell = document.querySelector(`.swipe-shell[data-shell-id="${CSS.escape(active.id)}"]`);
    markItemReadWithAnimation(active.id, shell);
  }
});

initTheme();
loadEditionsAndNews();
