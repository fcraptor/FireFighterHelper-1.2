/**
 * Lekki logger diagnostyczny — aktywny wyłącznie w trybie developerskim (__DEV__).
 * W buildzie produkcyjnym nie zaśmieca Logcata ani nie ujawnia struktur wewnętrznych.
 */
export function devLog(...args: unknown[]): void {
  if (__DEV__) {
    console.log(...args);
  }
}

export function devWarn(...args: unknown[]): void {
  if (__DEV__) {
    console.warn(...args);
  }
}

export function devError(...args: unknown[]): void {
  if (__DEV__) {
    console.error(...args);
  }
}
