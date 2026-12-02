export type AppRoute = "/" | "/security" | "/pricing" | "/dashboard";

interface NavbarProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute, hash?: string) => void;
}

export function Navbar({ currentRoute, onNavigate }: NavbarProps) {
  const navItems: Array<{ route: AppRoute; hash?: string; label: string }> = [
    { route: "/", hash: "sandbox", label: "Live Sandbox" },
    { route: "/security", label: "Security" },
    { route: "/pricing", label: "Pricing" },
    { route: "/dashboard", label: "Control Center" },
  ];

  return (
    <header className="sticky top-0 z-50 border-b border-slate-800/80 bg-[#070B12]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single text element wordmark */}
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onNavigate("/");
          }}
          className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 rounded-sm"
        >
          AutoPilot PM
        </a>

        {/* Zone 2: Clean single-line text navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7"
        >
          {navItems.map((item) => {
            const isActive =
              !item.hash && currentRoute === item.route;
            return (
              <a
                key={item.label}
                href={item.hash ? `${item.route}#${item.hash}` : item.route}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(item.route, item.hash);
                }}
                className={`text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 rounded-sm ${
                  isActive
                    ? "text-emerald-400"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: Single primary CTA */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => onNavigate("/dashboard")}
            className="min-h-[40px] rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors duration-150 hover:bg-emerald-400 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
          >
            Open Control Center
          </button>
        </div>
      </div>
    </header>
  );
}
