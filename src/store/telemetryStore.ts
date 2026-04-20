import { create } from "zustand";

export type EventType =
  | "FILE_OPEN"
  | "KEYSTROKE_BATCH"
  | "PASTE_EVENT"
  | "HINT_SEEN"
  | "FILE_SAVE"
  | "TAB_SWITCH"
  | "SUBMISSION";

export interface TelemetryEvent {
  type: string;
  ts: string;
  meta: Record<string, unknown>;
}

interface TelemetryState {
  events: TelemetryEvent[];
  sessionStart: number;
  lastHintTime: number | null;
  logEvent: (event: Omit<TelemetryEvent, "ts">) => void;
  setLastHintTime: (time: number) => void;
  getDump: () => TelemetryEvent[];
  clearEvents: () => void;
}

export const useTelemetryStore = create<TelemetryState>((set, get) => ({
  events: [],
  sessionStart: Date.now(),
  lastHintTime: null,

  logEvent: (event) => {
    const newEvent: TelemetryEvent = {
      ...event,
      ts: new Date().toISOString(),
    };
    set((state) => ({ events: [...state.events, newEvent] }));
  },

  setLastHintTime: (time) => set({ lastHintTime: time }),

  getDump: () => get().events,

  clearEvents: () => set({ events: [] }),
}));
