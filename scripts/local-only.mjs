// Demo data must never reach a hosted project.
export function isLocal(url) {
  try {
    return ["localhost", "127.0.0.1"].includes(new URL(url).hostname);
  } catch {
    return false;
  }
}
