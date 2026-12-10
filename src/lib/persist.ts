// Keeps an area's demo state in localStorage, so it survives the reload that a role switch causes
// (sign out, sign in as the coordinator, sign back in). When the backend exposes the data, these two
// calls become a query and a mutation; the stores keep their shape.

export function loadSaved<T>(key: string, fallback: () => T): T {
  try {
    const saved = localStorage.getItem(key);
    return saved ? { ...fallback(), ...(JSON.parse(saved) as T) } : fallback();
  } catch {
    return fallback();
  }
}

export function saveState(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage blocked or full: the data lives for this visit only.
  }
}

/** Every demo key, so "Reset demo data" can clear them in one go. */
export const DEMO_KEYS = [
  "farmora.supplier.v1",
  "farmora.buyer.v1",
  "farmora.verification.v1",
  "farmora.fulfilment.v1",
  "farmora.logisticsDirectory.v1",
];

export function resetDemoData() {
  DEMO_KEYS.forEach((key) => {
    try {
      localStorage.removeItem(key);
    } catch {
      // ignore
    }
  });
}
