export interface WarmthTelemetrySnapshot {
  scene: string;
  missionId?: string;
  warmthPercent?: number;
  score?: number;
  requiredCompleted?: number;
  totalRequired?: number;
  optionalCompleted?: number;
  deliveriesCompleted?: number;
  satchelWeight?: number;
  playerX?: number;
  playerY?: number;
  promptLabel?: string;
  weather?: string;
  uiModalOpen?: boolean;
  dialogueOpen?: boolean;
  outcome?: string;
  updatedAtMs: number;
}

declare global {
  interface Window {
    __WARMTH_TELEMETRY__?: WarmthTelemetrySnapshot;
  }
}

export function publishTelemetry(patch: Partial<WarmthTelemetrySnapshot> & { scene: string }): void {
  if (typeof window === 'undefined') return;
  const prev = window.__WARMTH_TELEMETRY__;
  window.__WARMTH_TELEMETRY__ = {
    ...(prev ?? {}),
    ...patch,
    updatedAtMs: Date.now(),
  };
}
