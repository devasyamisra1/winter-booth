import { useState } from "react";
import { getInAppInfo } from "../utils/inApp.js";
import { copyText } from "../utils/stripId.js";

const KEY = "halfframe:inapp-dismissed";

export default function InAppBanner() {
  const info = getInAppInfo();
  const [hidden, setHidden] = useState(() => {
    try {
      return sessionStorage.getItem(KEY) === "1";
    } catch {
      return false;
    }
  });
  const [copied, setCopied] = useState(false);

  if (!info.inApp || hidden) return null;

  const dismiss = () => {
    setHidden(true);
    try {
      sessionStorage.setItem(KEY, "1");
    } catch {
      /* ignore */
    }
  };

  const copy = async () => {
    const ok = await copyText(window.location.href);
    setCopied(ok);
    setTimeout(() => setCopied(false), 2200);
  };

  return (
    <div role="alert" className="bg-coral text-plum">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 text-sm sm:px-6">
        <p className="min-w-0 flex-1 font-bold leading-snug">
          You’re in {info.app}’s built-in browser. For reliable camera access and downloads, tap{" "}
          <span aria-label="the three dots menu">•••</span> and choose <u>{info.action}</u>.
        </p>
        <button
          type="button"
          onClick={copy}
          className="min-h-11 rounded-full bg-plum px-4 text-xs font-bold text-cream"
        >
          {copied ? "✓ Link copied" : "Copy link"}
        </button>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss"
          className="grid min-h-11 min-w-11 place-items-center rounded-full text-lg font-bold"
        >
          ✕
        </button>
      </div>
    </div>
  );
}