import { LockKeyhole, Radar } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/router";
import { FormEvent, useState } from "react";
import { api, setToken } from "../lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    try {
      const token = await api.login(email, password);
      setToken(token.access_token);
      router.push("/");
    } catch (exc) {
      setError(exc instanceof Error ? exc.message : "Login failed");
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-[#f7f5ef] px-4 py-10">
      <form onSubmit={submit} className="w-full max-w-md rounded-md border border-stone-200 bg-white p-8 shadow-soft">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-md bg-ink text-white">
            <Radar className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-coral">Automation Lab</p>
            <h1 className="text-2xl font-semibold text-ink">Sign in</h1>
          </div>
        </div>
        <p className="mt-4 text-sm leading-6 text-stone-600">Open your local job command center and continue reviewing CV-ranked alerts.</p>
        <div className="mt-6 space-y-4">
          <input value={email} onChange={(event) => setEmail(event.target.value)} type="email" placeholder="Email" required />
          <input value={password} onChange={(event) => setPassword(event.target.value)} type="password" placeholder="Password" required />
        </div>
        {error && <p className="mt-4 text-sm text-coral">{error}</p>}
        <button className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-md bg-ink px-4 py-2 text-sm font-semibold text-white hover:bg-moss">
          <LockKeyhole className="h-4 w-4" />
          Sign in
        </button>
        <p className="mt-4 text-sm text-stone-600">
          New here? <Link className="font-semibold text-moss" href="/register">Create an account</Link>
        </p>
      </form>
    </main>
  );
}
