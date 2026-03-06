// ===== Settings modal + collections popover + location popover =====

import { state, saveConfig, loadProjects } from "./state.js";
import { esc } from "./util.js";
import { render, renderSidebar } from "./projects.js";

// --- Settings modal (port only) ---

function openSettings() {
  document.getElementById("cfg-port").value = state.config.port;
  document.getElementById("cfg-path").textContent = state.configPath;
  renderAccounts();
  document.getElementById("settings-overlay").classList.add("open");
}

function closeSettings() {
  document.getElementById("settings-overlay").classList.remove("open");
}

// --- Collections popover ---

let editLocations = [];

function getActiveLocation() {
  return editLocations[0];
}

function openPopover() {
  editLocations = JSON.parse(JSON.stringify(state.config.locations));
  renderPopoverCollections();
  const btn = document.getElementById("btn-collections");
  const rect = btn.getBoundingClientRect();
  const pop = document.getElementById("collections-popover");
  pop.style.display = "flex";
  pop.style.left = Math.min(rect.left, window.innerWidth - 340) + "px";
  pop.style.top = (rect.bottom + 4) + "px";
}

function closePopover() {
  document.getElementById("collections-popover").style.display = "none";
}

function renderPopoverCollections() {
  const loc = getActiveLocation();
  const el = document.getElementById("popover-collections");
  if (!loc) {
    el.innerHTML = '<div style="color:var(--fg-subtle);font-size:12px;padding:8px 0">No location configured</div>';
    return;
  }
  el.innerHTML = loc.collections.map((c, i) => `
    <div class="popover-row">
      <span class="popover-row-path" title="${esc(c)}">${esc(c)}</span>
      <button class="popover-row-remove" data-idx="${i}" title="Remove">&times;</button>
    </div>
  `).join("");
}

async function persistLocations() {
  await saveConfig({ locations: editLocations });
  await loadProjects();
  renderSidebar();
  render();
}

// --- Location popover ---

let locPopoverTarget = null;

function openLocPopover(locationId, anchorEl) {
  editLocations = JSON.parse(JSON.stringify(state.config.locations));
  locPopoverTarget = editLocations.find(l => l.id === locationId);
  if (!locPopoverTarget) return;

  document.getElementById("loc-popover-title").textContent = locPopoverTarget.displayName;
  renderLocPopoverBody();

  const rect = anchorEl.getBoundingClientRect();
  const pop = document.getElementById("location-popover");
  pop.style.display = "flex";
  pop.style.left = Math.min(rect.left, window.innerWidth - 340) + "px";
  pop.style.top = (rect.bottom + 4) + "px";
}

function closeLocPopover() {
  document.getElementById("location-popover").style.display = "none";
  locPopoverTarget = null;
}

function renderLocPopoverBody() {
  if (!locPopoverTarget) return;
  const el = document.getElementById("loc-popover-body");
  el.innerHTML = `
    <div style="margin-bottom:var(--sp-2)">
      <label style="font-size:11px;font-weight:600;color:var(--fg-subtle);text-transform:uppercase;letter-spacing:0.04em;display:block;margin-bottom:4px">Display Name</label>
      <input type="text" class="popover-input" id="loc-display-name" value="${esc(locPopoverTarget.displayName)}" style="width:100%;margin-bottom:var(--sp-2)">
    </div>
    <div>
      <label style="font-size:11px;font-weight:600;color:var(--fg-subtle);text-transform:uppercase;letter-spacing:0.04em;display:block;margin-bottom:4px">Type</label>
      <span style="font-size:12px;color:var(--fg-muted);text-transform:capitalize">${esc(locPopoverTarget.type)}</span>
    </div>
  `;
}

// --- Accounts display ---

function renderAccounts() {
  const el = document.getElementById("cfg-accounts");
  const accounts = state.config.accounts || [];
  if (accounts.length === 0) {
    el.innerHTML = '<div style="color:var(--fg-subtle);font-size:12px;padding:4px 0">No accounts discovered yet</div>';
    return;
  }
  el.innerHTML = accounts.map(a => {
    const label = a.email ? `${esc(a.name || "")} &lt;${esc(a.email)}&gt;` : esc(a.name || a.user || "");
    const detail = a.host ? esc(a.host) : "";
    const badge = a.source ? `<span style="font-size:10px;color:var(--fg-subtle);padding:1px 6px;border:1px solid var(--border);border-radius:99px">${esc(a.source)}</span>` : "";
    return `<div style="display:flex;align-items:center;gap:8px;padding:4px 0;font-size:12px">
      <span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${label}${detail ? " · " + detail : ""}</span>
      ${badge}
    </div>`;
  }).join("");
}

