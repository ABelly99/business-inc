/** Small taps in the hand. Android can vibrate; iPhones give a tick when a native switch flips. */
let on = true;
export const setHaptics = (v: boolean) => {
  on = v;
};
export const isIOS = typeof navigator !== 'undefined' && (/iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
let label: HTMLLabelElement | null = null;
const PATTERN = { tap: 9, tick: 4, key: 16, no: [14, 50, 14], good: [12, 40, 22], big: [20, 50, 20, 50, 60] } as const;
let last = 0;
export function buzz(kind: keyof typeof PATTERN) {
  if (!on || typeof document === 'undefined') return;
  const t = performance.now();
  if (kind === 'tick' && t - last < 34) return;
  last = t;
  if ('vibrate' in navigator && !isIOS) {
    try {
      navigator.vibrate(PATTERN[kind] as number | number[]);
    } catch {
      // some browsers refuse before the first tap
    }
    return;
  }
  if (!isIOS || kind === 'tick') return;
  if (!label) {
    label = document.createElement('label');
    label.ariaHidden = 'true';
    label.style.cssText = 'position:fixed;left:-99px;top:0;width:1px;height:1px;opacity:0;pointer-events:none';
    const i = document.createElement('input');
    i.type = 'checkbox';
    i.tabIndex = -1;
    i.setAttribute('switch', '');
    label.append(i);
    document.body.append(label);
  }
  label.click();
}
