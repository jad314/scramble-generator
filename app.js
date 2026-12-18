/**
 * Blindfold Scramble Studio
 * Uses official cubing.js ES module CDN distribution for WCA random-state scrambles
 * and strict 2D visualization via Twisty Player.
 */

const THEME_STORAGE_KEY = "bss-theme";
const SCRAMBLE_MODULE_URL = "https://cdn.cubing.net/v0/js/cubing/scramble";
const TWISTY_MODULE_URL = "https://cdn.cubing.net/v0/js/cubing/twisty";

/**
 * Supported events mapped to official cubing.js event IDs and Twisty Player puzzles.
 * All 2BLD and 2MBLD scrambles strictly use eventId: "222".
 */
const EVENT_CONFIG = {
  "2bld": {
    label: "2x2 Blindfolded (2BLD)",
    eventId: "222",
    puzzle: "2x2x2",
    supports2D: true,
    supportsRotation: true,
    defaultCount: 5,
    minCount: 1,
    maxCount: 200,
    defaultExtra: 2,
    isMulti: false,
  },
  "2mbld": {
    label: "2x2 Multi-Blind (2MBLD)",
    eventId: "222",
    puzzle: "2x2x2",
    supports2D: true,
    supportsRotation: true,
    defaultCount: 10,
    minCount: 2,
    maxCount: 200,
    defaultExtra: 0,
    isMulti: true,
  },
  "222": {
    label: "2x2x2",
    eventId: "222",
    puzzle: "2x2x2",
    supports2D: true,
    supportsRotation: false,
    defaultCount: 5,
    minCount: 1,
    maxCount: 200,
    defaultExtra: 2,
    isMulti: false,
  },
  "333": {
    label: "3x3x3",
    eventId: "333",
    puzzle: "3x3x3",
    supports2D: true,
    supportsRotation: false,
    defaultCount: 5,
    minCount: 1,
    maxCount: 200,
    defaultExtra: 2,
    isMulti: false,
  },
  "333bf": {
    label: "3x3 Blindfolded",
    eventId: "333bf",
    puzzle: "3x3x3",
    supports2D: true,
    supportsRotation: false,
    defaultCount: 3,
    minCount: 1,
    maxCount: 200,
    defaultExtra: 2,
    isMulti: false,
  },
  "444": {
    label: "4x4x4",
    eventId: "444",
    puzzle: "4x4x4",
    supports2D: true,
    supportsRotation: false,
    defaultCount: 5,
    minCount: 1,
    maxCount: 200,
    defaultExtra: 2,
    isMulti: false,
  },
  "pyram": {
    label: "Pyraminx",
    eventId: "pyram",
    puzzle: "pyraminx",
    supports2D: true,
    supportsRotation: false,
    defaultCount: 5,
    minCount: 1,
    maxCount: 200,
    defaultExtra: 2,
    isMulti: false,
  },
  "skewb": {
    label: "Skewb",
    eventId: "skewb",
    puzzle: "skewb",
    supports2D: true,
    supportsRotation: false,
    defaultCount: 5,
    minCount: 1,
    maxCount: 200,
    defaultExtra: 2,
    isMulti: false,
  },
};

const ROTATION_AXES = [
  ["x", "x'", "x2"],
  ["y", "y'", "y2"],
  ["z", "z'", "z2"],
];

// Application state
let randomScrambleForEvent = null;
let twistyLoaded = false;
let isGenerating = false;
let currentBatch = null;

