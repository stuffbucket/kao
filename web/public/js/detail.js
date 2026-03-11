// ===== Project detail view (VS Code-like) =====

import { fetchTree, fetchReadme, fetchFile, nav, navPush, navBack, navForward, onNav } from "./state.js";
import { faceFor, colorFor, esc, fileIcon } from "./util.js";

const CHEVRON = `<svg class="pd-tree-chevron" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M6 4l4 4-4 4"/></svg>`;

let currentProject = null;
let openTabs = [];       // [{id, label, project}]
let activeTabId = null;

// Terminal instances cached per project path.
// Map<string, {term, socket, fit, observer}>
const termCache = new Map();

// ===== Navigation =====

export function openProject(project) {
  navPush({ type: "project", project });
  openProjectInternal(project);
  updateNavButtons();
}

function openProjectInternal(project) {
  const app = document.querySelector(".app");
  const pd = document.getElementById("project-detail");

  if (pd.style.display !== "flex") {
    app.style.display = "none";
    pd.style.display = "flex";
    pd.style.opacity = "0";
    pd.style.transform = "scale(0.98) translateY(6px)";
    pd.offsetHeight;
    pd.style.transition = "opacity 0.3s cubic-bezier(0.22, 1, 0.36, 1), transform 0.3s cubic-bezier(0.22, 1, 0.36, 1)";
    pd.style.opacity = "1";
    pd.style.transform = "scale(1) translateY(0)";
  }

  // Add a welcome tab for this project (preserving existing tabs).
  const tabId = "welcome:" + project.path;
  if (!openTabs.find(t => t.id === tabId)) {
    openTabs.push({ id: tabId, label: project.name, project });
  }
  activateTab(tabId);
}

export function closeDetail() {
  // Tear down all cached terminals.
  for (const entry of termCache.values()) {
    if (entry.observer) entry.observer.disconnect();
    if (entry.socket) entry.socket.close();
    if (entry.term) entry.term.dispose();
  }
  termCache.clear();

  const pd = document.getElementById("project-detail");
  const app = document.querySelector(".app");

  pd.style.transition = "opacity 0.2s ease, transform 0.2s ease";
  pd.style.opacity = "0";
  pd.style.transform = "scale(0.98) translateY(6px)";

  setTimeout(() => {
    pd.style.display = "none";
    pd.style.transition = "";
    pd.style.transform = "";
    app.style.display = "flex";
    currentProject = null;
    openTabs = [];
    activeTabId = null;
  }, 200);
}

// Navigate to the project list without destroying open tabs or terminals.
function goHome() {
  const pd = document.getElementById("project-detail");
  const app = document.querySelector(".app");

  pd.style.transition = "opacity 0.2s ease, transform 0.2s ease";
  pd.style.opacity = "0";
  pd.style.transform = "scale(0.98) translateY(6px)";

  setTimeout(() => {
    pd.style.display = "none";
    pd.style.transition = "";
    pd.style.transform = "";
    app.style.display = "flex";
  }, 200);
}

// ===== Tabs =====

function activateTab(tabId) {
  activeTabId = tabId;
  renderTabs();
  const tab = openTabs.find(t => t.id === tabId);
  if (!tab) return;

  // Switch project context if the tab belongs to a different project.
  const tabProject = tab.project;
  if (tabProject && (!currentProject || currentProject.path !== tabProject.path)) {
    currentProject = tabProject;
    document.getElementById("pd-sidebar-title").textContent = tabProject.name.toUpperCase();
    document.getElementById("pd-status-lang").textContent = tabProject.language || "";
    document.getElementById("pd-status-branch").textContent = tabProject.git?.branch || (tabProject.hasGit ? "main" : "");
    loadFileTree(tabProject.path);
    showTerminalForProject(tabProject);
  }

  if (tab.id.startsWith("welcome:")) {
    if (currentProject) renderProjectWelcome(currentProject);
  } else if (tab.id.startsWith("file:")) {
    renderFileTab(tab);
  }
}

function closeTab(tabId) {
  const idx = openTabs.findIndex(t => t.id === tabId);
  if (idx === -1) return;
  openTabs.splice(idx, 1);

  if (openTabs.length === 0) {
    closeDetail();
    return;
  }
  if (activeTabId === tabId) {
    const next = openTabs[Math.min(idx, openTabs.length - 1)];
    activateTab(next.id);
  } else {
    renderTabs();
  }
}

