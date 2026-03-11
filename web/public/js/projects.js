// ===== Project list view (sidebar + grid/list + context menu) =====

import { state, loadProjects, toggleStar, navPush, onNav } from "./state.js";
import { faceFor, colorFor, bgGradient, esc } from "./util.js";
import { openProject, updateNavButtons } from "./detail.js";

// --- Helpers ---

function isStarred(path) {
  return state.starred.includes(path);
}

function filtered() {
  let list = state.allProjects;
  if (state.filter === "starred") {
    list = list.filter(p => isStarred(p.path));
  } else if (state.filter === "git") {
    list = list.filter(p => p.hasGit);
  } else if (state.filter.startsWith("location:")) {
    const locId = state.filter.slice(9);
    const loc = state.locations.find(l => l.id === locId);
    if (loc) {
      list = list.filter(p => loc.collections.some(c => p.path.startsWith(c + "/")));
    }
  } else if (state.filter.startsWith("collection:")) {
    const col = state.filter.slice(11);
    list = list.filter(p => p.path.startsWith(col + "/"));
  }
  if (state.sortMode === "alpha") {
    list = [...list].sort((a, b) => a.name.localeCompare(b.name));
  }
  return list;
}

function applySearch() {
  const q = state.searchQuery.toLowerCase();
  const gridEl = document.getElementById("card-grid");
  const listEl = document.getElementById("list-view");
  const emptyEl = document.getElementById("empty");
  const sectionEl = document.getElementById("grid-section");
  const labelEl = document.getElementById("section-label");
  let visible = 0;

  for (const el of [gridEl, listEl]) {
    for (const node of el.querySelectorAll("[data-path]")) {
      const path = node.dataset.path;
      const p = state.allProjects.find(pr => pr.path === path);
      const match = !q || (p && (
        p.name.toLowerCase().includes(q) ||
        (p.language && p.language.toLowerCase().includes(q))
      ));
      node.style.display = match ? "" : "none";
      if (match && el === gridEl) visible++;
    }
  }

  if (visible === 0 && q) {
    emptyEl.style.display = "flex";
    sectionEl.style.display = "none";
    emptyEl.innerHTML = `
      <div class="face">\uFF08\uFF5E\uFE4F\uFF5E\uFF09</div>
      <div class="msg">No projects found</div>`;
  } else {
    emptyEl.style.display = visible === 0 ? "flex" : "none";
    sectionEl.style.display = visible === 0 ? "none" : "block";
    labelEl.textContent = `${visible} project${visible !== 1 ? "s" : ""}`;
  }
}

// --- Sidebar rendering ---

const LOCATION_COLORS = [
  "hsl(217 70% 50%)", "hsl(270 50% 50%)", "hsl(160 50% 42%)",
  "hsl(340 60% 50%)", "hsl(30 75% 50%)", "hsl(200 60% 45%)",
];

export function renderSidebar() {
  renderLocations();
  renderStarred();
  renderSidebarCollections();
}

function renderLocations() {
  const el = document.getElementById("sidebar-locations");
  el.innerHTML = state.locations.map((loc, i) => {
    const color = LOCATION_COLORS[i % LOCATION_COLORS.length];
    const initials = loc.displayName.slice(0, 2).toUpperCase();
    const badge = loc.type === "cloud" ? "cloud" : "local";
    const active = state.filter === "location:" + loc.id ? " active" : "";
    return `
      <div class="sidebar-location${active}" data-location-id="${esc(loc.id)}" data-location-filter="${esc(loc.id)}">
        <div class="sidebar-location-avatar" style="background:${color}">${esc(initials)}</div>
        <span class="sidebar-location-name">${esc(loc.displayName)}</span>
        <span class="sidebar-location-badge">${badge}</span>
        <button class="sidebar-location-menu" data-location-id="${esc(loc.id)}" title="Manage location"><svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><circle cx="3" cy="8" r="1.25"/><circle cx="8" cy="8" r="1.25"/><circle cx="13" cy="8" r="1.25"/></svg></button>
      </div>`;
  }).join("");
}

function renderStarred() {
  const section = document.getElementById("sidebar-starred-section");
  const ul = document.getElementById("sidebar-starred");
  const starredProjects = state.allProjects.filter(p => isStarred(p.path));
  if (starredProjects.length === 0) {
    section.style.display = "none";
    return;
  }
  section.style.display = "block";
  ul.innerHTML = starredProjects.map(p => `
    <li data-path="${esc(p.path)}">
      <svg class="star-icon" width="14" height="14" viewBox="0 0 16 16" fill="currentColor" stroke="none"><path d="M8 1.5l2 4.1 4.5.6-3.3 3.2.8 4.5L8 11.6l-4 2.3.8-4.5L1.5 6.2l4.5-.6z"/></svg>
      ${esc(p.name)}
    </li>
  `).join("");
}

