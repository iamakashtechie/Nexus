const CACHE_VERSION = "v1";

function getStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function readClientCache<T>(key: string, maxAgeMs: number): T | null {
  const storage = getStorage();
  if (!storage) return null;

  try {
    const raw = storage.getItem(`nexus:${CACHE_VERSION}:${key}`);
    if (!raw) return null;
    const cached = JSON.parse(raw) as { cachedAt: number; data: T };
    if (
      !Number.isFinite(cached.cachedAt) ||
      Date.now() - cached.cachedAt > maxAgeMs
    ) {
      return null;
    }
    return cached.data;
  } catch {
    return null;
  }
}

export function writeClientCache<T>(key: string, data: T): void {
  const storage = getStorage();
  if (!storage) return;

  try {
    storage.setItem(
      `nexus:${CACHE_VERSION}:${key}`,
      JSON.stringify({ cachedAt: Date.now(), data })
    );
  } catch {
    // Cache persistence is optional and must not interrupt note operations.
  }
}
