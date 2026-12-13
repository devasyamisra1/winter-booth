import { Link, useLocation } from "react-router-dom";

const FEEDBACK_EMAIL = "hello.halfframe@gmail.com";

export default function Footer() {
  const { pathname } = useLocation();
  const onBooth = /^\/(start|complete)/.test(pathname);
  return (
    <footer className={`border-t border-cream/10 px-4 pt-6 text-center text-xs text-cream/60 ${onBooth ? "pb-28" : "pb-8"}`}>
      <p className="font-display text-sm font-extrabold text-cream/80">
        Half<span className="text-coral">Frame</span> · Photo Booth for Two
      </p>
      <p className="mx-auto mt-2 max-w-xl">
        Unfinished halves expire after 3 days. Completed strips stay in your Vault until you delete them.{" "}
        <Link to="/vault" className="font-bold text-frost underline">How storage works</Link>
      </p>
      <p className="mt-2">
        <a
          href={`mailto:${FEEDBACK_EMAIL}?subject=HalfFrame%20feedback`}
          className="font-bold text-frost underline"
        >
          Send feedback
        </a>
        <span className="mx-2 text-cream/30">·</span>
        <span className="text-cream/40">@halfframe.app</span>
      </p>
    </footer>
  );
}