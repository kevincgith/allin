// Small things kept on this device. Storage may be off or full: then
// nothing is remembered, and nothing breaks.
export function load<T>(key: string, valid: (x: unknown) => x is T): T | null {
  try {
    const x: unknown = JSON.parse(localStorage.getItem(`allin.${key}`) ?? "null");
    return valid(x) ? x : null;
  } catch {
    return null;
  }
}

export function save(key: string, value: unknown): void {
  try {
    if (value === null) localStorage.removeItem(`allin.${key}`);
    else localStorage.setItem(`allin.${key}`, JSON.stringify(value));
  } catch {
    // Not remembered, then.
  }
}
