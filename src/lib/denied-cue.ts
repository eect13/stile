/** Shared “this click did not fire” cue: same look as a disarmed-pad click. */

export const PAD_OFF_CUE = "Pad is off";

export function unsentCue(label: string): string {
  return `${label} couldn't be sent`;
}

/** Restart the `.key-denied` animation on one key (shake, or a muted-border flash). */
export function playDeniedAnimation(key: HTMLElement): void {
  key.classList.remove("key-denied");
  void key.offsetWidth;
  key.classList.add("key-denied");
  const clear = () => key.classList.remove("key-denied");
  key.addEventListener("animationend", clear, { once: true });
  window.setTimeout(clear, 350);
}