function renderTabs() {
  const bar = document.getElementById("pd-tabs");
  // Show project name prefix when tabs span multiple projects.
  const projectPaths = new Set(openTabs.map(t => t.project?.path).filter(Boolean));
  const multiProject = projectPaths.size > 1;
  const tabs = openTabs.map(t => {
    const active = t.id === activeTabId ? " active" : "";
    const prefix = multiProject && t.project ? `<span class="pd-tab-project">${esc(t.project.name)}</span>` : "";
    return `
      <div class="pd-tab${active}" data-tab-id="${esc(t.id)}">
        <span class="pd-tab-icon">\uD83D\uDCC4</span>
        ${prefix}<span class="pd-tab-label">${esc(t.label)}</span>
        <button class="pd-tab-close" data-tab-close="${esc(t.id)}" title="Close">&times;</button>
      </div>`;
  }).join("");
  bar.innerHTML = tabs;
}

// ===== Welcome content =====

let readmeRaw = "";
let readmeHtml = "";
let readmeFileName = "";
let readmeEditMode = false;

async function renderProjectWelcome(project) {
  const el = document.getElementById("pd-editor");
  const face = faceFor(project.name);
  const langBadge = project.language
    ? `<span class="pd-badge" style="background:${colorFor(project.language)}">${esc(project.language)}</span>`
    : "";
  const gitBadge = project.hasGit
    ? `<span class="pd-badge pd-badge-git">\u238B Git</span>`
    : "";

  readmeRaw = "";
  readmeHtml = "";
  readmeFileName = "";
  readmeEditMode = false;

  let readmeSection = "";
  try {
    const data = await fetchReadme(project.path);
    if (data.found) {
      readmeRaw = data.content;
      readmeHtml = data.html || "";
      readmeFileName = data.name;
      readmeSection = `
        <div class="pd-readme-section">
          <div class="pd-readme-header">
            <span class="pd-readme-filename">${esc(data.name)}</span>
            <button class="pd-readme-toggle" id="readme-toggle" title="Toggle edit mode">
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M11.5 1.5l3 3L5 14H2v-3z"/><path d="M9.5 3.5l3 3"/></svg>
              Edit
            </button>
          </div>
          <div class="pd-readme-rendered" id="readme-rendered">
            <div class="gfm">${readmeHtml || `<pre>${esc(readmeRaw)}</pre>`}</div>
          </div>
          <textarea class="pd-readme-source" id="readme-source" style="display:none" readonly>${esc(readmeRaw)}</textarea>
        </div>`;
    }
  } catch (_) {}

  el.innerHTML = `
    <div class="pd-welcome">
      <div class="pd-welcome-face">${face}</div>
      <h1 class="pd-welcome-title">${esc(project.name)}</h1>
      <div class="pd-welcome-badges">${langBadge} ${gitBadge}</div>
      <div class="pd-welcome-path">${esc(project.path)}</div>
      <div class="pd-welcome-time">Last modified ${project.modifiedAgo}</div>
      <div class="pd-actions">
        <button class="pd-action-btn pd-action-primary" data-action="vscode">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M11.7.3l3.3 2.5v10.4l-3.3 2.5L0 11.3l1.5-1.2 10.2 3v-10L1.5 5.9 0 4.7 11.7.3z"/></svg>
          Open in VS Code
        </button>
        <button class="pd-action-btn" data-action="terminal">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M0 2v12h16V2H0zm15 11H1V3h14v10zM5.6 8L2 11.6l.7.7L6.3 8.7V8L2.7 4.4 2 5.1 5.6 8z"/><path d="M7 10h5v1H7z"/></svg>
          Open in Terminal
        </button>
        <button class="pd-action-btn" data-action="finder">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M1.5 1h6l1 1H15v12H1V1.5l.5-.5zM2 2v11h12V3H8.3l-1-1H2z"/></svg>
          Reveal in Finder
        </button>
        <button class="pd-action-btn" data-action="copy">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M4 4v-3h9v9h-3v3H1V4h3zm1-2v2h4v5h2V2H5zm-3 5v5h7V7H2z"/></svg>
          Copy Path
        </button>
      </div>
      ${readmeSection}
    </div>
  `;

  // Rewrite relative image URLs in the rendered README to go through our proxy
  const gfm = el.querySelector(".gfm");
  if (gfm) {
    for (const img of gfm.querySelectorAll("img")) {
      const src = img.getAttribute("src");
      if (src && !src.startsWith("http://") && !src.startsWith("https://") && !src.startsWith("data:") && !src.startsWith("/")) {
        img.src = `/api/projects/image?project=${encodeURIComponent(project.path)}&path=${encodeURIComponent(src)}`;
      }
    }
  }
}

