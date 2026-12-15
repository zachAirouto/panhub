export function useWebChannels() {
  return useFetch("/api/web-channels", { key: "managed-web-channels", cache: "no-store" });
}
