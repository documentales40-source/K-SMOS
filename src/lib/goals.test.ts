import { describe, expect, it } from "vitest";
import { compareTarget, isCertificateFile, isImageFile, mediaTypeFor, milestoneProgress, withGoalProgress } from "./goals";

const m = (done: boolean) => ({ id: String(Math.random()), title: "Paso", done });

describe("goals", () => {
  it("calcula el avance con los sub-pasos", () => {
    expect(milestoneProgress([])).toBeNull();
    expect(milestoneProgress([m(true), m(false), m(false)])).toBe(33);
    expect(withGoalProgress({ milestones: [m(true), m(true)], progress: 10 })).toEqual(
      expect.objectContaining({ progress: 100, status: "completada" }),
    );
  });

  it("usa el avance manual si no hay sub-pasos", () => {
    expect(withGoalProgress({ milestones: [], progress: 40 })).toEqual(
      expect.objectContaining({ progress: 40, status: "en_progreso" }),
    );
    expect(withGoalProgress({ milestones: [], progress: 140 }).progress).toBe(100);
  });

  it("compara el promedio con la meta", () => {
    expect(compareTarget(8, null)).toBeNull();
    expect(compareTarget(null, 8)).toEqual({ percent: 0, gap: null, reached: false });
    expect(compareTarget(7.2, 8)).toEqual({ percent: 90, gap: 0.8, reached: false });
    expect(compareTarget(8.5, 8)).toEqual({ percent: 100, gap: -0.5, reached: true });
  });

  it("reconoce los tipos de archivo", () => {
    expect(mediaTypeFor({ name: "a.mp3", type: "" })).toBe("audio");
    expect(mediaTypeFor({ name: "a.bin", type: "video/webm" })).toBe("video");
    expect(mediaTypeFor({ name: "a.mov", type: "video/quicktime" })).toBeNull();
    expect(isImageFile({ name: "f.WEBP", type: "" })).toBe(true);
    expect(isCertificateFile({ name: "c.pdf", type: "application/pdf" })).toBe(true);
    expect(isCertificateFile({ name: "c.docx", type: "" })).toBe(false);
  });
});