const TERM_THEME = {
  background: "#1e1e2e",
  foreground: "#cdd6f4",
  cursor: "#f5e0dc",
  selectionBackground: "#585b7066",
  black: "#45475a",
  red: "#f38ba8",
  green: "#a6e3a1",
  yellow: "#f9e2af",
  blue: "#89b4fa",
  magenta: "#f5c2e7",
  cyan: "#94e2d5",
  white: "#bac2de",
  brightBlack: "#585b70",
  brightRed: "#f38ba8",
  brightGreen: "#a6e3a1",
  brightYellow: "#f9e2af",
  brightBlue: "#89b4fa",
  brightMagenta: "#f5c2e7",
  brightCyan: "#94e2d5",
  brightWhite: "#a6adc8",
};

// Show (or create) the terminal instance for a project.
// Each project gets its own xterm + WebSocket, cached in termCache.
function showTerminalForProject(project) {
  const el = document.getElementById("pd-terminal");

  // Detach any currently-visible terminal without destroying it.
  for (const [, entry] of termCache) {
    if (entry.term.element?.parentNode === el) {
      el.removeChild(entry.term.element);
    }
  }
  el.innerHTML = "";

  const key = project.path;
  let entry = termCache.get(key);

  if (entry) {
    // Re-attach existing terminal.
    el.appendChild(entry.term.element);
    if (entry.fit) entry.fit.fit();
    return;
  }

  // Create new terminal instance.
  const XTerm = window.Terminal?.Terminal ?? window.Terminal;
  const XFit = window.FitAddon?.FitAddon ?? window.FitAddon;
  const XLinks = window.WebLinksAddon?.WebLinksAddon ?? window.WebLinksAddon;
  if (!XTerm) {
    el.textContent = "Terminal not available (xterm.js failed to load)";
    return;
  }

  const term = new XTerm({
    cursorBlink: true,
    fontSize: 13,
    fontFamily: '"SF Mono", "Fira Code", Menlo, monospace',
    theme: TERM_THEME,
  });

  const fit = XFit ? new XFit() : null;
  if (fit) term.loadAddon(fit);
  if (XLinks) term.loadAddon(new XLinks());

  term.open(el);
  if (fit) fit.fit();

  // WebSocket connection
  const proto = location.protocol === "https:" ? "wss:" : "ws:";
  const ws = new WebSocket(`${proto}//${location.host}/api/terminal?dir=${encodeURIComponent(project.path)}`);
  ws.binaryType = "arraybuffer";

  ws.addEventListener("open", () => {
    const resizeMsg = new Uint8Array([0x01, ...new TextEncoder().encode(JSON.stringify({ cols: term.cols, rows: term.rows }))]);
    ws.send(resizeMsg);
  });

  ws.addEventListener("message", (ev) => {
    if (ev.data instanceof ArrayBuffer) {
      term.write(new Uint8Array(ev.data));
    } else {
      term.write(ev.data);
    }
  });

  ws.addEventListener("close", () => {
    term.write("\r\n\x1b[90m[session ended]\x1b[0m\r\n");
  });

  term.onData((data) => {
    if (ws.readyState === WebSocket.OPEN) ws.send(data);
  });

  term.onBinary((data) => {
    if (ws.readyState === WebSocket.OPEN) {
      const buf = new Uint8Array(data.length);
      for (let i = 0; i < data.length; i++) buf[i] = data.charCodeAt(i);
      ws.send(buf);
    }
  });

  term.onResize(({ cols, rows }) => {
    if (ws.readyState === WebSocket.OPEN) {
      const resizeMsg = new Uint8Array([0x01, ...new TextEncoder().encode(JSON.stringify({ cols, rows }))]);
      ws.send(resizeMsg);
    }
  });

  const observer = fit ? new ResizeObserver(() => fit.fit()) : null;
  if (observer) observer.observe(el);

  termCache.set(key, { term, socket: ws, fit, observer });
}

// ===== File Tree =====

async function loadFileTree(dirPath) {
  const el = document.getElementById("pd-tree");
  el.innerHTML = `<div class="pd-tree-loading">Loading\u2026</div>`;
  try {
    const data = await fetchTree(dirPath);
    el.innerHTML = "";
    for (const entry of data.entries) {
      el.appendChild(makeTreeNode(entry, dirPath, 0));
    }
  } catch (_) {
    el.innerHTML = `<div class="pd-tree-loading">Failed to load</div>`;
  }
}