export function renderSidebarCollections() {
  const el = document.getElementById("sidebar-collections");
  el.innerHTML = state.allCollections.map(c => {
    const name = c.split("/").filter(Boolean).pop() || c;
    return `<li data-collection="${esc(c)}"><svg class="coll-icon" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M2 4.5V12a1.5 1.5 0 001.5 1.5h9A1.5 1.5 0 0014 12V6a1.5 1.5 0 00-1.5-1.5H8L6.5 3H3.5A1.5 1.5 0 002 4.5z"/></svg> ${esc(name)}</li>`;
  }).join("");
}

// --- Cards ---

export function render() {
  const projects = filtered();
  const gridEl = document.getElementById("card-grid");
  const listEl = document.getElementById("list-view");
  const emptyEl = document.getElementById("empty");
  const sectionEl = document.getElementById("grid-section");
  const labelEl = document.getElementById("section-label");

  if (projects.length === 0) {
    emptyEl.style.display = "flex";
    sectionEl.style.display = "none";
    emptyEl.innerHTML = `
      <div class="face">（～﹏～）</div>
      <div class="msg">No projects found</div>`;
    return;
  }

  emptyEl.style.display = "none";
  sectionEl.style.display = "block";
  labelEl.textContent = `${projects.length} project${projects.length !== 1 ? "s" : ""}`;

  // Group by location for sectioned display
  const sections = groupByLocation(projects);
  const useSection = sections.length > 1;

  gridEl.innerHTML = (useSection
    ? sections.map(s => `
      <div class="content-section">
        <div class="section-title">${esc(s.label)}</div>
        <div class="card-grid-inner">${s.projects.map(cardHTML).join("")}</div>
      </div>`).join("")
    : projects.map(cardHTML).join(""));

  listEl.innerHTML = (useSection
    ? sections.map(s => `
      <div class="content-section">
        <div class="section-title">${esc(s.label)}</div>
        ${s.projects.map(listRowHTML).join("")}
      </div>`).join("")
    : projects.map(listRowHTML).join(""));

  gridEl.classList.toggle("hidden", state.viewMode === "list");
  listEl.classList.toggle("active", state.viewMode === "list");

  applySearch();
}

function groupByLocation(projects) {
  const groups = [];
  const byLoc = new Map();
  for (const loc of state.locations) {
    for (const col of loc.collections) {
      for (const p of projects) {
        if (p.path.startsWith(col + "/")) {
          if (!byLoc.has(loc.id)) {
            const entry = { label: loc.displayName, projects: [] };
            byLoc.set(loc.id, entry);
            groups.push(entry);
          }
          byLoc.get(loc.id).projects.push(p);
        }
      }
    }
  }
  // Uncategorized
  const assigned = new Set(groups.flatMap(g => g.projects.map(p => p.path)));
  const rest = projects.filter(p => !assigned.has(p.path));
  if (rest.length) groups.push({ label: "Other", projects: rest });
  return groups;
}

function locationFor(p) {
  for (const loc of state.locations) {
    for (const col of loc.collections) {
      if (p.path.startsWith(col + "/")) return loc.displayName;
    }
  }
  return "";
}

function cardHTML(p) {
  const starred = isStarred(p.path);
  const loc = locationFor(p);
  return `
    <div class="card" data-path="${esc(p.path)}" title="${esc(p.path)}">
      <div class="card-thumb" style="background:${bgGradient(p.name)}">
        <div class="face">${faceFor(p.name)}</div>
        ${loc ? `<span class="card-location"><svg width="10" height="10" viewBox="0 0 16 16" fill="currentColor"><path d="M8 0C4.7 0 2 2.7 2 6c0 4.5 6 10 6 10s6-5.5 6-10c0-3.3-2.7-6-6-6zm0 8.5a2.5 2.5 0 110-5 2.5 2.5 0 010 5z"/></svg> ${esc(loc)}</span>` : ""}
        <button class="card-star${starred ? " starred" : ""}" data-star-path="${esc(p.path)}" title="${starred ? "Unstar" : "Star"}">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="${starred ? "currentColor" : "none"}" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M8 1.5l2 4.1 4.5.6-3.3 3.2.8 4.5L8 11.6l-4 2.3.8-4.5L1.5 6.2l4.5-.6z"/></svg>
        </button>
      </div>
      <div class="card-info">
        ${p.language ? `<span class="card-lang-dot" style="background:${colorFor(p.language)}"></span>` : ""}
        <div class="card-meta">
          <div class="card-name">${esc(p.name)}</div>
          <div class="card-detail">${p.language || ""} · ${p.modifiedAgo}</div>
        </div>
        ${p.hasGit ? `<span class="card-git">⎇</span>` : ""}
      </div>
    </div>`;
}

