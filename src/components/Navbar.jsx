import { Link, NavLink } from "react-router-dom";

const links = [
  { to: "/", label: "Home", end: true },
  { to: "/start", label: "Partner 1" },
  { to: "/complete", label: "Partner 2" },
  { to: "/vault", label: "Vault" },
  { to: "/drops", label: "Drops" },
];

export default function Navbar() {
  return (
    <header className="sticky top-0 z-40 border-b border-cream/10 bg-plum/80 backdrop-blur-md">
      <nav className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2 sm:px-6">
        <Link to="/" className="flex items-center gap-2 font-display text-xl font-extrabold tracking-tight">
          <span
            aria-hidden="true"
            className="inline-block h-5 w-5 rounded-md border-2 border-frost"
            style={{ background: "linear-gradient(90deg, #6CE5E8 50%, transparent 50%)" }}
          />
          <span>
            Half<span className="text-coral">Frame</span>
          </span>
        </Link>

        <ul className="flex items-center gap-1 overflow-x-auto text-sm font-medium">
          {links.map(({ to, label, end }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={end}
                className={({ isActive }) =>
                  `flex min-h-11 items-center whitespace-nowrap rounded-full px-3 transition-colors ${
                    isActive ? "bg-coral text-plum" : "text-cream/70 hover:bg-cream/10 hover:text-cream"
                  }`
                }
              >
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}