function makeTreeNode(entry, parentPath, depth) {
  const fullPath = parentPath + "/" + entry.name;
  const node = document.createElement("div");
  node.className = "pd-tree-node";

  const row = document.createElement("div");
  row.className = "pd-tree-row";
  row.style.paddingLeft = (12 + depth * 16) + "px";

  if (entry.isDir) {
    row.innerHTML = `<span class="pd-tree-icon">${CHEVRON}</span><span class="pd-tree-name">${esc(entry.name)}</span>`;
    row.addEventListener("click", () => toggleTreeDir(node, fullPath, depth));
  } else {
    const icon = fileIcon(entry.name);
    row.innerHTML = `<span class="pd-tree-indent"></span><span class="pd-tree-icon">${icon}</span><span class="pd-tree-name">${esc(entry.name)}</span>`;
    row.addEventListener("click", () => openFileTab(fullPath, entry.name));
  }

  node.appendChild(row);
  return node;
}

function openFileTab(filePath, fileName) {
  navPush({ type: "file", filePath, fileName, project: currentProject });
  const tabId = "file:" + filePath;
  if (!openTabs.find(t => t.id === tabId)) {
    openTabs.push({ id: tabId, label: fileName, filePath, project: currentProject });
  }
  activateTab(tabId);
  updateNavButtons();
}

async function renderFileTab(tab) {
  const el = document.getElementById("pd-editor");
  el.innerHTML = `<div class="pd-file-loading">Loading\u2026</div>`;
  try {
    const data = await fetchFile(tab.filePath);
    if (data.truncated) {
      el.innerHTML = `<div class="pd-file-notice">File too large to display (>512KB)</div>`;
      return;
    }
    if (data.html) {
      el.innerHTML = `<div class="pd-file-viewer">${data.html}</div>`;
    } else {
      el.innerHTML = `<div class="pd-file-viewer"><pre><code>${esc(data.content)}</code></pre></div>`;
    }
    // Update status bar language
    if (data.language) {
      document.getElementById("pd-status-lang").textContent = data.language;
    }
  } catch (_) {
    el.innerHTML = `<div class="pd-file-notice">Failed to load file</div>`;
  }
}

async function toggleTreeDir(node, dirPath, depth) {
  const chevron = node.querySelector(".pd-tree-chevron");
  const children = node.querySelector(".pd-tree-children");
  if (children) {
    children.remove();
    if (chevron) chevron.classList.remove("open");
    return;
  }
  if (chevron) chevron.classList.add("open");
  try {
    const data = await fetchTree(dirPath);
    const container = document.createElement("div");
    container.className = "pd-tree-children";
    for (const entry of data.entries) {
      container.appendChild(makeTreeNode(entry, dirPath, depth + 1));
    }
    node.appendChild(container);
  } catch (_) {}
}

// ===== Nav button state =====

export function updateNavButtons() {
  const backBtn = document.getElementById("topbar-nav-back");
  const fwdBtn = document.getElementById("topbar-nav-forward");
  if (backBtn) backBtn.disabled = nav.index <= 0;
  if (fwdBtn) fwdBtn.disabled = nav.index >= nav.stack.length - 1;
}

// ===== Event Wiring =====

