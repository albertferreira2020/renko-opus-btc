import { create } from "zustand";

type CrosshairState = {
  index: number | null;
  setIndex: (index: number | null) => void;
};

export const useCrosshairStore = create<CrosshairState>((set) => ({
  index: null,
  setIndex: (index) => set({ index }),
}));
