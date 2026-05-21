const DEFAULT_LOOP_DURATION_MS = 24000;
const STAGES_PER_LOOP = 4;

const SELECTION_MODES = ["noise", "wave", "ripple", "collapse"];
const TARGETS = ["borders", "visibility", "text", "position"];

document.addEventListener("DOMContentLoaded", () => {
  const main = document.querySelector("main");
  if (!main) return;

  const config = {
    loopDurationMs: DEFAULT_LOOP_DURATION_MS,
    bg: "#f1f1f2",
    fg: "#1a1a1b",
    fontFamily: '"IBM Plex Mono", "Courier New", monospace',
    cellContent: "MOTION",
    baseFontSize: 16,
    gridCols: 8,
    gridRows: 8,
    disableLoopBackReset: true,
    stageOverrides: Array.from({ length: STAGES_PER_LOOP }, () => ({
      mode: "random",
      target: "random",
    })),
  };

  applyTheme(config);

  const { numCols, numRows } = getGridDimensions(main);
  config.gridCols = numCols;
  config.gridRows = numRows;

  const cells = [];
  applyGridDimensions(main, config.gridCols, config.gridRows);
  buildGrid(main, config.gridCols, config.gridRows, cells);
  applyCellContent(cells, config.cellContent);
  applyCellBaseFontSize(cells, config.baseFontSize);

  const loopState = {
    stageStartTime: performance.now(),
    stageIndex: 0,
    stageId: 0,
    resetToken: 0,
    rippleOrigin: randomGridPoint(numCols, numRows),
    positionPlane: randomPlane(),
    stageConfigs: buildStageConfigs(config.stageOverrides),
    pendingLoopReset: false,
    rows: config.gridRows,
    cols: config.gridCols,
  };

  wireControls({ config, loopState, cells, main });

  runMainLoop(cells, loopState, config);
});

function getGridDimensions(main) {
  const styles = window.getComputedStyle(main);
  const colTokens = styles
    .getPropertyValue("grid-template-columns")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const rowTokens = styles
    .getPropertyValue("grid-template-rows")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  return {
    numCols: Math.max(1, colTokens.length),
    numRows: Math.max(1, rowTokens.length),
  };
}

function buildGrid(main, numCols, numRows, cells) {
  cells.length = 0;
  main.textContent = "";
  const total = numCols * numRows;

  for (let i = 0; i < total; i += 1) {
    const row = Math.floor(i / numCols);
    const col = i % numCols;
    const cellEl = document.createElement("cell-el");

    cellEl.setAttribute("cell-content", "MOTION");
    cellEl.setAttribute("data-base-font-size", "16");
    cellEl.setAttribute("data-row", String(row));
    cellEl.setAttribute("data-col", String(col));
    cellEl.setAttribute("data-grid-rows", String(numRows));
    cellEl.setAttribute("data-grid-cols", String(numCols));

    main.appendChild(cellEl);
    cells.push(cellEl);
  }

}

function applyGridDimensions(main, cols, rows) {
  main.style.gridTemplateColumns = `repeat(${cols}, minmax(0, 1fr))`;
  main.style.gridTemplateRows = `repeat(${rows}, minmax(0, 1fr))`;
}

function rebuildGrid({ main, cells, loopState, config }) {
  applyGridDimensions(main, config.gridCols, config.gridRows);
  buildGrid(main, config.gridCols, config.gridRows, cells);
  applyCellContent(cells, config.cellContent);
  applyCellBaseFontSize(cells, config.baseFontSize);

  loopState.rows = config.gridRows;
  loopState.cols = config.gridCols;
  loopState.rippleOrigin = randomGridPoint(loopState.cols, loopState.rows);
}

function buildStageConfigs(stageOverrides) {
  const modes = [...SELECTION_MODES].sort(() => Math.random() - 0.5);
  const targets = [...TARGETS].sort(() => Math.random() - 0.5);

  return Array.from({ length: STAGES_PER_LOOP }, (_, idx) => ({
    mode: stageOverrides[idx].mode === "random" ? modes[idx] : stageOverrides[idx].mode,
    target: stageOverrides[idx].target === "random" ? targets[idx] : stageOverrides[idx].target,
  }));
}