export function initDetail() {
  // Nav chevrons on topbar
  document.getElementById("topbar-nav-back").addEventListener("click", () => {
    if (!navBack()) goHome();
  });
  document.getElementById("topbar-nav-forward").addEventListener("click", () => {
    navForward();
  });

  // Home button — go back to project list, keep tabs alive
  document.getElementById("pd-btn-home").addEventListener("click", goHome);

  // Escape key
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && currentProject) goHome();
  });

  // Tab bar: activate, close
  document.getElementById("pd-tabs").addEventListener("click", e => {
    const closeBtn = e.target.closest("[data-tab-close]");
    if (closeBtn) {
      e.stopPropagation();
      closeTab(closeBtn.dataset.tabClose);
      return;
    }
    const tab = e.target.closest("[data-tab-id]");
    if (tab) activateTab(tab.dataset.tabId);
  });

  // Middle-click to close tab
  document.getElementById("pd-tabs").addEventListener("auxclick", e => {
    if (e.button !== 1) return;
    const tab = e.target.closest("[data-tab-id]");
    if (tab) closeTab(tab.dataset.tabId);
  });

  // Action buttons (delegated)
  document.getElementById("pd-editor").addEventListener("click", e => {
    const btn = e.target.closest("[data-action]");
    if (!btn || !currentProject) return;
    const action = btn.dataset.action;
    const path = currentProject.path;

    if (action === "vscode") {
      fetch("/api/open", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ path, target: "editor" }) }).catch(() => {});
    } else if (action === "terminal") {
      fetch("/api/open", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ path, target: "terminal" }) }).catch(() => {});
    } else if (action === "finder") {
      fetch("/api/open", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ path, target: "finder" }) }).catch(() => {});
    } else if (action === "copy") {
      navigator.clipboard.writeText(path).catch(() => {});
      const orig = btn.innerHTML;
      btn.textContent = "Copied!";
      setTimeout(() => { btn.innerHTML = orig; }, 1500);
    }
  });

  // README edit/preview toggle (delegated since content is dynamic)
  document.getElementById("pd-editor").addEventListener("click", e => {
    const toggle = e.target.closest("#readme-toggle");
    if (!toggle) return;
    readmeEditMode = !readmeEditMode;
    const rendered = document.getElementById("readme-rendered");
    const source = document.getElementById("readme-source");
    if (!rendered || !source) return;
    if (readmeEditMode) {
      rendered.style.display = "none";
      source.style.display = "block";
      toggle.innerHTML = `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M1 8.5a6.5 6.5 0 0113 0M8 5a3.5 3.5 0 100 7 3.5 3.5 0 000-7z"/><circle cx="8" cy="8.5" r="1.5"/></svg> Preview`;
    } else {
      rendered.style.display = "block";
      source.style.display = "none";
      toggle.innerHTML = `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M11.5 1.5l3 3L5 14H2v-3z"/><path d="M9.5 3.5l3 3"/></svg> Edit`;
    }
  });

  // Sidebar resize handle
  initSidebarResize();

  // Panel (terminal) resize handle
  initPanelResize();

  // NavStack listener — handle project/file/section entries on back/forward
  onNav(entry => {
    if (entry.type === "section") {
      // Navigate back to project list, keep tabs alive.
      if (currentProject) {
        const pd = document.getElementById("project-detail");
        pd.style.display = "none";
        pd.style.transition = "";
        pd.style.transform = "";
        document.querySelector(".app").style.display = "flex";
      }
    } else if (entry.type === "project") {
      openProjectInternal(entry.project);
    } else if (entry.type === "file") {
      if (!currentProject || currentProject.path !== entry.project.path) {
        openProjectInternal(entry.project);
      }
      const tabId = "file:" + entry.filePath;
      if (!openTabs.find(t => t.id === tabId)) {
        openTabs.push({ id: tabId, label: entry.fileName, filePath: entry.filePath, project: entry.project });
      }
      activateTab(tabId);
    }
    updateNavButtons();
  });
}

function initSidebarResize() {
  const handle = document.getElementById("pd-sidebar-resize");
  const sidebar = document.getElementById("pd-sidebar");
  if (!handle || !sidebar) return;

  let startX, startW;

  function onMouseMove(e) {
    const newW = Math.max(160, Math.min(startW + (e.clientX - startX), window.innerWidth * 0.5));
    sidebar.style.width = newW + "px";
  }

  function onMouseUp() {
    handle.classList.remove("dragging");
    document.body.style.cursor = "";
    document.body.style.userSelect = "";
    document.removeEventListener("mousemove", onMouseMove);
    document.removeEventListener("mouseup", onMouseUp);
  }

  handle.addEventListener("mousedown", e => {
    e.preventDefault();
    startX = e.clientX;
    startW = sidebar.offsetWidth;
    handle.classList.add("dragging");
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    document.addEventListener("mousemove", onMouseMove);
    document.addEventListener("mouseup", onMouseUp);
  });
}

function initPanelResize() {
  const handle = document.getElementById("pd-panel-resize");
  const panel = document.getElementById("pd-panel");
  if (!handle || !panel) return;

  let startY, startH;

  function onMouseMove(e) {
    const newH = Math.max(80, Math.min(startH + (startY - e.clientY), window.innerHeight * 0.7));
    panel.style.height = newH + "px";
    const active = currentProject && termCache.get(currentProject.path);
    if (active?.fit) active.fit.fit();
  }

  function onMouseUp() {
    handle.classList.remove("dragging");
    document.body.style.cursor = "";
    document.body.style.userSelect = "";
    document.removeEventListener("mousemove", onMouseMove);
    document.removeEventListener("mouseup", onMouseUp);
    const active = currentProject && termCache.get(currentProject.path);
    if (active?.fit) active.fit.fit();
  }

  handle.addEventListener("mousedown", e => {
    e.preventDefault();
    startY = e.clientY;
    startH = panel.offsetHeight;
    handle.classList.add("dragging");
    document.body.style.cursor = "row-resize";
    document.body.style.userSelect = "none";
    document.addEventListener("mousemove", onMouseMove);
    document.addEventListener("mouseup", onMouseUp);
  });
}
