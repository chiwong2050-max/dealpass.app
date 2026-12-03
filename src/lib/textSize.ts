// Reader text-size preference. The choice is kept on the visitor's own device
// and applied to the root font size so body text scales up or down calmly.

export type TextSize = 'a-minus' | 'a' | 'a-plus' | 'a-plus-plus';

const STORAGE_KEY = 'dealpass:textSize';

const SCALES: Record<TextSize, number> = {
  'a-minus': 0.9,
  'a': 1,
  'a-plus': 1.15,
  'a-plus-plus': 1.3,
};

export const TEXT_SIZE_OPTIONS: Array<{ value: TextSize; label: string }> = [
  { value: 'a-minus', label: 'A-' },
  { value: 'a', label: 'A' },
  { value: 'a-plus', label: 'A+' },
  { value: 'a-plus-plus', label: 'A++' },
];

const isTextSize = (value: unknown): value is TextSize =>
  typeof value === 'string' && value in SCALES;

export const getTextSize = (): TextSize => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (isTextSize(stored)) return stored;
  } catch {
    /* localStorage can be unavailable (private mode) - fall back to default. */
  }
  return 'a';
};

export const applyTextSize = (size: TextSize): void => {
  const scale = SCALES[size] ?? 1;
  if (typeof document === 'undefined') return;
  document.documentElement.style.fontSize = `${Math.round(scale * 100)}%`;
  document.documentElement.setAttribute('data-text-size', size);
};

export const setTextSize = (size: TextSize): void => {
  try {
    localStorage.setItem(STORAGE_KEY, size);
  } catch {
    /* ignore storage failures */
  }
  applyTextSize(size);
  window.dispatchEvent(new CustomEvent('dealpass:textsize', { detail: size }));
};