function listRowHTML(p) {
  const starred = isStarred(p.path);
  return `
    <div class="list-row" data-path="${esc(p.path)}" title="${esc(p.path)}">
      <div class="list-face">${faceFor(p.name)}</div>
      <div class="list-name">${esc(p.name)}</div>
      <div class="list-lang">${p.language || ""}</div>
      <div class="list-time">${p.modifiedAgo}</div>
      <div class="list-star${starred ? " starred" : ""}" data-star-path="${esc(p.path)}">
        <svg width="12" height="12" viewBox="0 0 16 16" fill="${starred ? "currentColor" : "none"}" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M8 1.5l2 4.1 4.5.6-3.3 3.2.8 4.5L8 11.6l-4 2.3.8-4.5L1.5 6.2l4.5-.6z"/></svg>
      </div>
    </div>`;
}

// --- Context menu ---

let ctxTarget = null;

function showContextMenu(x, y, project) {
  ctxTarget = project;
  const starred = isStarred(project.path);
  const menu = document.getElementById("ctx-menu");
  menu.innerHTML = `
    <div class="ctx-menu-item" data-action="open">Open detail</div>
    <div class="ctx-menu-item" data-action="editor">Open in Editor</div>
    <div class="ctx-menu-item" data-action="terminal">Open in Terminal</div>
    <div class="ctx-menu-item" data-action="finder">Reveal in Finder</div>
    <div class="ctx-menu-sep"></div>
    <div class="ctx-menu-item" data-action="copy">Copy path</div>
    <div class="ctx-menu-item" data-action="star"><svg width="14" height="14" viewBox="0 0 16 16" fill="${starred ? "currentColor" : "none"}" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;margin-right:4px"><path d="M8 1.5l2 4.1 4.5.6-3.3 3.2.8 4.5L8 11.6l-4 2.3.8-4.5L1.5 6.2l4.5-.6z"/></svg>${starred ? "Unstar" : "Star"}</div>
  `;
  // Position, keep in viewport
  menu.style.display = "block";
  const mw = menu.offsetWidth, mh = menu.offsetHeight;
  menu.style.left = Math.min(x, window.innerWidth - mw - 8) + "px";
  menu.style.top = Math.min(y, window.innerHeight - mh - 8) + "px";
}

function hideContextMenu() {
  document.getElementById("ctx-menu").style.display = "none";
  ctxTarget = null;
}

async function handleCtxAction(action) {
  if (!ctxTarget) return;
  if (action === "open") {
    openProject(ctxTarget);
  } else if (["editor", "terminal", "finder"].includes(action)) {
    fetch("/api/open", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ path: ctxTarget.path, target: action }) }).catch(() => {});
  } else if (action === "copy") {
    navigator.clipboard.writeText(ctxTarget.path).catch(() => {});
  } else if (action === "star") {
    const starred = isStarred(ctxTarget.path);
    await toggleStar(ctxTarget.path, !starred);
    updateStarUI(ctxTarget.path, !starred);
    renderSidebar();
  }
  hideContextMenu();
}

// --- Star click handler ---

async function handleStarClick(e) {
  const btn = e.target.closest("[data-star-path]");
  if (!btn) return;
  e.stopPropagation();
  e.preventDefault();
  const path = btn.dataset.starPath;
  const starred = isStarred(path);
  await toggleStar(path, !starred);
  updateStarUI(path, !starred);
  renderSidebar();
}

function updateStarUI(path, starred) {
  for (const btn of document.querySelectorAll(`[data-star-path="${CSS.escape(path)}"]`)) {
    btn.classList.toggle("starred", starred);
    const svg = btn.querySelector("svg");
    if (svg) svg.setAttribute("fill", starred ? "currentColor" : "none");
    btn.title = starred ? "Unstar" : "Star";
  }
}

// --- Init ---

