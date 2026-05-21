import { LitElement, css, html } from "lit";

export class cellEl extends LitElement {
  static properties = {
    cellContent: { attribute: "cell-content" },
    stageId: { type: Number, attribute: "data-stage-id" },
    stageIndex: { type: Number, attribute: "data-stage-index" },
    stageMode: { type: String, attribute: "data-stage-mode" },
    stageTarget: { type: String, attribute: "data-stage-target" },
    stageProgress: { type: Number, attribute: "data-stage-progress" },
    intensity: { type: Number, attribute: "data-intensity" },
    resetToken: { type: Number, attribute: "data-reset-token" },
    row: { type: Number, attribute: "data-row" },
    col: { type: Number, attribute: "data-col" },
    rows: { type: Number, attribute: "data-grid-rows" },
    cols: { type: Number, attribute: "data-grid-cols" },
    positionPlane: { type: String, attribute: "data-position-plane" },
    baseFontSize: { type: Number, attribute: "data-base-font-size" },
  };

  static styles = css`
    :host {
      --cell-padding: clamp(0.5rem, 1vw, 1rem);
      --cell-font-size: 1rem;
      --cell-scale: 1;
      --border-top-opacity: 1;
      --border-right-opacity: 1;
      --border-bottom-opacity: 1;
      --border-left-opacity: 1;
      display: block;
      width: 100%;
      height: 100%;
      border-top: 1px solid color-mix(in srgb, var(--fg) calc(var(--border-top-opacity) * 100%), transparent);
      border-right: 1px solid color-mix(in srgb, var(--fg) calc(var(--border-right-opacity) * 100%), transparent);
      border-bottom: 1px solid color-mix(in srgb, var(--fg) calc(var(--border-bottom-opacity) * 100%), transparent);
      border-left: 1px solid color-mix(in srgb, var(--fg) calc(var(--border-left-opacity) * 100%), transparent);
      padding: var(--cell-padding);
      overflow: visible;
    }

    p {
      margin: 0;
      width: 100%;
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.08em;
      font-size: calc(var(--cell-font-size) * var(--cell-scale));
      line-height: 1;
      transition: font-size 180ms ease-out;
      white-space: nowrap;
      overflow: visible;
    }

    .glyph {
      position: relative;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 0.58em;
      transform: translate(var(--glyph-tx, 0), var(--glyph-ty, 0));
      transition: transform 240ms linear;
    }

    .char {
      opacity: var(--char-opacity, 1);
      transition: opacity 110ms linear;
    }

    .line {
      position: absolute;
      width: 1px;
      height: 100%;
      background: var(--fg);
      opacity: var(--line-opacity, 0);
      transition: opacity 90ms linear;
    }
  `;

  constructor() {
    super();
    this.cellContent = "MOTION";
    this.stageId = -1;
    this.stageIndex = 0;
    this.stageMode = "noise";
    this.stageTarget = "borders";
    this.stageProgress = 0;
    this.intensity = 0;
    this.resetToken = 0;
    this.row = 0;
    this.col = 0;
    this.rows = 1;
    this.cols = 1;
    this.positionPlane = "";
    this.baseFontSize = 16;

    this._chars = [];
    this._charMeta = [];
    this._borderPlan = null;
    this._borderState = {
      top: 1,
      right: 1,
      bottom: 1,
      left: 1,
    };
    this._visibilityPlan = null;
    this._positionPlan = null;
    this._persistentScale = 1;
    this._baseFontSize = 1;
    this._lastResetToken = 0;
  }

  firstUpdated() {
    this._chars = this._toChars(this.cellContent);
    this._charMeta = this._chars.map((_, idx) => ({
      opacity: 1,
      lineOpacity: 0,
      tx: "0",
      ty: "0",
      idx,
    }));
    this._baseFontSize = Number.isFinite(this.baseFontSize) ? this.baseFontSize : this._readBaseFontSize();
    this._applyDefaults();
  }

  willUpdate(changedProperties) {
    if (changedProperties.has("cellContent")) {
      this._chars = this._toChars(this.cellContent);
      this._charMeta = this._chars.map((_, idx) => ({
        opacity: 1,
        lineOpacity: 0,
        tx: "0",
        ty: "0",
        idx,
      }));
    }

    if (changedProperties.has("baseFontSize") && Number.isFinite(this.baseFontSize)) {
      this._baseFontSize = this.baseFontSize;
      this.style.setProperty("--cell-font-size", `${this._baseFontSize}px`);
    }

    if (this.resetToken !== this._lastResetToken) {
      this._hardReset();
      this._lastResetToken = this.resetToken;
      return;
    }

    if (changedProperties.has("stageId")) {
      this._initStagePlans();
    }

    this._applyTargetState();
  }

  render() {
    return html`
      <p>
        ${this._chars.map(
          (char, idx) => html`
            <span
              class="glyph"
              style=${this._glyphStyle(idx)}
            >
              <span class="char" style=${this._charStyle(idx)}>${char}</span>
              <span class="line" style=${this._lineStyle(idx)}></span>
            </span>
          `,
        )}
      </p>
    `;
  }

