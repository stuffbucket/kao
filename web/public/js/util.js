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

// ===== Agent icons (brand SVGs from simple-icons, 14×14) =====
const AGENT_ICONS = {
  copilot: `<svg class="agent-icon" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg"><path d="M23.922 16.997C23.061 18.492 18.063 22.02 12 22.02 5.937 22.02.939 18.492.078 16.997A.641.641 0 0 1 0 16.741v-2.869a.883.883 0 0 1 .053-.22c.372-.935 1.347-2.292 2.605-2.656.167-.429.414-1.055.644-1.517a10.098 10.098 0 0 1-.052-1.086c0-1.331.282-2.499 1.132-3.368.397-.406.89-.717 1.474-.952C7.255 2.937 9.248 1.98 11.978 1.98c2.731 0 4.767.957 6.166 2.093.584.235 1.077.546 1.474.952.85.869 1.132 2.037 1.132 3.368 0 .368-.014.733-.052 1.086.23.462.477 1.088.644 1.517 1.258.364 2.233 1.721 2.605 2.656a.841.841 0 0 1 .053.22v2.869a.641.641 0 0 1-.078.256Zm-11.75-5.992h-.344a4.359 4.359 0 0 1-.355.508c-.77.947-1.918 1.492-3.508 1.492-1.725 0-2.989-.359-3.782-1.259a2.137 2.137 0 0 1-.085-.104L4 11.746v6.585c1.435.779 4.514 2.179 8 2.179 3.486 0 6.565-1.4 8-2.179v-6.585l-.098-.104s-.033.045-.085.104c-.793.9-2.057 1.259-3.782 1.259-1.59 0-2.738-.545-3.508-1.492a4.359 4.359 0 0 1-.355-.508Zm2.328 3.25c.549 0 1 .451 1 1v2c0 .549-.451 1-1 1-.549 0-1-.451-1-1v-2c0-.549.451-1 1-1Zm-5 0c.549 0 1 .451 1 1v2c0 .549-.451 1-1 1-.549 0-1-.451-1-1v-2c0-.549.451-1 1-1Zm3.313-6.185c.136 1.057.403 1.913.878 2.497.442.544 1.134.938 2.344.938 1.573 0 2.292-.337 2.657-.751.384-.435.558-1.15.558-2.361 0-1.14-.243-1.847-.705-2.319-.477-.488-1.319-.862-2.824-1.025-1.487-.161-2.192.138-2.533.529-.269.307-.437.808-.438 1.578v.021c0 .265.021.562.063.893Zm-1.626 0c.042-.331.063-.628.063-.894v-.02c-.001-.77-.169-1.271-.438-1.578-.341-.391-1.046-.69-2.533-.529-1.505.163-2.347.537-2.824 1.025-.462.472-.705 1.179-.705 2.319 0 1.211.175 1.926.558 2.361.365.414 1.084.751 2.657.751 1.21 0 1.902-.394 2.344-.938.475-.584.742-1.44.878-2.497Z"/></svg>`,
  claude: `<svg class="agent-icon" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg"><path d="M17.3041 3.541h-3.6718l6.696 16.918H24Zm-10.6082 0L0 20.459h3.7442l1.3693-3.5527h7.0052l1.3693 3.5528h3.7442L10.5363 3.5409Zm-.3712 10.2232 2.2914-5.9456 2.2914 5.9456Z"/></svg>`,
  openai: `<svg class="agent-icon" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg"><path d="M22.2819 9.8211a5.9847 5.9847 0 0 0-.5157-4.9108 6.0462 6.0462 0 0 0-6.5098-2.9A6.0651 6.0651 0 0 0 4.9807 4.1818a5.9847 5.9847 0 0 0-3.9977 2.9 6.0462 6.0462 0 0 0 .7427 7.0966 5.98 5.98 0 0 0 .511 4.9107 6.051 6.051 0 0 0 6.5146 2.9001A5.9847 5.9847 0 0 0 13.2599 24a6.0557 6.0557 0 0 0 5.7718-4.2058 5.9894 5.9894 0 0 0 3.9977-2.9001 6.0557 6.0557 0 0 0-.7475-7.0729zm-9.022 12.6081a4.4755 4.4755 0 0 1-2.8764-1.0408l.1419-.0804 4.7783-2.7582a.7948.7948 0 0 0 .3927-.6813v-6.7369l2.02 1.1686a.071.071 0 0 1 .038.052v5.5826a4.504 4.504 0 0 1-4.4945 4.4944zm-9.6607-4.1254a4.4708 4.4708 0 0 1-.5346-3.0137l.142.0852 4.783 2.7582a.7712.7712 0 0 0 .7806 0l5.8428-3.3685v2.3324a.0804.0804 0 0 1-.0332.0615L9.74 19.9502a4.4992 4.4992 0 0 1-6.1408-1.6464zM2.3408 7.8956a4.485 4.485 0 0 1 2.3655-1.9728V11.6a.7664.7664 0 0 0 .3879.6765l5.8144 3.3543-2.0201 1.1685a.0757.0757 0 0 1-.071 0l-4.8303-2.7865A4.504 4.504 0 0 1 2.3408 7.872zm16.5963 3.8558L13.1038 8.364 15.1192 7.2a.0757.0757 0 0 1 .071 0l4.8303 2.7913a4.4944 4.4944 0 0 1-.6765 8.1042v-5.6772a.79.79 0 0 0-.407-.667zm2.0107-3.0231l-.142-.0852-4.7735-2.7818a.7759.7759 0 0 0-.7854 0L9.409 9.2297V6.8974a.0662.0662 0 0 1 .0284-.0615l4.8303-2.7866a4.4992 4.4992 0 0 1 6.6802 4.66zM8.3065 12.863l-2.02-1.1638a.0804.0804 0 0 1-.038-.0567V6.0742a4.4992 4.4992 0 0 1 7.3757-3.4537l-.142.0805L8.704 5.459a.7948.7948 0 0 0-.3927.6813zm1.0976-2.3654l2.602-1.4998 2.6069 1.4998v2.9994l-2.5974 1.4997-2.6067-1.4997Z"/></svg>`,
  figma: `<svg class="agent-icon" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg"><path d="M15.852 8.981h-4.588V0h4.588c2.476 0 4.49 2.014 4.49 4.49s-2.014 4.491-4.49 4.491zM12.735 7.51h3.117c1.665 0 3.019-1.355 3.019-3.019s-1.355-3.019-3.019-3.019h-3.117V7.51zm0 1.471H8.148c-2.476 0-4.49-2.014-4.49-4.49S5.672 0 8.148 0h4.588v8.981zm-4.587-7.51c-1.665 0-3.019 1.355-3.019 3.019s1.354 3.02 3.019 3.02h3.117V1.471H8.148zm4.587 15.019H8.148c-2.476 0-4.49-2.014-4.49-4.49s2.014-4.49 4.49-4.49h4.588v8.98zM8.148 8.981c-1.665 0-3.019 1.355-3.019 3.019s1.355 3.019 3.019 3.019h3.117V8.981H8.148zM8.172 24c-2.489 0-4.515-2.014-4.515-4.49s2.014-4.49 4.49-4.49h4.588v4.441c0 2.503-2.047 4.539-4.563 4.539zm-.024-7.51a3.023 3.023 0 0 0-3.019 3.019c0 1.665 1.365 3.019 3.044 3.019 1.705 0 3.093-1.376 3.093-3.068v-2.97H8.148zm7.704 0h-.098c-2.476 0-4.49-2.014-4.49-4.49s2.014-4.49 4.49-4.49h.098c2.476 0 4.49 2.014 4.49 4.49s-2.014 4.49-4.49 4.49zm-.097-7.509c-1.665 0-3.019 1.355-3.019 3.019s1.355 3.019 3.019 3.019h.098c1.665 0 3.019-1.355 3.019-3.019s-1.355-3.019-3.019-3.019h-.098z"/></svg>`,
};

export function agentIcon(name) {
  return AGENT_ICONS[name] || "";
}
