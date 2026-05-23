import { Radar, UserPlus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/router";
import { FormEvent, useState } from "react";
import { api, setToken } from "../lib/api";

export default function RegisterPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    try {
      const token = await api.register(email, password, fullName);
      setToken(token.access_token);
      router.push("/preferences");
    } catch (exc) {
      setError(exc instanceof Error ? exc.message : "Registration failed");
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
            <h1 className="text-2xl font-semibold text-ink">Create account</h1>
          </div>
        </div>
        <p className="mt-4 text-sm leading-6 text-stone-600">Set up your local profile, then upload your CV and tune your Bavaria job preferences.</p>
        <div className="mt-6 space-y-4">
          <input value={fullName} onChange={(event) => setFullName(event.target.value)} placeholder="Full name" />
          <input value={email} onChange={(event) => setEmail(event.target.value)} type="email" placeholder="Email" required />
          <input value={password} onChange={(event) => setPassword(event.target.value)} type="password" placeholder="Password" required minLength={8} />
        </div>
        {error && <p className="mt-4 text-sm text-coral">{error}</p>}
        <button className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-md bg-ink px-4 py-2 text-sm font-semibold text-white hover:bg-moss">
          <UserPlus className="h-4 w-4" />
          Create account
        </button>
        <p className="mt-4 text-sm text-stone-600">
          Already registered? <Link className="font-semibold text-moss" href="/login">Sign in</Link>
        </p>
      </form>
    </main>
  );
}
