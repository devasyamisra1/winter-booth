export function getInAppInfo(ua = typeof navigator !== "undefined" ? navigator.userAgent || "" : "") {
  const m = ua.match(/Instagram|FBAN|FBAV|FB_IAB|WhatsApp/i);
  const ios = /iPhone|iPad|iPod/i.test(ua);
  const android = /Android/i.test(ua);
  const key = m ? m[0].toLowerCase() : "";
  const app = key === "instagram" ? "Instagram" : key === "whatsapp" ? "WhatsApp" : m ? "Facebook" : "";
  return {
    inApp: !!m,
    app,
    ios,
    android,
    action: ios ? "Open in Safari" : android ? "Open in Chrome" : "Open in Safari / Chrome",
  };
}

export const isInAppBrowser = () => getInAppInfo().inApp;