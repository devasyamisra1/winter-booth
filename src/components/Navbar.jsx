import { Link, NavLink } from "react-router-dom";

const links = [
  { to: "/", label: "Home", end: true },
  { to: "/start", label: "Partner 1" },
  { to: "/complete", label: "Partner 2" },
  { to: "/drops", label: "Drops" },
];

export default function Navbar() {
  return (
    <header className="sticky top-0 z-40 border-b border-cream/10 bg-plum/80 backdrop-blur-md">
      <nav className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-3">
        <Link to="/" className="font-display text-xl font-extrabold tracking-tight">
          <span className="text-frost">❄</span> Frosted<span className="text-coral">Booth</span>
        </Link>

        <ul className="flex items-center gap-1 text-sm font-medium">
          {links.map(({ to, label, end }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={end}
                className={({ isActive }) =>
                  `rounded-full px-3 py-1.5 transition-colors ${
                    isActive
                      ? "bg-coral text-cream"
                      : "text-cream/70 hover:bg-cream/10 hover:text-cream"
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