// DOM references
const dom = {
  html: document.documentElement,
  engineStatus: document.getElementById("engineStatus"),
  engineStatusText: document.getElementById("engineStatusText"),
  themeToggle: document.getElementById("themeToggle"),
  themeIcon: document.getElementById("themeIcon"),
  themeLabel: document.getElementById("themeLabel"),

  configForm: document.getElementById("configForm"),
  eventSelect: document.getElementById("eventSelect"),
  sessionTitle: document.getElementById("sessionTitle"),
  scrambleCountLabel: document.getElementById("scrambleCountLabel"),
  scrambleCount: document.getElementById("scrambleCount"),
  scrambleCountHint: document.getElementById("scrambleCountHint"),
  extraCountGroup: document.getElementById("extraCountGroup"),
  extraCount: document.getElementById("extraCount"),
  randomOrientationWrapper: document.getElementById("randomOrientationWrapper"),
  randomOrientationToggle: document.getElementById("randomOrientationToggle"),
  showPreviewsToggle: document.getElementById("showPreviewsToggle"),
  generateBtn: document.getElementById("generateBtn"),
  clearBtn: document.getElementById("clearBtn"),

  progressContainer: document.getElementById("progressContainer"),
  progressText: document.getElementById("progressText"),
  progressPercent: document.getElementById("progressPercent"),
  progressBar: document.getElementById("progressBar"),

  resultsSummary: document.getElementById("resultsSummary"),
  copyAllBtn: document.getElementById("copyAllBtn"),
  exportTxtBtn: document.getElementById("exportTxtBtn"),
  exportJsonBtn: document.getElementById("exportJsonBtn"),
  printBtn: document.getElementById("printBtn"),

  sheetHeader: document.getElementById("sheetHeader"),
  sheetTitle: document.getElementById("sheetTitle"),
  sheetMeta: document.getElementById("sheetMeta"),
  sheetRotationNotice: document.getElementById("sheetRotationNotice"),
  emptyState: document.getElementById("emptyState"),
  scrambleList: document.getElementById("scrambleList"),
  toastContainer: document.getElementById("toastContainer"),
};

/**
 * Initialize theme from localStorage (defaults to light mode).
 */
function initTheme() {
  const saved = localStorage.getItem(THEME_STORAGE_KEY);
  const theme = saved === "dark" ? "dark" : "light";
  applyTheme(theme);
}

function applyTheme(theme) {
  dom.html.setAttribute("data-theme", theme);
  localStorage.setItem(THEME_STORAGE_KEY, theme);
  const isDark = theme === "dark";
  dom.themeIcon.textContent = isDark ? "☀️" : "🌙";
  dom.themeLabel.textContent = isDark ? "Light" : "Dark";
}

function toggleTheme() {
  const current = dom.html.getAttribute("data-theme");
  applyTheme(current === "dark" ? "light" : "dark");
}

/**
 * Dynamically load cubing.js modules from the official CDN with error handling.
 */
async function loadCubingEngine() {
  setEngineStatus("loading", "Loading cubing.js...");
  try {
    const scrambleMod = await import(SCRAMBLE_MODULE_URL);
    if (typeof scrambleMod.randomScrambleForEvent !== "function") {
      throw new Error("randomScrambleForEvent export not found.");
    }
    randomScrambleForEvent = scrambleMod.randomScrambleForEvent;

    try {
      await import(TWISTY_MODULE_URL);
      twistyLoaded = true;
    } catch (twistyErr) {
      twistyLoaded = false;
      showToast("2D preview module failed to load. Scrambles still work.", "error");
    }

    setEngineStatus("ready", "Engine Ready (cubing.js)");
  } catch (err) {
    console.error("Failed to load cubing.js:", err);
    setEngineStatus("error", "CDN Load Error");
    dom.generateBtn.disabled = true;
    showToast("Failed to load cubing.js from CDN. Check internet connection.", "error");
  }
}

function setEngineStatus(state, text) {
  dom.engineStatus.className = `status-badge status-${state}`;
  dom.engineStatusText.textContent = text;
}

/**
 * Update form controls when the selected event changes.
 */
