// ===== State & API =====

export const state = {
  allProjects: [],
  allCollections: [],
  locations: [],
  starred: [],
  filter: "all",
  sortMode: "recent",
  viewMode: "grid",
  searchQuery: "",
  config: { port: 3945, locations: [], starred: [] },
  configPath: "",
};

export async function loadConfig() {
  try {
    const res = await fetch("/api/config");
    const data = await res.json();
    state.config = data.config;
    state.configPath = data.configPath;
  } catch (_) {}
}

export async function loadProjects() {
  try {
    const res = await fetch("/api/projects");
    const data = await res.json();
    state.allProjects = data.projects;
    state.allCollections = data.collections;
    state.locations = data.locations || [];
    state.starred = data.starred || [];
  } catch (_) {}
}

export async function saveConfig(cfg) {
  const res = await fetch("/api/config", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(cfg),
  });
  if (!res.ok) throw new Error("save failed");
  const data = await res.json();
  state.config = data.config;
  state.configPath = data.configPath;
}

export async function toggleStar(path, star) {
  const res = await fetch("/api/star", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ path, star }),
  });
  if (!res.ok) throw new Error("star failed");
  const data = await res.json();
  state.starred = data.starred || [];
  state.config.starred = state.starred;
}

export async function fetchTree(dirPath) {
  const res = await fetch(`/api/projects/tree?path=${encodeURIComponent(dirPath)}`);
  return res.json();
}

export async function fetchReadme(dirPath) {
  const res = await fetch(`/api/projects/readme?path=${encodeURIComponent(dirPath)}`);
  return res.json();
}

export async function fetchFile(filePath) {
  const res = await fetch(`/api/projects/file?path=${encodeURIComponent(filePath)}`);
  return res.json();
}

export async function fetchGitStatus(dirPath) {
  const res = await fetch(`/api/projects/git?path=${encodeURIComponent(dirPath)}`);
  return res.json();
}

export async function initGitRepo(dirPath) {
  const res = await fetch(`/api/projects/git/init?path=${encodeURIComponent(dirPath)}`, { method: "POST" });
  if (!res.ok) throw new Error("git init failed");
  return res.json();
}

// -- NavStack --
export const nav = { stack: [], index: -1, _suppressed: false };
const _navListeners = [];

export function onNav(fn) { _navListeners.push(fn); }

export function navPush(entry) {
  if (nav._suppressed) return;
  nav.stack.length = nav.index + 1;
  nav.stack.push(entry);
  nav.index = nav.stack.length - 1;
}

export function navBack() {
  if (nav.index <= 0) return false;
  nav.index--;
  nav._suppressed = true;
  for (const fn of _navListeners) fn(nav.stack[nav.index]);
  nav._suppressed = false;
  return true;
}

export function navForward() {
  if (nav.index >= nav.stack.length - 1) return false;
  nav.index++;
  nav._suppressed = true;
  for (const fn of _navListeners) fn(nav.stack[nav.index]);
  nav._suppressed = false;
  return true;
}