  _toChars(txt) {
    if (typeof txt !== "string") return [];
    return [...txt];
  }

  _readBaseFontSize() {
    const style = getComputedStyle(this);
    const size = Number.parseFloat(style.fontSize);
    return Number.isFinite(size) && size > 0 ? size : 16;
  }

  _applyDefaults() {
    this.style.setProperty("--cell-font-size", `${this._baseFontSize}px`);
    this.style.setProperty("--cell-scale", "1");
    this.style.setProperty("--border-top-opacity", "1");
    this.style.setProperty("--border-right-opacity", "1");
    this.style.setProperty("--border-bottom-opacity", "1");
    this.style.setProperty("--border-left-opacity", "1");
  }

  _initStagePlans() {
    if (this.stageTarget === "borders") {
      this._borderPlan = {
        top: this._makeSidePlan(),
        right: this._makeSidePlan(),
        bottom: this._makeSidePlan(),
        left: this._makeSidePlan(),
      };
    }

    if (this.stageTarget === "visibility") {
      this._visibilityPlan = this._charMeta.map(() => ({
        loops: randomInt(3, 8),
        delay: Math.random() * 0.3,
        lineDelay: Math.random() * 0.22,
        persistLine: Math.random() < 0.5,
        revertPoint: 0.35 + Math.random() * 0.4,
      }));
    }

    if (this.stageTarget === "position") {
      const parsed = parsePlane(this.positionPlane);
      this._positionPlan = {
        ...parsed,
        spanDistance: `${(4 + Math.random() * 5).toFixed(2)}em`,
      };
    }
  }

  _makeSidePlan() {
    return {
      loops: randomInt(3, 8),
      settleOff: Math.random() < 0.7,
    };
  }

  _applyTargetState() {
    if (this.stageTarget === "borders") {
      this._applyBorders();
      return;
    }

    if (this.stageTarget === "visibility") {
      this._applyVisibility();
      return;
    }

    if (this.stageTarget === "text") {
      this._applyTextScale();
      return;
    }

    if (this.stageTarget === "position") {
      this._applyPosition();
    }
  }

  _applyBorders() {
    if (!this._borderPlan) return;
    const stageProgress = clamp(this.stageProgress, 0, 1);
    const intensity = clamp(this.intensity, 0, 1);
    const isSelected = this._isSelectedByMode(intensity, this.stageMode, "borders");

    this.style.setProperty(
      "--border-top-opacity",
      this._sideOpacity(this._borderPlan.top, stageProgress, isSelected, "top"),
    );
    this.style.setProperty(
      "--border-right-opacity",
      this._sideOpacity(this._borderPlan.right, stageProgress, isSelected, "right"),
    );
    this.style.setProperty(
      "--border-bottom-opacity",
      this._sideOpacity(this._borderPlan.bottom, stageProgress, isSelected, "bottom"),
    );
    this.style.setProperty(
      "--border-left-opacity",
      this._sideOpacity(this._borderPlan.left, stageProgress, isSelected, "left"),
    );
  }

  _sideOpacity(plan, progress, isSelected, sideKey) {
    if (!plan || !isSelected) return String(this._borderState[sideKey]);

    const flickerCutoff = 0.82;
    if (progress < flickerCutoff) {
      const normalized = progress / flickerCutoff;
      const phase = Math.floor(normalized * plan.loops * 2);
      const startOpacity = this._borderState[sideKey];
      const altOpacity = startOpacity === 1 ? 0 : 1;
      return phase % 2 === 0 ? String(startOpacity) : String(altOpacity);
    }

    if (plan.settleOff) {
      this._borderState[sideKey] = 0;
      return "0";
    }

    this._borderState[sideKey] = 1;
    return "1";
  }

  _applyVisibility() {
    if (!this._visibilityPlan) return;

    const progress = clamp(this.stageProgress, 0, 1);
    const intensity = clamp(this.intensity, 0, 1);
    const isSelected = this._isSelectedByMode(intensity, this.stageMode, "visibility");

    this._charMeta.forEach((meta, idx) => {
      const plan = this._visibilityPlan[idx];
      if (!plan) return;
      if (!isSelected) {
        meta.opacity = 1;
        meta.lineOpacity = 0;
        return;
      }

      const local = clamp((progress - plan.delay) / (1 - plan.delay), 0, 1);
      const flickerEnd = 0.58;

      if (local < flickerEnd) {
        const halfSpeed = local / flickerEnd;
        const phase = Math.floor(halfSpeed * plan.loops * 2);
        meta.opacity = phase % 2 === 0 ? 1 : 0;
        meta.lineOpacity = 0;
      } else {
        meta.opacity = 0;
        const lineLocal = clamp((local - flickerEnd) / (1 - flickerEnd), 0, 1);
        if (lineLocal < plan.lineDelay) {
          meta.lineOpacity = 0;
          return;
        }

        const revealProgress = clamp((lineLocal - plan.lineDelay) / (1 - plan.lineDelay), 0, 1);
        if (plan.persistLine) {
          meta.opacity = 0;
          meta.lineOpacity = 1;
          return;
        }

        if (revealProgress < plan.revertPoint) {
          meta.opacity = 0;
          meta.lineOpacity = 1;
          return;
        }

        const revertProgress = clamp(
          (revealProgress - plan.revertPoint) / (1 - plan.revertPoint),
          0,
          1,
        );
        meta.opacity = revertProgress;
        meta.lineOpacity = 1 - revertProgress;
      }
    });
  }

