import type { AchievementCategory, Goal, GoalCategory, GoalStatus, MediaType, Milestone } from "./types";

export const MAX_FEATURED = 3;
export const ACHIEVEMENT_MAX_BYTES = 25 * 1024 * 1024;
export const IMAGE_ACCEPT = "image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp";
export const MEDIA_ACCEPT = "audio/mpeg,audio/wav,audio/x-wav,audio/ogg,video/mp4,video/webm,.mp3,.wav,.ogg,.mp4,.webm";
export const CERTIFICATE_ACCEPT = `application/pdf,.pdf,${IMAGE_ACCEPT}`;

export const GOAL_CATEGORIES: Record<GoalCategory, string> = {
  certificacion: "Certificación",
  diplomado: "Diplomado",
  concurso: "Concurso",
  academico: "Académico",
  otro: "Otro",
};

export const ACHIEVEMENT_CATEGORIES: Record<AchievementCategory, string> = {
  certificado: "Certificado",
  diploma: "Diploma",
  concurso: "Concurso",
  reconocimiento: "Reconocimiento",
};

const extension = (name: string) => name.split(".").pop()?.toLowerCase() ?? "";

export function isImageFile(file: { name: string; type: string }): boolean {
  return /^image\/(jpeg|png|webp)$/.test(file.type) || ["jpg", "jpeg", "png", "webp"].includes(extension(file.name));
}

export function isCertificateFile(file: { name: string; type: string }): boolean {
  return file.type === "application/pdf" || extension(file.name) === "pdf" || isImageFile(file);
}

export function mediaTypeFor(file: { name: string; type: string }): MediaType | null {
  const ext = extension(file.name);
  if (/^audio\/(mpeg|mp3|wav|x-wav|wave|ogg)$/.test(file.type) || ["mp3", "wav", "ogg"].includes(ext)) return "audio";
  if (/^video\/(mp4|webm)$/.test(file.type) || ["mp4", "webm"].includes(ext)) return "video";
  return null;
}

/** Avance según sub-pasos marcados, o null si la meta no tiene sub-pasos. */
export function milestoneProgress(milestones: Milestone[]): number | null {
  if (milestones.length === 0) return null;
  return Math.round((milestones.filter((m) => m.done).length / milestones.length) * 100);
}

export function statusForGoal(progress: number): GoalStatus {
  return progress >= 100 ? "completada" : "en_progreso";
}

/** Avance y estado coherentes: los sub-pasos mandan; si no hay, se usa el avance manual. */
export function withGoalProgress<T extends Pick<Goal, "milestones" | "progress">>(goal: T): T & { status: GoalStatus } {
  const progress = Math.max(0, Math.min(100, Math.round(milestoneProgress(goal.milestones) ?? goal.progress)));
  return { ...goal, progress, status: statusForGoal(progress) };
}

export interface TargetComparison {
  /** Avance hacia la meta (0-100). */
  percent: number;
  /** Puntos que faltan (positivo) o por encima de la meta (negativo); null sin promedio actual. */
  gap: number | null;
  reached: boolean;
}

export function compareTarget(current: number | null, target: number | null): TargetComparison | null {
  if (target === null) return null;
  if (current === null) return { percent: 0, gap: null, reached: false };
  return {
    percent: target === 0 ? 100 : Math.min(100, (current / target) * 100),
    gap: Math.round((target - current) * 100) / 100,
    reached: current >= target,
  };
}
