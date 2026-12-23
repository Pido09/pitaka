// Android PWA Web Share Target consumer: pulls the receipt image cached by sw.js

export const SHARE_CACHE = "pitaka-share-v1";
export const SHARE_KEY = "./shared-receipt";

export async function consumeSharedReceipt() {
  if (typeof location === "undefined" || typeof caches === "undefined") return null;
  const q = new URLSearchParams(location.search);
  if (q.get("share") !== "receipt") return null;
  try {
    const cache = await caches.open(SHARE_CACHE);
    const res = await cache.match(SHARE_KEY);
    if (res) {
      await cache.delete(SHARE_KEY);
      const blob = await res.blob();
      const nameHeader = res.headers.get("X-Share-Name") || "receipt.png";
      const fileName = decodeURIComponent(nameHeader);
      return new File([blob], fileName, { type: res.headers.get("Content-Type") || blob.type || "image/png" });
    }
  } catch {
    return null;
  } finally {
    try {
      q.delete("share");
      const qs = q.toString();
      history.replaceState(null, "", location.pathname + (qs ? "?" + qs : "") + location.hash);
    } catch {}
  }
  return null;
}