function syncFormForEvent() {
  const cfg = EVENT_CONFIG[dom.eventSelect.value];
  if (!cfg) return;

  if (cfg.isMulti) {
    dom.scrambleCountLabel.textContent = "Number of Cubes (2MBLD Attempt)";
    dom.scrambleCount.min = String(cfg.minCount);
    dom.scrambleCount.max = String(cfg.maxCount);
    dom.scrambleCount.value = String(cfg.defaultCount);
    dom.scrambleCountHint.textContent = `Min: ${cfg.minCount}, Max: ${cfg.maxCount}`;
    dom.extraCount.value = "0";
    dom.extraCount.disabled = true;
    dom.extraCountGroup.classList.add("hidden");
  } else {
    dom.scrambleCountLabel.textContent = "Number of Scrambles";
    dom.scrambleCount.min = String(cfg.minCount);
    dom.scrambleCount.max = String(cfg.maxCount);
    dom.scrambleCount.value = String(cfg.defaultCount);
    dom.scrambleCountHint.textContent = `Min: ${cfg.minCount}, Max: ${cfg.maxCount}`;
    dom.extraCount.disabled = false;
    dom.extraCount.value = String(cfg.defaultExtra);
    dom.extraCountGroup.classList.remove("hidden");
  }

  // Random orientation toggle is only for 2BLD and 2MBLD
  if (cfg.supportsRotation) {
    dom.randomOrientationToggle.disabled = false;
    dom.randomOrientationWrapper.classList.remove("hidden");
  } else {
    dom.randomOrientationToggle.checked = false;
    dom.randomOrientationToggle.disabled = true;
    dom.randomOrientationWrapper.classList.add("hidden");
  }
}

/**
 * Generate 0, 1, or 2 random cube rotations with no repeated axis.
 */
function generateRandomRotations() {
  const count = Math.floor(Math.random() * 3); // 0, 1, or 2
  if (count === 0) return "";

  const availableAxes = [...ROTATION_AXES];
  const chosen = [];

  for (let i = 0; i < count; i++) {
    const axisIndex = Math.floor(Math.random() * availableAxes.length);
    const axisMoves = availableAxes.splice(axisIndex, 1)[0];
    const move = axisMoves[Math.floor(Math.random() * axisMoves.length)];
    chosen.push(move);
  }

  return chosen.join(" ");
}

/**
 * Validate numeric inputs before starting batch generation.
 */
function validateInputs() {
  const cfg = EVENT_CONFIG[dom.eventSelect.value];
  const count = Number.parseInt(dom.scrambleCount.value, 10);
  const extra = cfg.isMulti ? 0 : Number.parseInt(dom.extraCount.value, 10);

  if (!Number.isInteger(count) || count < cfg.minCount || count > cfg.maxCount) {
    showToast(`Please enter a valid count between ${cfg.minCount} and ${cfg.maxCount}.`, "error");
    dom.scrambleCount.focus();
    return null;
  }

  if (!cfg.isMulti && (!Number.isInteger(extra) || extra < 0 || extra > 100)) {
    showToast("Extra scrambles must be between 0 and 100.", "error");
    dom.extraCount.focus();
    return null;
  }

  const sessionTitle = dom.sessionTitle.value.trim() || "2x2 Blindfolded Practice";
  return {
    cfg,
    count,
    extra,
    sessionTitle,
    includeRotations: cfg.supportsRotation && dom.randomOrientationToggle.checked,
    showPreviews: dom.showPreviewsToggle.checked,
  };
}

/**
 * Update real generation progress bar.
 */
function updateProgress(completed, total, isMulti) {
  const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
  const itemLabel = isMulti ? "cube" : "scramble";
  dom.progressText.textContent =
    completed < total
      ? `Generating ${itemLabel} ${completed + 1} of ${total}...`
      : `Completed ${total} of ${total} ${itemLabel}s.`;
  dom.progressPercent.textContent = `${pct}%`;
  dom.progressBar.style.width = `${pct}%`;
}

/**
 * Generate a complete scramble batch asynchronously using cubing.js.
 */
