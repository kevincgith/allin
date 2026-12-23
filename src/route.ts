import { useSyncExternalStore } from "react";

// The address after "#/", in parts: "#/bigtwo/ABCD" -> ["bigtwo", "ABCD"].
export const parseRoute = (hash: string): string[] => hash.replace(/^#?\/?/, "").split("/").filter(Boolean);

function subscribe(changed: () => void): () => void {
  addEventListener("hashchange", changed);
  return () => removeEventListener("hashchange", changed);
}

export const useRoute = (): string[] => parseRoute(useSyncExternalStore(subscribe, () => location.hash));
