// ===== App entry point =====

import { loadConfig, loadProjects } from "./state.js";
import { render, renderSidebar, initProjectList } from "./projects.js";
import { initDetail } from "./detail.js";
import { initSettings } from "./settings.js";

initProjectList();
initDetail();
initSettings();

(async () => {
  await loadConfig();
  await loadProjects();
  renderSidebar();
  render();
})();