function runMainLoop(cells, loopState, config) {
  const tick = (now) => {
    const stageDurationMs = Math.max(300, config.loopDurationMs / STAGES_PER_LOOP);
    let elapsed = now - loopState.stageStartTime;

    if (elapsed >= stageDurationMs) {
      advanceStage(loopState, config);
      elapsed = now - loopState.stageStartTime;
    }

    const stageProgress = clamp(elapsed / stageDurationMs, 0, 1);
    const stageConfig = loopState.stageConfigs[loopState.stageIndex];

    for (const cell of cells) {
      const row = Number(cell.getAttribute("data-row"));
      const col = Number(cell.getAttribute("data-col"));
      const intensity = getIntensity({
        row,
        col,
        rows: loopState.rows,
        cols: loopState.cols,
        mode: stageConfig.mode,
        progress: stageProgress,
        now,
        rippleOrigin: loopState.rippleOrigin,
      });

      cell.setAttribute("data-stage-id", String(loopState.stageId));
      cell.setAttribute("data-stage-index", String(loopState.stageIndex));
      cell.setAttribute("data-stage-mode", stageConfig.mode);
      cell.setAttribute("data-stage-target", stageConfig.target);
      cell.setAttribute("data-stage-progress", stageProgress.toFixed(4));
      cell.setAttribute("data-intensity", intensity.toFixed(4));
      cell.setAttribute("data-ripple-row", String(loopState.rippleOrigin.row));
      cell.setAttribute("data-ripple-col", String(loopState.rippleOrigin.col));
      cell.setAttribute("data-position-plane", JSON.stringify(loopState.positionPlane));
      cell.setAttribute("data-reset-token", String(loopState.resetToken));
    }

    requestAnimationFrame(tick);
  };

  requestAnimationFrame(tick);
}

function advanceStage(loopState, config) {
  loopState.stageStartTime = performance.now();
  loopState.stageId += 1;
  loopState.stageIndex = (loopState.stageIndex + 1) % STAGES_PER_LOOP;

  if (loopState.stageIndex === 0) {
    if (!config.disableLoopBackReset) {
      loopState.resetToken += 1;
      loopState.pendingLoopReset = true;
    }
    loopState.stageConfigs = buildStageConfigs(stateRef.config.stageOverrides);
  }

  if (loopState.pendingLoopReset && loopState.stageIndex === 0) {
    loopState.pendingLoopReset = false;
  }

  loopState.rippleOrigin = randomGridPoint(loopState.cols, loopState.rows);
  loopState.positionPlane = randomPlane();
}

const stateRef = {
  config: null,
  loopState: null,
  cells: [],
};

function wireControls({ config, loopState, cells, main }) {
  stateRef.config = config;
  stateRef.loopState = loopState;
  stateRef.cells = cells;

  const bgInput = document.querySelector("#control-bg");
  const fgInput = document.querySelector("#control-fg");
  const fontFamilyInput = document.querySelector("#control-font-family");
  const contentInput = document.querySelector("#control-cell-content");
  const loopInput = document.querySelector("#control-loop-seconds");
  const fontSizeInput = document.querySelector("#control-font-size");
  const gridColsInput = document.querySelector("#control-grid-cols");
  const gridRowsInput = document.querySelector("#control-grid-rows");
  const resetToggle = document.querySelector("#control-loop-reset-toggle");
  const stageModeSelects = document.querySelectorAll('select[data-kind="mode"]');
  const stageTargetSelects = document.querySelectorAll('select[data-kind="target"]');

  if (
    !bgInput ||
    !fgInput ||
    !fontFamilyInput ||
    !contentInput ||
    !loopInput ||
    !fontSizeInput ||
    !gridColsInput ||
    !gridRowsInput ||
    !resetToggle
  ) {
    return;
  }

  populateSelects(stageModeSelects, ["random", ...SELECTION_MODES]);
  populateSelects(stageTargetSelects, ["random", ...TARGETS]);

  bgInput.value = config.bg;
  fgInput.value = config.fg;
  fontFamilyInput.value = config.fontFamily;
  contentInput.value = config.cellContent;
  loopInput.value = String(Math.round(config.loopDurationMs / 1000));
  fontSizeInput.value = String(config.baseFontSize);
  gridColsInput.value = String(config.gridCols);
  gridRowsInput.value = String(config.gridRows);
  resetToggle.value = config.disableLoopBackReset ? "on" : "off";

  stageModeSelects.forEach((select) => {
    const stageIndex = Number(select.dataset.stageIndex);
    select.value = config.stageOverrides[stageIndex]?.mode || "random";
  });

  stageTargetSelects.forEach((select) => {
    const stageIndex = Number(select.dataset.stageIndex);
    select.value = config.stageOverrides[stageIndex]?.target || "random";
  });

  bgInput.addEventListener("input", () => {
    config.bg = bgInput.value;
    applyTheme(config);
  });

  fgInput.addEventListener("input", () => {
    config.fg = fgInput.value;
    applyTheme(config);
  });

  fontFamilyInput.addEventListener("input", () => {
    config.fontFamily = fontFamilyInput.value.trim() || config.fontFamily;
    applyTheme(config);
  });

  contentInput.addEventListener("input", () => {
    config.cellContent = contentInput.value.trim() || " ";
    applyCellContent(cells, config.cellContent);
  });

  loopInput.addEventListener("input", () => {
    const seconds = clampNumber(Number.parseInt(loopInput.value, 10), 4, 120, 24);
    config.loopDurationMs = seconds * 1000;
  });

  fontSizeInput.addEventListener("input", () => {
    const px = clampNumber(Number.parseInt(fontSizeInput.value, 10), 8, 64, 16);
    config.baseFontSize = px;
    applyCellBaseFontSize(cells, px);
  });

  const updateGrid = () => {
    const cols = clampNumber(Number.parseInt(gridColsInput.value, 10), 1, 24, config.gridCols);
    const rows = clampNumber(Number.parseInt(gridRowsInput.value, 10), 1, 24, config.gridRows);
    const changed = cols !== config.gridCols || rows !== config.gridRows;
    config.gridCols = cols;
    config.gridRows = rows;
    if (!changed) return;

    rebuildGrid({ main, cells, loopState, config });
    loopState.stageStartTime = performance.now();
    loopState.stageId += 1;
  };

  gridColsInput.addEventListener("change", updateGrid);
  gridRowsInput.addEventListener("change", updateGrid);

  resetToggle.addEventListener("change", () => {
    config.disableLoopBackReset = resetToggle.value === "on";
  });

  [...stageModeSelects, ...stageTargetSelects].forEach((select) => {
    select.addEventListener("change", () => {
      const stageIndex = Number(select.dataset.stageIndex);
      if (select.dataset.kind === "mode") {
        config.stageOverrides[stageIndex].mode = select.value;
      }
      if (select.dataset.kind === "target") {
        config.stageOverrides[stageIndex].target = select.value;
      }
      loopState.stageConfigs = buildStageConfigs(config.stageOverrides);
      loopState.stageStartTime = performance.now();
      loopState.stageId += 1;
    });
  });
}

