import { Link, useLocation } from "react-router-dom";

export default function Footer() {
  const { pathname } = useLocation();
  const onBooth = /^\/(start|complete)/.test(pathname);
  return (
    <footer className={`border-t border-cream/10 px-4 pt-6 text-center text-xs text-cream/60 ${onBooth ? "pb-28" : "pb-8"}`}>
      <p className="mx-auto max-w-xl">
        ❄ Strips are saved on your device and in a shared database so partners can connect. Everything auto-expires
        after 3 days. <Link to="/vault" className="font-bold text-frost underline">How storage works</Link>
      </p>
    </footer>
  );
}