export function initProjectList() {
  // Push initial section to navstack
  navPush({ type: "section", filter: "all", title: "Recents" });

  // Sidebar nav
  document.querySelector(".sidebar-nav").addEventListener("click", e => {
    const li = e.target.closest("li[data-filter]");
    if (!li) return;
    document.querySelectorAll(".sidebar-nav li, .sidebar-collections li, .sidebar-starred li, .sidebar-location").forEach(l => l.classList.remove("active"));
    li.classList.add("active");
    state.filter = li.dataset.filter === "all-projects" ? "all" : li.dataset.filter;
    const title = li.textContent.trim();
    document.getElementById("topbar-title").textContent = title;
    navPush({ type: "section", filter: state.filter, title });
    updateNavButtons();
    render();
  });

  // Sidebar collections click
  document.getElementById("sidebar-collections").addEventListener("click", e => {
    const li = e.target.closest("li[data-collection]");
    if (!li) return;
    document.querySelectorAll(".sidebar-nav li, .sidebar-collections li, .sidebar-starred li, .sidebar-location").forEach(l => l.classList.remove("active"));
    li.classList.add("active");
    state.filter = "collection:" + li.dataset.collection;
    const title = li.textContent.trim();
    document.getElementById("topbar-title").textContent = title;
    navPush({ type: "section", filter: state.filter, title });
    updateNavButtons();
    render();
  });

  // Sidebar location click (filter by location)
  document.getElementById("sidebar-locations").addEventListener("click", e => {
    if (e.target.closest(".sidebar-location-menu")) return; // handled by settings.js
    const loc = e.target.closest("[data-location-filter]");
    if (!loc) return;
    const locId = loc.dataset.locationFilter;
    const location = state.locations.find(l => l.id === locId);
    if (!location) return;
    document.querySelectorAll(".sidebar-nav li, .sidebar-collections li, .sidebar-starred li, .sidebar-location").forEach(l => l.classList.remove("active"));
    loc.classList.add("active");
    state.filter = "location:" + locId;
    const title = location.displayName;
    document.getElementById("topbar-title").textContent = title;
    navPush({ type: "section", filter: state.filter, title });
    updateNavButtons();
    render();
  });

  // Sidebar starred click
  document.getElementById("sidebar-starred").addEventListener("click", e => {
    const li = e.target.closest("li[data-path]");
    if (!li) return;
    const project = state.allProjects.find(p => p.path === li.dataset.path);
    if (project) openProject(project);
  });

  // Sort tabs
  document.querySelector(".topbar-tabs").addEventListener("click", e => {
    const tab = e.target.closest("[data-sort]");
    if (!tab) return;
    document.querySelectorAll(".topbar-tab").forEach(t => t.classList.remove("active"));
    tab.classList.add("active");
    state.sortMode = tab.dataset.sort;
    render();
  });

  // View toggle
  document.getElementById("btn-grid").addEventListener("click", () => {
    state.viewMode = "grid";
    document.getElementById("btn-grid").classList.add("active");
    document.getElementById("btn-list").classList.remove("active");
    render();
  });
  document.getElementById("btn-list").addEventListener("click", () => {
    state.viewMode = "list";
    document.getElementById("btn-list").classList.add("active");
    document.getElementById("btn-grid").classList.remove("active");
    render();
  });

  // Search (lightweight visibility toggle, no DOM rebuild)
  document.getElementById("search").addEventListener("input", e => {
    state.searchQuery = e.target.value;
    applySearch();
  });

  // Card click → open detail (skip star button clicks)
  document.getElementById("content").addEventListener("click", e => {
    if (e.target.closest("[data-star-path]")) return; // handled separately
    const card = e.target.closest("[data-path]");
    if (!card) return;
    const project = state.allProjects.find(p => p.path === card.dataset.path);
    if (project) openProject(project);
  });

  // Star toggle on cards
  document.getElementById("content").addEventListener("click", handleStarClick);

  // Context menu on right-click
  document.getElementById("content").addEventListener("contextmenu", e => {
    const card = e.target.closest("[data-path]");
    if (!card) return;
    e.preventDefault();
    const project = state.allProjects.find(p => p.path === card.dataset.path);
    if (project) showContextMenu(e.clientX, e.clientY, project);
  });

  // Context menu actions
  document.getElementById("ctx-menu").addEventListener("click", e => {
    const item = e.target.closest("[data-action]");
    if (item) handleCtxAction(item.dataset.action);
  });

  // Dismiss context menu
  document.addEventListener("click", e => {
    if (!e.target.closest("#ctx-menu")) hideContextMenu();
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape") hideContextMenu();
  });

  // NavStack listener — restore section state on back/forward
  onNav(entry => {
    if (entry.type !== "section") return;
    state.filter = entry.filter;
    document.getElementById("topbar-title").textContent = entry.title;
    document.querySelectorAll(".sidebar-nav li, .sidebar-collections li, .sidebar-starred li, .sidebar-location").forEach(l => l.classList.remove("active"));
    if (entry.filter.startsWith("location:")) {
      const locId = entry.filter.slice(9);
      const el = document.querySelector(`[data-location-filter="${locId}"]`);
      if (el) el.classList.add("active");
    } else if (entry.filter.startsWith("collection:")) {
      const col = entry.filter.slice(11);
      const li = document.querySelector(`li[data-collection="${col}"]`);
      if (li) li.classList.add("active");
    } else {
      const filterAttr = entry.filter === "all" ? "all" : entry.filter;
      const li = document.querySelector(`li[data-filter="${filterAttr}"]`);
      if (li) li.classList.add("active");
    }
    render();
  });
}