  _applyTextScale() {
    const intensity = clamp(this.intensity, 0, 1);
    const scale = 0.5 + intensity;
    this._persistentScale = scale;
    this.style.setProperty("--cell-scale", this._persistentScale.toFixed(4));
  }

  _applyPosition() {
    if (!this._positionPlan) return;

    const progress = clamp(this.stageProgress, 0, 1);
    const intensity = clamp(this.intensity, 0, 1);
    const rowRatio = this.row / Math.max(1, this.rows - 1);
    const colRatio = this.col / Math.max(1, this.cols - 1);

    this._charMeta.forEach((meta, idx) => {
      const charSpread = this._charMeta.length > 1 ? idx / (this._charMeta.length - 1) : 0;
      const horizontalBasis = this._positionPlan.horizontalDirection > 0 ? 1 - colRatio : colRatio;
      const verticalBasis = this._positionPlan.verticalDirection > 0 ? 1 - rowRatio : rowRatio;
      const delay = clamp((horizontalBasis + verticalBasis + charSpread) / 3, 0, 1) * 0.55;
      const local = clamp((progress - delay) / (1 - delay), 0, 1);

      if (local <= 0.01 || intensity < 0.1) {
        meta.tx = "0";
        meta.ty = "0";
        return;
      }

      const travel = local * intensity * 2.4;
      const wrapped = ((travel % 2) - 1).toFixed(3);

      meta.tx = this._positionPlan.horizontal
        ? `calc(${wrapped} * ${this._positionPlan.horizontalDirection} * ${this._positionPlan.spanDistance})`
        : "0";
      meta.ty = this._positionPlan.vertical
        ? `calc(${wrapped} * ${this._positionPlan.verticalDirection} * ${this._positionPlan.spanDistance})`
        : "0";
    });
  }

  _hardReset() {
    this._borderPlan = null;
    this._borderState = {
      top: 1,
      right: 1,
      bottom: 1,
      left: 1,
    };
    this._visibilityPlan = null;
    this._positionPlan = null;
    this._persistentScale = 1;

    this.style.setProperty("--cell-scale", "1");
    this.style.setProperty("--border-top-opacity", "1");
    this.style.setProperty("--border-right-opacity", "1");
    this.style.setProperty("--border-bottom-opacity", "1");
    this.style.setProperty("--border-left-opacity", "1");

    this._charMeta.forEach((meta) => {
      meta.opacity = 1;
      meta.lineOpacity = 0;
      meta.tx = "0";
      meta.ty = "0";
    });
  }

  _glyphStyle(idx) {
    const meta = this._charMeta[idx];
    if (!meta) return "";
    return `--glyph-tx:${meta.tx};--glyph-ty:${meta.ty};`;
  }

  _charStyle(idx) {
    const meta = this._charMeta[idx];
    if (!meta) return "";
    return `--char-opacity:${meta.opacity};`;
  }

  _lineStyle(idx) {
    const meta = this._charMeta[idx];
    if (!meta) return "";
    return `--line-opacity:${meta.lineOpacity};`;
  }

  _isSelectedByMode(intensity, stageMode, targetType) {
    const modeThresholds = {
      noise: { borders: 0.62, visibility: 0.58 },
      wave: { borders: 0.54, visibility: 0.5 },
      ripple: { borders: 0.45, visibility: 0.4 },
      collapse: { borders: 0.48, visibility: 0.44 },
    };

    const fallback = targetType === "borders" ? 0.56 : 0.52;
    const threshold = modeThresholds[stageMode]?.[targetType] ?? fallback;
    return intensity >= threshold;
  }
}

function parsePlane(planeString) {
  if (!planeString) return defaultPlane();
  try {
    const parsed = JSON.parse(planeString);
    return {
      horizontal: Boolean(parsed.horizontal),
      horizontalDirection: parsed.horizontalDirection === -1 ? -1 : 1,
      vertical: Boolean(parsed.vertical),
      verticalDirection: parsed.verticalDirection === -1 ? -1 : 1,
    };
  } catch {
    return defaultPlane();
  }
}

function defaultPlane() {
  return {
    horizontal: true,
    horizontalDirection: 1,
    vertical: false,
    verticalDirection: 1,
  };
}

function randomInt(min, max) {
  const low = Math.ceil(min);
  const high = Math.floor(max);
  return Math.floor(Math.random() * (high - low + 1)) + low;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

customElements.define("cell-el", cellEl);
