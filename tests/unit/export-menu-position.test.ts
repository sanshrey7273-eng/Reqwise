import { describe, expect, it } from "vitest";
import { computeExportMenuCoords } from "@/components/workspace/export-menu";

describe("computeExportMenuCoords", () => {
  it("clamps menu inside viewport top when trigger was scrolled above viewport", () => {
    const coords = computeExportMenuCoords({
      triggerRect: { top: -180, bottom: -144, left: 900, right: 1000 },
      viewportWidth: 1280,
      viewportHeight: 720,
      measuredMenuHeight: 310,
    });

    expect(coords.top).toBe(8);
    expect(coords.top + 310).toBeLessThanOrEqual(712);
    expect(coords.left).toBeGreaterThanOrEqual(8);
    expect(coords.left + coords.width).toBeLessThanOrEqual(1272);
  });

  it("flips above trigger or clamps bottom on short/bottom-edge desktop viewports", () => {
    const coords = computeExportMenuCoords({
      triggerRect: { top: 660, bottom: 696, left: 950, right: 1050 },
      viewportWidth: 1280,
      viewportHeight: 720,
      measuredMenuHeight: 320,
    });

    expect(coords.top).toBeGreaterThanOrEqual(8);
    expect(coords.top + 320).toBeLessThanOrEqual(712);
    // Flips upward above top=660
    expect(coords.top).toBe(332);
  });

  it("constrains height cleanly on tight viewports and clamps width/left on mobile 375px", () => {
    const coords = computeExportMenuCoords({
      triggerRect: { top: 480, bottom: 516, left: 250, right: 355 },
      viewportWidth: 375,
      viewportHeight: 500,
      measuredMenuHeight: 340,
    });

    expect(coords.width).toBe(288);
    expect(coords.left).toBe(67);
    expect(coords.left + coords.width).toBeLessThanOrEqual(367);
    expect(coords.top).toBeGreaterThanOrEqual(8);
    expect(coords.maxHeight).toBe(484);
    expect(coords.top + 340).toBeLessThanOrEqual(492);
  });
});