// --- Init ---

export function initSettings() {
  const overlay = document.getElementById("settings-overlay");

  // Settings modal
  document.getElementById("btn-settings").addEventListener("click", openSettings);
  document.getElementById("btn-close-settings").addEventListener("click", closeSettings);
  document.getElementById("btn-cancel-settings").addEventListener("click", closeSettings);
  overlay.addEventListener("click", e => { if (e.target === overlay) closeSettings(); });

  document.getElementById("btn-save-settings").addEventListener("click", async () => {
    const port = parseInt(document.getElementById("cfg-port").value) || state.config.port;
    try {
      await saveConfig({ port });
      closeSettings();
    } catch (_) {
      alert("Failed to save settings");
    }
  });

  // Accounts
  renderAccounts();
  document.getElementById("btn-discover-accounts").addEventListener("click", async () => {
    const btn = document.getElementById("btn-discover-accounts");
    btn.textContent = "Discovering\u2026";
    btn.disabled = true;
    try {
      const res = await fetch("/api/accounts/discover", { method: "POST" });
      const data = await res.json();
      state.config.accounts = data.accounts || [];
      renderAccounts();
    } catch (_) {}
    btn.textContent = "Discover accounts";
    btn.disabled = false;
  });

  // Collections popover
  document.getElementById("btn-collections").addEventListener("click", e => {
    e.stopPropagation();
    const pop = document.getElementById("collections-popover");
    if (pop.style.display === "flex") {
      closePopover();
    } else {
      closeLocPopover();
      openPopover();
    }
  });

  document.getElementById("popover-close").addEventListener("click", closePopover);

  document.getElementById("popover-collections").addEventListener("click", async e => {
    const btn = e.target.closest("[data-idx]");
    if (!btn) return;
    const loc = getActiveLocation();
    if (!loc) return;
    loc.collections.splice(parseInt(btn.dataset.idx), 1);
    renderPopoverCollections();
    await persistLocations();
  });

  document.getElementById("popover-add-btn").addEventListener("click", async () => {
    const input = document.getElementById("popover-new-path");
    const val = input.value.trim();
    if (!val) return;
    let loc = getActiveLocation();
    if (!loc) {
      editLocations.push({ id: "local", displayName: "Local", type: "local", collections: [] });
      loc = editLocations[0];
    }
    if (!loc.collections.includes(val)) {
      loc.collections.push(val);
      renderPopoverCollections();
      input.value = "";
      await persistLocations();
    }
  });

  document.getElementById("popover-new-path").addEventListener("keydown", e => {
    if (e.key === "Enter") document.getElementById("popover-add-btn").click();
  });

  // Location popover — delegated click on sidebar-locations
  document.getElementById("sidebar-locations").addEventListener("click", e => {
    const btn = e.target.closest(".sidebar-location-menu");
    if (!btn) return;
    e.stopPropagation();
    closePopover();
    const locId = btn.dataset.locationId;
    const pop = document.getElementById("location-popover");
    if (pop.style.display === "flex" && locPopoverTarget && locPopoverTarget.id === locId) {
      closeLocPopover();
    } else {
      openLocPopover(locId, btn);
    }
  });

  document.getElementById("loc-popover-close").addEventListener("click", closeLocPopover);

  // Save display name on blur/change
  document.getElementById("loc-popover-body").addEventListener("change", async e => {
    if (e.target.id === "loc-display-name" && locPopoverTarget) {
      const val = e.target.value.trim();
      if (val && val !== locPopoverTarget.displayName) {
        locPopoverTarget.displayName = val;
        document.getElementById("loc-popover-title").textContent = val;
        await persistLocations();
      }
    }
  });

  // Remove location
  document.getElementById("loc-popover-remove").addEventListener("click", async () => {
    if (!locPopoverTarget) return;
    if (editLocations.length <= 1) return; // keep at least one
    const idx = editLocations.findIndex(l => l.id === locPopoverTarget.id);
    if (idx >= 0) {
      editLocations.splice(idx, 1);
      closeLocPopover();
      await persistLocations();
    }
  });

  // Dismiss popovers on outside click
  document.addEventListener("click", e => {
    if (!e.target.closest("#collections-popover") && !e.target.closest("#btn-collections")) {
      closePopover();
    }
    if (!e.target.closest("#location-popover") && !e.target.closest(".sidebar-location-menu")) {
      closeLocPopover();
    }
  });

  document.addEventListener("keydown", e => {
    if (e.key === "Escape") { closePopover(); closeLocPopover(); }
  });
}
