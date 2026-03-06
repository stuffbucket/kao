// ===== Project detail view (VS Code-like) =====

import { fetchTree, fetchReadme, fetchFile } from "./state.js";
import { faceFor, colorFor, esc, fileIcon } from "./util.js";

const CHEVRON = `<svg class="pd-tree-chevron" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M6 4l4 4-4 4"/></svg>`;

let currentProject = null;
let openTabs = [];       // [{id, label, projectPath}]
let activeTabId = null;

// ===== Navigation =====

export function openProject(project) {
  currentProject = project;
  document.querySelector(".app").style.display = "none";
  document.getElementById("project-detail").style.display = "flex";
  document.getElementById("pd-sidebar-title").textContent = project.name.toUpperCase();
  document.getElementById("pd-status-lang").textContent = project.language || "";
  document.getElementById("pd-status-branch").textContent = project.git?.branch || (project.hasGit ? "main" : "");

  // Open a welcome tab for this project
  const tabId = "welcome:" + project.path;
  if (!openTabs.find(t => t.id === tabId)) {
    openTabs.push({ id: tabId, label: project.name, projectPath: project.path });
  }
  activateTab(tabId);
  loadFileTree(project.path);
  loadTerminalHint(project);
}

export function closeDetail() {
  document.getElementById("project-detail").style.display = "none";
  document.querySelector(".app").style.display = "flex";
  currentProject = null;
  openTabs = [];
  activeTabId = null;
}

// ===== Tabs =====

function activateTab(tabId) {
  activeTabId = tabId;
  renderTabs();
  const tab = openTabs.find(t => t.id === tabId);
  if (!tab) return;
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
  const bar = document.getElementById("pd-tabbar");
  const home = `<button class="pd-tab-home" id="pd-tab-home" title="Home">
    <svg width="15" height="15" viewBox="0 0 16 16" fill="currentColor"><path d="M8 1.4L1 7v7.5a.5.5 0 00.5.5H6v-4h4v4h4.5a.5.5 0 00.5-.5V7L8 1.4z"/></svg>
  </button>`;
  const tabs = openTabs.map(t => {
    const active = t.id === activeTabId ? " active" : "";
    return `
      <div class="pd-tab${active}" data-tab-id="${esc(t.id)}">
        <span class="pd-tab-icon">\uD83D\uDCC4</span>
        <span class="pd-tab-label">${esc(t.label)}</span>
        <button class="pd-tab-close" data-tab-close="${esc(t.id)}" title="Close">&times;</button>
      </div>`;
  }).join("");
  bar.innerHTML = home + tabs;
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

function loadTerminalHint(project) {
  const el = document.getElementById("pd-terminal");
  el.innerHTML = `<span class="pd-term-prompt">user@kao</span> <span class="pd-term-dir">${esc(project.path)}</span>\n<span class="pd-term-prompt">$</span> <span class="pd-term-cursor">\u258B</span>`;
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
  const tabId = "file:" + filePath;
  if (!openTabs.find(t => t.id === tabId)) {
    openTabs.push({ id: tabId, label: fileName, filePath });
  }
  activateTab(tabId);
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

// ===== Event Wiring =====

export function initDetail() {
  // Back button in activity bar
  document.getElementById("pd-btn-back").addEventListener("click", closeDetail);

  // Escape key
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && currentProject) closeDetail();
  });

  // Tab bar: home, activate, close
  document.getElementById("pd-tabbar").addEventListener("click", e => {
    // Home button in tab bar
    if (e.target.closest("#pd-tab-home")) { closeDetail(); return; }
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
  document.getElementById("pd-tabbar").addEventListener("auxclick", e => {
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
      window.open("vscode://file" + encodeURI(path), "_self");
    } else if (action === "terminal") {
      navigator.clipboard.writeText("cd " + path).catch(() => {});
      const orig = btn.innerHTML;
      btn.textContent = "Copied cd command!";
      setTimeout(() => { btn.innerHTML = orig; }, 1500);
    } else if (action === "finder") {
      fetch("/api/open", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ path }) }).catch(() => {});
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
}
