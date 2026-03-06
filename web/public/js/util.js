// ===== Shared utilities =====

// Language colors aligned with VS Code / GitHub linguist
export const LANG_COLORS = {
  Swift:        "#f05138",
  TypeScript:   "#3178c6",
  JavaScript:   "#f1e05a",
  Python:       "#3572A5",
  Rust:         "#dea584",
  Go:           "#00ADD8",
  Ruby:         "#701516",
  Java:         "#b07219",
  Kotlin:       "#A97BFF",
  C:            "#555555",
  "C++":        "#f34b7d",
  "C#":         "#178600",
  Zig:          "#ec915c",
  Lua:          "#000080",
  Shell:        "#89e051",
  Make:         "#427819",
  Docker:       "#384d54",
  PHP:          "#4F5D95",
  R:            "#198CE7",
  Scala:        "#c22d40",
  Clojure:      "#db5855",
  Elixir:       "#6e4a7e",
  Erlang:       "#B83998",
  Haskell:      "#5e5086",
  OCaml:        "#3be133",
  Nim:          "#ffc200",
  Dart:         "#00B4AB",
  Vue:          "#41b883",
  Svelte:       "#ff3e00",
  Terraform:    "#7B42BC",
  HCL:          "#844FBA",
  SQL:          "#e38c00",
  Protobuf:     "#5882CE",
  Perl:         "#0298c3",
  Nix:          "#7e7eff",
  Julia:        "#a270ba",
  "Objective-C":"#438eff",
};

const KAO_FACES = [
  "\uFF08\uFF3E\u203F\uFF3E\uFF09","\uFF08\uFF3E\u1D17\uFF3E\uFF1B\uFF09",
  "\uFF08\uFF3E\u25BD\uFF3E\uFF09","\uFF08\u2022\uFF3F\u2022\uFF09",
  "\uFF08\u2299o\u2299\uFF09","\uFF08\uFFE3\uFF3F\uFFE3\uFF09",
  "\uFF08\u00B4\uFF65\uFF3F\uFF65\uFF09","\uFF08\uFF1B\uFE4F\uFF1B\uFF09",
  "\uFF08\uFF1E\uFE4F\uFF1C\uFF09","\uFF08\uFF5E\uFE4F\uFF5E\uFF09",
  "\uFF08\u00AC\u203F\u00AC\uFF09","\uFF08\uFF40\uFE3F\u00B4\uFF09",
];