async function handleGenerate(event) {
  event.preventDefault();
  if (isGenerating || !randomScrambleForEvent) return;

  const params = validateInputs();
  if (!params) return;

  const { cfg, count, extra, sessionTitle, includeRotations, showPreviews } = params;
  const total = count + extra;

  isGenerating = true;
  dom.generateBtn.disabled = true;
  dom.clearBtn.disabled = true;
  setExportButtonsEnabled(false);

  dom.progressContainer.classList.remove("hidden");
  updateProgress(0, total, cfg.isMulti);

  // Initialize new batch container
  const batch = {
    application: "Blindfold Scramble Studio",
    sessionTitle,
    eventKey: dom.eventSelect.value,
    eventName: cfg.label,
    event: cfg.eventId,
    puzzle: cfg.puzzle,
    supports2D: cfg.supports2D,
    includeRotations,
    generatedAt: new Date().toISOString(),
    scrambles: [],
  };

  currentBatch = batch;
  dom.emptyState.classList.add("hidden");
  dom.scrambleList.innerHTML = "";
  renderSheetHeader(batch);

  const fragmentBuffer = document.createDocumentFragment();
  let hadError = false;

  for (let i = 0; i < total; i++) {
    const isExtra = i >= count;
    try {
      const algObj = await randomScrambleForEvent(cfg.eventId);
      const baseScramble = algObj.toString().trim();
      const appendedRotations = includeRotations ? generateRandomRotations() : "";
      const fullScramble = appendedRotations
        ? `${baseScramble} ${appendedRotations}`
        : baseScramble;

      const entry = {
        number: i + 1,
        scramble: fullScramble,
        baseScramble,
        appendedRotations,
        extra: isExtra,
      };

      batch.scrambles.push(entry);
      const rowEl = createScrambleRow(entry, batch, showPreviews);
      fragmentBuffer.appendChild(rowEl);

      // Flush incrementally so large batches render smoothly
      if (fragmentBuffer.childNodes.length >= 10 || i === total - 1) {
        dom.scrambleList.appendChild(fragmentBuffer);
      }

      updateProgress(i + 1, total, cfg.isMulti);

      // Yield to browser paint loop on large batches
      if (i % 5 === 4) {
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
    } catch (err) {
      hadError = true;
      console.error(`Error generating scramble #${i + 1}:`, err);
      showToast(
        `Generation stopped at scramble #${i + 1}. Keeping ${batch.scrambles.length} generated scrambles.`,
        "error"
      );
      break;
    }
  }

  // Flush any remaining rows
  if (fragmentBuffer.childNodes.length > 0) {
    dom.scrambleList.appendChild(fragmentBuffer);
  }

  isGenerating = false;
  dom.generateBtn.disabled = false;
  updateSummaryAndButtons();

  if (!hadError && batch.scrambles.length > 0) {
    showToast(`Generated ${batch.scrambles.length} scrambles.`, "success");
  }
}

function renderSheetHeader(batch) {
  dom.sheetHeader.classList.remove("hidden");
  dom.sheetTitle.textContent = batch.sessionTitle;
  const formattedDate = new Date(batch.generatedAt).toLocaleString();
  dom.sheetMeta.textContent = `${batch.eventName} (${batch.event}) • Generated: ${formattedDate}`;
  dom.sheetRotationNotice.classList.toggle("hidden", !batch.includeRotations);
}

/**
 * Create a single scramble row with optional 2D-only Twisty Player preview.
 */
function createScrambleRow(entry, batch, showPreviews) {
  const row = document.createElement("article");
  row.className = showPreviews ? "scramble-row" : "scramble-row no-preview";

  // Number + Extra badge
  const numCol = document.createElement("div");
  numCol.className = "scramble-num-col";

  const numSpan = document.createElement("span");
  numSpan.className = "scramble-number";
  numSpan.textContent = `${entry.number}.`;
  numCol.appendChild(numSpan);

  if (entry.extra) {
    const badge = document.createElement("span");
    badge.className = "extra-badge";
    badge.textContent = "Extra";
    numCol.appendChild(badge);
  }

  // Notation
  const notationCol = document.createElement("div");
  notationCol.className = "scramble-notation-col";

  const baseSpan = document.createElement("span");
  baseSpan.className = "base-scramble";
  baseSpan.textContent = entry.baseScramble;
  notationCol.appendChild(baseSpan);

  if (entry.appendedRotations) {
    const rotSpan = document.createElement("span");
    rotSpan.className = "appended-rotations";
    rotSpan.title = "Optional practice rotation (not official WCA)";
    rotSpan.textContent = entry.appendedRotations;
    notationCol.appendChild(rotSpan);
  }

  row.appendChild(numCol);
  row.appendChild(notationCol);

  // Strict 2D preview (never 3D)
  if (showPreviews) {
    const previewCol = document.createElement("div");
    previewCol.className = "scramble-preview-col";

    if (batch.supports2D && twistyLoaded) {
      try {
        const player = document.createElement("twisty-player");
        player.setAttribute("puzzle", batch.puzzle);
        player.setAttribute("visualization", "2D");
        player.setAttribute("control-panel", "none");
        player.setAttribute("background", "none");
        player.setAttribute("camera-distance", batch.puzzle === "2x2x2" ? "5.5" : "6.5");
        player.setAttribute("alg", entry.scramble);
        previewCol.appendChild(player);
      } catch (err) {
        const msg = document.createElement("div");
        msg.className = "preview-unsupported";
        msg.textContent = "2D preview unavailable";
        previewCol.appendChild(msg);
      }
    } else {
      const msg = document.createElement("div");
      msg.className = "preview-unsupported";
      msg.textContent = twistyLoaded
        ? "2D preview not supported for this event."
        : "2D preview module unavailable.";
      previewCol.appendChild(msg);
    }

    row.appendChild(previewCol);
  }

  // Verification checkbox
  const checkCol = document.createElement("div");
  checkCol.className = "scramble-check-col";
  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.className = "verify-checkbox";
  checkbox.setAttribute("aria-label", `Verify scramble ${entry.number}`);
  checkCol.appendChild(checkbox);
  row.appendChild(checkCol);

  return row;
}

/**
 * Re-render the existing batch when the user toggles 2D preview visibility.
 */
function rerenderBatchPreviews() {
  if (!currentBatch || currentBatch.scrambles.length === 0) return;
  const showPreviews = dom.showPreviewsToggle.checked;
  dom.scrambleList.innerHTML = "";

  const fragment = document.createDocumentFragment();
  for (const entry of currentBatch.scrambles) {
    fragment.appendChild(createScrambleRow(entry, currentBatch, showPreviews));
  }
  dom.scrambleList.appendChild(fragment);
}

function updateSummaryAndButtons() {
  const count = currentBatch ? currentBatch.scrambles.length : 0;
  const hasResults = count > 0;
  setExportButtonsEnabled(hasResults);
  dom.clearBtn.disabled = !hasResults;

  if (!hasResults) {
    dom.resultsSummary.textContent = "No scrambles generated yet.";
    return;
  }

  const extras = currentBatch.scrambles.filter((s) => s.extra).length;
  const regulars = count - extras;
  dom.resultsSummary.textContent =
    extras > 0
      ? `${currentBatch.eventName}: ${regulars} main + ${extras} extra (${count} total)`
      : `${currentBatch.eventName}: ${count} ${count === 1 ? "scramble" : "scrambles"}`;
}

function setExportButtonsEnabled(enabled) {
  dom.copyAllBtn.disabled = !enabled;
  dom.exportTxtBtn.disabled = !enabled;
  dom.exportJsonBtn.disabled = !enabled;
  dom.printBtn.disabled = !enabled;
}

function clearResults() {
  currentBatch = null;
  dom.scrambleList.innerHTML = "";
  dom.sheetHeader.classList.add("hidden");
  dom.emptyState.classList.remove("hidden");
  dom.progressContainer.classList.add("hidden");
  updateSummaryAndButtons();
  showToast("Cleared scramble sheet.", "info");
}

/**
 * Copy all scrambles to clipboard with error handling.
 */
async function handleCopyAll() {
  if (!currentBatch || currentBatch.scrambles.length === 0) return;

  const text = currentBatch.scrambles
    .map((s) => `${s.number}.${s.extra ? " [Extra]" : ""} ${s.scramble}`)
    .join("\n");

  try {
    await navigator.clipboard.writeText(text);
    showToast("Copied all scrambles to clipboard.", "success");
  } catch (err) {
    console.error("Clipboard copy failed:", err);
    showToast("Clipboard permission denied. Use Export TXT instead.", "error");
  }
}

/**
 * Export scrambles as formatted TXT file.
 */
function handleExportTxt() {
  if (!currentBatch || currentBatch.scrambles.length === 0) return;

  const lines = [
    currentBatch.application,
    `Session: ${currentBatch.sessionTitle}`,
    `Event: ${currentBatch.eventName} (${currentBatch.event})`,
    `Generated: ${new Date(currentBatch.generatedAt).toLocaleString()}`,
    `Total Scrambles: ${currentBatch.scrambles.length}`,
  ];

  if (currentBatch.includeRotations) {
    lines.push("Note: Appended rotations (x, y, z) are practice additions, not official WCA.");
  }

  lines.push("");
  for (const s of currentBatch.scrambles) {
    const extraTag = s.extra ? " [Extra]" : "";
    lines.push(`${s.number}.${extraTag} ${s.scramble}`);
  }

  const filename = `${slugify(currentBatch.sessionTitle)}-${currentBatch.eventKey}.txt`;
  downloadFile(lines.join("\n"), filename, "text/plain;charset=utf-8");
  showToast(`Downloaded ${filename}`, "success");
}

/**
 * Export scrambles as valid structured JSON.
 */
function handleExportJson() {
  if (!currentBatch || currentBatch.scrambles.length === 0) return;

  const payload = {
    application: currentBatch.application,
    sessionTitle: currentBatch.sessionTitle,
    event: currentBatch.event,
    generatedAt: currentBatch.generatedAt,
    scrambles: currentBatch.scrambles.map((s) => ({
      number: s.number,
      scramble: s.scramble,
      baseScramble: s.baseScramble,
      appendedRotations: s.appendedRotations,
      extra: s.extra,
    })),
  };

  const json = JSON.stringify(payload, null, 2);
  const filename = `${slugify(currentBatch.sessionTitle)}-${currentBatch.eventKey}.json`;
  downloadFile(json, filename, "application/json;charset=utf-8");
  showToast(`Downloaded ${filename}`, "success");
}

function downloadFile(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function slugify(str) {
  return (
    str
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "scrambles"
  );
}

/**
 * Display non-blocking toast notifications.
 */
function showToast(message, type = "info") {
  const toast = document.createElement("div");
  toast.className = `toast toast-${type}`;
  toast.textContent = message;
  dom.toastContainer.appendChild(toast);

  setTimeout(() => {
    toast.remove();
  }, 3200);
}

// Event listeners
dom.themeToggle.addEventListener("click", toggleTheme);
dom.eventSelect.addEventListener("change", syncFormForEvent);
dom.configForm.addEventListener("submit", handleGenerate);
dom.clearBtn.addEventListener("click", clearResults);
dom.showPreviewsToggle.addEventListener("change", rerenderBatchPreviews);
dom.copyAllBtn.addEventListener("click", handleCopyAll);
dom.exportTxtBtn.addEventListener("click", handleExportTxt);
dom.exportJsonBtn.addEventListener("click", handleExportJson);
dom.printBtn.addEventListener("click", () => window.print());

// Startup
initTheme();
syncFormForEvent();
loadCubingEngine();