function populateSelects(selects, options) {
  selects.forEach((select) => {
    select.textContent = "";
    options.forEach((value) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = label(value);
      select.appendChild(option);
    });
  });
}

function label(value) {
  if (value === "random") return "Random";
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function applyTheme(config) {
  const root = document.documentElement;
  root.style.setProperty("--bg", config.bg);
  root.style.setProperty("--fg", config.fg);
  root.style.setProperty("--font-fam", config.fontFamily);
}

function applyCellContent(cells, content) {
  for (const cell of cells) {
    cell.setAttribute("cell-content", content);
  }
}

function applyCellBaseFontSize(cells, px) {
  for (const cell of cells) {
    cell.setAttribute("data-base-font-size", String(px));
  }
}

function clampNumber(value, min, max, fallback) {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function getIntensity({ row, col, rows, cols, mode, progress, now, rippleOrigin }) {
  switch (mode) {
    case "noise":
      return noise2d(row, col, now * 0.0012, rows, cols);
    case "wave": {
      const nx = col / Math.max(1, cols - 1);
      const ny = row / Math.max(1, rows - 1);
      const phase = progress * Math.PI * 2.0;
      const value = Math.sin((nx * 3.0 + ny * 2.0) * Math.PI + phase);
      return (value + 1) / 2;
    }
    case "ripple": {
      const dx = col - rippleOrigin.col;
      const dy = row - rippleOrigin.row;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const maxDist = Math.sqrt((cols - 1) ** 2 + (rows - 1) ** 2) || 1;
      const waveHead = progress * (maxDist + 1.5);
      const delta = Math.abs(dist - waveHead);
      const falloff = clamp(1 - delta / 2.2, 0, 1);
      return falloff;
    }
    case "collapse": {
      const distToEdge = Math.min(row, col, rows - 1 - row, cols - 1 - col);
      const maxEdge = Math.min(rows, cols) / 2;
      const normalized = distToEdge / Math.max(1, maxEdge);
      return clamp(progress > normalized ? 1 : progress / Math.max(0.1, normalized), 0, 1);
    }
    default:
      return 0;
  }
}

function noise2d(row, col, t, rows, cols) {
  const nx = col / Math.max(1, cols - 1);
  const ny = row / Math.max(1, rows - 1);
  const x = nx * 6.31 + t * 0.7;
  const y = ny * 5.17 + t * 0.55;
  const val = Math.sin(x) * 0.5 + Math.sin(y * 1.11) * 0.35 + Math.sin((x + y) * 0.83) * 0.25;
  return clamp((val + 1.1) / 2.2, 0, 1);
}

function randomGridPoint(cols, rows) {
  return {
    col: Math.floor(Math.random() * cols),
    row: Math.floor(Math.random() * rows),
  };
}

function randomPlane() {
  const horizontal = Math.random() > 0.35;
  const vertical = Math.random() > 0.35;

  return {
    horizontal,
    horizontalDirection: Math.random() > 0.5 ? 1 : -1,
    vertical,
    verticalDirection: Math.random() > 0.5 ? 1 : -1,
  };
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}
