import { formatCombo, type Combo } from "@/lib/keys";

export const MAX_PADS = 32;
export const BLANK_COUNT = 8;

export type Pad = {
  id: string;
  combo: Combo | null;
  text: string;
};

export function face(pad: Pad): string {
  const typed = pad.text.trim();
  if (typed) return typed;
  return formatCombo(pad.combo);
}

export function blankPads(): Pad[] {
  return Array.from({ length: BLANK_COUNT }, (_, index) => ({
    id: `slot-${index + 1}`,
    combo: null,
    text: "",
  }));
}