export function stableHash(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export function faceFor(name) {
  return KAO_FACES[stableHash(name) % KAO_FACES.length];
}

export function colorFor(lang) {
  return LANG_COLORS[lang] || "#888";
}

export function bgGradient(name) {
  const h = stableHash(name) % 360;
  const h2 = (h + 30) % 360;
  const h3 = (h + 60) % 360;
  return `linear-gradient(135deg, hsl(${h},42%,90%) 0%, hsl(${h2},38%,85%) 50%, hsl(${h3},35%,80%) 100%)`;
}

export function esc(s) {
  const d = document.createElement("div");
  d.textContent = s;
  return d.innerHTML;
}

// SVG file icons with VS Code Seti theme colors
// Each returns an SVG string with the appropriate color baked in
function _ic(color, paths) {
  return `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="${color}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
}

// Shapes
const _codePaths = `<path d="M5.5 4L2 8l3.5 4M10.5 4L14 8l-3.5 4"/>`;
const _filePaths = `<path d="M9.5 1.5H4a1 1 0 00-1 1v11a1 1 0 001 1h8a1 1 0 001-1V5L9.5 1.5z"/><path d="M9.5 1.5V5H13"/>`;
const _cfgPaths  = `<circle cx="8" cy="8" r="2"/><path d="M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2M3.4 3.4l1.4 1.4M11.2 11.2l1.4 1.4M3.4 12.6l1.4-1.4M11.2 4.8l1.4-1.4"/>`;
const _imgPaths  = `<rect x="2" y="2" width="12" height="12" rx="1.5"/><circle cx="5.5" cy="5.5" r="1"/><path d="M14 10.5l-3-3L4 14"/>`;
const _lockPaths = `<rect x="3.5" y="7" width="9" height="6.5" rx="1.5"/><path d="M5.5 7V5a2.5 2.5 0 015 0v2"/>`;
const _termPaths = `<path d="M2 12l4-4-4-4M8 12h6"/>`;
const _pkgPaths  = `<path d="M2 4.5L8 1.5l6 3v7l-6 3-6-3z"/><path d="M2 4.5L8 8M8 8v6.5M8 8l6-3.5"/>`;
const _mdPaths   = `<rect x="1.5" y="3" width="13" height="10" rx="1"/><path d="M4 10V6l2 2.5L8 6v4M11 10V7.5l1.5 1.5M11 7.5L9.5 9"/>`;
const _gitPaths  = `<circle cx="8" cy="3.5" r="1.5"/><circle cx="8" cy="12.5" r="1.5"/><circle cx="12" cy="8" r="1.5"/><path d="M8 5v2.5a2 2 0 002 2h.5M8 11V9"/>`;
const _dbPaths   = `<ellipse cx="8" cy="4" rx="5" ry="2"/><path d="M3 4v8c0 1.1 2.2 2 5 2s5-.9 5-2V4"/><path d="M3 8c0 1.1 2.2 2 5 2s5-.9 5-2"/>`;
const _keyPaths  = `<circle cx="6" cy="6" r="3.5"/><path d="M8.5 8.5l4 4M11 11l1.5 1.5M10 12.5l1.5 1.5"/>`;

// Seti color map (from VS Code Seti icon theme)
const SETI = {
  js:     "#cbcb41", ts:     "#519aba", jsx:    "#cbcb41", tsx:    "#519aba",
  mjs:    "#cbcb41", cjs:    "#cbcb41",
  go:     "#519aba", py:     "#519aba", rb:     "#cc3e44", rs:    "#dea584",
  swift:  "#e37933", java:   "#cc3e44", kt:     "#7f52ff", c:     "#519aba",
  h:      "#a074c4", cpp:    "#519aba", cc:     "#519aba", hpp:   "#a074c4",
  cs:     "#596706", zig:    "#ec915c", lua:    "#519aba",
  php:    "#a074c4", r:      "#519aba", scala:  "#cc3e44", clj:   "#8dc149",
  ex:     "#a074c4", erl:    "#cc3e44", hs:     "#a074c4", ml:    "#e37933",
  nim:    "#cbcb41", dart:   "#519aba", vue:    "#8dc149", svelte:"#cc3e44",
  sh:     "#4d5a5e", bash:   "#4d5a5e", zsh:    "#4d5a5e", fish:  "#4d5a5e",
  tf:     "#a074c4", hcl:    "#a074c4", sql:    "#e37933", proto: "#519aba",
  pl:     "#519aba", m:      "#519aba", nix:    "#7e7eff",
  html:   "#e37933", css:    "#519aba", scss:   "#cc3e44", less:  "#519aba",
  json:   "#cbcb41", yaml:   "#a074c4", yml:    "#a074c4", toml:  "#4d5a5e",
  xml:    "#e37933",
  md:     "#519aba", txt:    "#d4d7d6",
  png:    "#a074c4", jpg:    "#a074c4", jpeg:   "#a074c4", gif:   "#a074c4",
  svg:    "#cbcb41", ico:    "#cbcb41", webp:   "#a074c4",
  lock:   "#4d5a5e", sum:    "#4d5a5e", mod:    "#519aba",
  env:    "#cbcb41", conf:   "#6d8086", cfg:    "#6d8086", ini:   "#6d8086",
};

// Build icon lookup tables
const _fileIcons = {};
const _codeExts = [
  "go","js","ts","jsx","tsx","mjs","cjs","py","rb","rs","swift",
  "java","kt","kts","c","cpp","cc","cxx","cs","zig","lua","php",
  "r","scala","clj","ex","exs","erl","hs","ml","nim","dart",
  "vue","svelte","pl","m","nix","html","css","scss","less",
];
const _cfgExts = ["json","yaml","yml","toml","xml","conf","cfg","ini","env"];
const _imgExts = ["png","jpg","jpeg","gif","svg","ico","webp"];
const _termExts = ["sh","bash","zsh","fish"];
const _lockExts = ["lock","sum"];
const _dbExts = ["sql"];

for (const e of _codeExts) _fileIcons["." + e] = _ic(SETI[e] || "#d4d7d6", _codePaths);
for (const e of _cfgExts)  _fileIcons["." + e] = _ic(SETI[e] || "#6d8086", _cfgPaths);
for (const e of _imgExts)  _fileIcons["." + e] = _ic(SETI[e] || "#a074c4", _imgPaths);
for (const e of _termExts) _fileIcons["." + e] = _ic(SETI[e] || "#4d5a5e", _termPaths);
for (const e of _lockExts) _fileIcons["." + e] = _ic(SETI[e] || "#4d5a5e", _lockPaths);
for (const e of _dbExts)   _fileIcons["." + e] = _ic(SETI[e] || "#e37933", _dbPaths);
_fileIcons[".md"]    = _ic(SETI.md, _mdPaths);
_fileIcons[".txt"]   = _ic(SETI.txt, _filePaths);
_fileIcons[".mod"]   = _ic(SETI.mod, _pkgPaths);
_fileIcons[".h"]     = _ic(SETI.h, _codePaths);
_fileIcons[".hpp"]   = _ic(SETI.hpp, _codePaths);
_fileIcons[".tf"]    = _ic(SETI.tf, _cfgPaths);
_fileIcons[".hcl"]   = _ic(SETI.hcl, _cfgPaths);
_fileIcons[".proto"] = _ic(SETI.proto, _pkgPaths);

const _nameIcons = {
  "Makefile":      _ic("#e37933", _cfgPaths),
  "Dockerfile":    _ic("#519aba", _cfgPaths),
  "docker-compose.yml": _ic("#519aba", _cfgPaths),
  "docker-compose.yaml": _ic("#519aba", _cfgPaths),
  ".gitignore":    _ic("#cc3e44", _gitPaths),
  ".git":          _ic("#cc3e44", _gitPaths),
  ".gitmodules":   _ic("#cc3e44", _gitPaths),
  ".env":          _ic("#cbcb41", _cfgPaths),
  "LICENSE":       _ic("#cbcb41", _keyPaths),
  "LICENSE.md":    _ic("#cbcb41", _keyPaths),
  "README.md":     _ic("#519aba", _mdPaths),
  "readme.md":     _ic("#519aba", _mdPaths),
  "package.json":  _ic("#8dc149", _pkgPaths),
  "tsconfig.json": _ic("#519aba", _cfgPaths),
  "go.mod":        _ic("#519aba", _pkgPaths),
  "go.sum":        _ic("#4d5a5e", _lockPaths),
  "Cargo.toml":    _ic("#dea584", _pkgPaths),
  "Cargo.lock":    _ic("#4d5a5e", _lockPaths),
  "Gemfile":       _ic("#cc3e44", _pkgPaths),
  "Gemfile.lock":  _ic("#4d5a5e", _lockPaths),
  "requirements.txt": _ic("#519aba", _filePaths),
  "pyproject.toml":   _ic("#519aba", _pkgPaths),
};

const _defaultIcon = _ic("#d4d7d6", _filePaths);

export function fileIcon(name) {
  if (_nameIcons[name]) return _nameIcons[name];
  const ext = name.includes(".") ? name.slice(name.lastIndexOf(".")) : "";
  return _fileIcons[ext] || _defaultIcon;
}

// ===== Agent icons (monoline, 14×14) =====
const AGENT_ICONS = {
  copilot: `<svg class="agent-icon" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><path d="M8 1C5.2 1 3 3 3 5.5V8c0 1.5.7 2.8 1.8 3.6L6 13v2h4v-2l1.2-1.4C12.3 10.8 13 9.5 13 8V5.5C13 3 10.8 1 8 1z"/><circle cx="6" cy="7" r="1"/><circle cx="10" cy="7" r="1"/></svg>`,
  claude: `<svg class="agent-icon" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><path d="M8 1L2 4.5v7L8 15l6-3.5v-7L8 1z"/><path d="M8 5v6M5.5 6.5L8 8l2.5-1.5"/></svg>`,
  openai: `<svg class="agent-icon" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><path d="M8 1a7 7 0 100 14A7 7 0 008 1z"/><path d="M5 6.5L8 4l3 2.5M5 9.5L8 12l3-2.5M3.5 8h9"/></svg>`,
  figma: `<svg class="agent-icon" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="1" width="4" height="4" rx="2"/><rect x="9" y="1" width="4" height="4" rx="2"/><rect x="3" y="6" width="4" height="4" rx="2"/><circle cx="11" cy="8" r="2"/><path d="M3 11a2 2 0 002 2h2V10H5a2 2 0 00-2 1z"/></svg>`,
};

export function agentIcon(name) {
  return AGENT_ICONS[name] || "";
}
