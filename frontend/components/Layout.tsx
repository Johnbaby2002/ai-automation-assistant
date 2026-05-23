import { BarChart3, Bell, BriefcaseBusiness, FileText, Heart, Inbox, LogOut, Settings, Sparkles, Workflow } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/router";
import type { ReactNode } from "react";
import { clearToken } from "../lib/api";

const navSections = [
  {
    label: "Work queue",
    items: [
      { href: "/", label: "Dashboard", icon: BarChart3 },
      { href: "/jobs", label: "Job Inbox", icon: BriefcaseBusiness },
      { href: "/applications", label: "Applications", icon: Heart }
    ]
  },
  {
    label: "Automation",
    items: [
      { href: "/automation", label: "Automation", icon: Workflow },
      { href: "/sources", label: "Connectors", icon: Inbox },
      { href: "/saved-searches", label: "Searches", icon: Bell }
    ]
  },
  {
    label: "Profile",
    items: [
      { href: "/preferences", label: "Preferences", icon: Settings },
      { href: "/resume", label: "Resume", icon: FileText }
    ]
  }
];

export function Layout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const logout = () => {
    clearToken();
    router.push("/login");
  };

  return (
    <div className="min-h-screen bg-[#f7f5ef]">
      <aside className="fixed inset-y-0 left-0 hidden w-72 border-r border-stone-200 bg-white/95 md:block">
        <div className="px-5 py-5">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-md bg-ink text-white shadow-soft">
              <Sparkles className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-coral">Automation Lab</p>
              <h1 className="text-lg font-semibold text-ink">Student job bot</h1>
            </div>
          </div>
          <div className="mt-5 rounded-md border border-stone-200 bg-stone-50 p-3">
            <div className="flex items-center justify-between text-xs font-medium text-stone-600">
              <span>Automation MVP</span>
              <span className="rounded-md bg-mint px-2 py-1 text-ink">Ready</span>
            </div>
            <p className="mt-2 text-xs leading-5 text-stone-500">Ingest alerts, dedupe jobs, score fit, and draft applications.</p>
          </div>
        </div>
        <nav className="space-y-5 px-3">
          {navSections.map((section) => (
            <div key={section.label}>
              <p className="px-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-stone-400">{section.label}</p>
              <div className="mt-2 space-y-1">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const active = router.pathname === item.href;
                  return (
                    <Link
                      href={item.href}
                      key={item.href}
                      className={`flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium ${
                        active ? "bg-ink text-white shadow-soft" : "text-stone-600 hover:bg-stone-100 hover:text-ink"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
        <button
          onClick={logout}
          className="absolute bottom-5 left-3 right-3 flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium text-stone-600 hover:bg-stone-100 hover:text-ink"
        >
          <LogOut className="h-4 w-4" />
          Sign out
        </button>
      </aside>
      <div className="sticky top-0 z-20 border-b border-stone-200 bg-white/95 px-4 py-3 md:hidden">
        <div className="flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 text-sm font-semibold text-ink">
            <Sparkles className="h-5 w-5 text-coral" />
            Job Automation Lab
          </Link>
          <button onClick={logout} title="Sign out" className="rounded-md border border-stone-300 p-2 text-stone-700">
            <LogOut className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {navSections.flatMap((section) => section.items).map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold ${
                router.pathname === item.href ? "bg-ink text-white" : "bg-stone-100 text-stone-700"
              }`}
            >
              {item.label}
            </Link>
          ))}
        </div>
      </div>
      <main className="md:pl-72">
        <div className="mx-auto max-w-[1500px] px-4 py-6 sm:px-6 lg:px-8">{children}</div>
      </main>
    </div>
  );
}
