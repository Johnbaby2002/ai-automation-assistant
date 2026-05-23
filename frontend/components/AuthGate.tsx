import { Sparkles } from "lucide-react";
import { useRouter } from "next/router";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { getToken } from "../lib/api";

export function AuthGate({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!getToken()) {
      router.replace("/login");
      return;
    }
    setReady(true);
  }, [router]);

  if (!ready) {
    return (
      <div className="grid min-h-screen place-items-center bg-[#f7f5ef] p-8 text-sm text-stone-500">
        <div className="flex items-center gap-3 rounded-md border border-stone-200 bg-white px-4 py-3 shadow-soft">
          <Sparkles className="h-4 w-4 text-coral" />
          Loading workspace...
        </div>
      </div>
    );
  }
  return <>{children}</>;
}
