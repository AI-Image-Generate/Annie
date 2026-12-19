// The play bar in the phone's bottom panel: shows what the verse player is doing, with a slider for the time.
import { h } from "./core";

export interface BarSource {
  readonly label: () => string;
  readonly playing: () => boolean;
  readonly toggle: () => void;
  readonly prev: () => void;
  readonly next: () => void;
  /** How far through the chosen time we are, 0 to 1. */
  readonly fraction: () => number;
  /** The chosen time in milliseconds. */
  readonly total: () => number;
  /** Milliseconds of the chosen time still to go. */
  readonly remaining: () => number;
  readonly seek: (fraction: number) => void;
}

const label = h("div", { class: "mini-label", role: "status" });
const prev = h("button", { class: "mini-btn", type: "button", "aria-label": "Previous verse" }, "⏮");
const toggle = h("button", { class: "mini-btn mini-main", type: "button" });
const next = h("button", { class: "mini-btn", type: "button", "aria-label": "Next verse" }, "⏭");
const slider = h("input", { type: "range", min: "0", max: "1000", value: "0", "aria-label": "Time" });
const left = h("span", { class: "mini-time" });

/** The one bar; main.ts places it inside the bottom panel on every redraw. */
export const miniBar: HTMLElement = h("div", { class: "mini-bar", hidden: true },
  label, h("div", { class: "mini-row" }, prev, toggle, next, slider, left));

let source: BarSource | null = null;
let timer = 0;
let dragging = false;

const clock = (ms: number): string => {
  const s = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(s / 60);
  return m >= 60 ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}` : `${m}:${String(s % 60).padStart(2, "0")}`;
};

function refresh(): void {
  if (source === null) return;
  label.textContent = source.label();
  toggle.textContent = source.playing() ? "⏸" : "▶";
  toggle.setAttribute("aria-label", source.playing() ? "Pause" : "Play");
  if (!dragging) slider.value = String(Math.round(source.fraction() * 1000));
  left.textContent = `-${clock(source.remaining())}`;
}

prev.addEventListener("click", () => source?.prev());
next.addEventListener("click", () => source?.next());
toggle.addEventListener("click", () => source?.toggle());
slider.addEventListener("input", () => { dragging = true; left.textContent = `-${clock((1 - Number(slider.value) / 1000) * (source?.total() ?? 0))}`; });
slider.addEventListener("change", () => { dragging = false; source?.seek(Number(slider.value) / 1000); refresh(); });

/** Show the bar for this player (null hides it). */
export function setBarSource(next: BarSource | null): void {
  source = next;
  window.clearInterval(timer);
  miniBar.hidden = next === null;
  if (next !== null) { refresh(); timer = window.setInterval(refresh, 500); }
}

/** Called by the player after a change, so the bar does not wait for its next tick. */
export function refreshBar(): void { refresh(); }
