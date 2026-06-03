import Link from 'next/link';

export default function Home() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-24">
      <span className="rounded-full border border-emerald-700 bg-emerald-950/40 px-3 py-1 text-xs font-semibold text-emerald-400">
        v1.0 — multi-tenant
      </span>
      <h1 className="mt-4 text-4xl font-bold">SaaS Starter Kit</h1>
      <p className="mt-3 text-slate-400">
        Multi-tenant. Stripe billing. Background workers. Audit log. Real-world boilerplate
        that ships to production unchanged.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link className="rounded bg-emerald-500 px-4 py-2 font-semibold text-slate-950" href="/signin">
          Sign in
        </Link>
        <Link className="rounded border border-slate-700 px-4 py-2" href="/dashboard">Dashboard</Link>
        <Link className="rounded border border-slate-700 px-4 py-2" href="/users">Members</Link>
        <Link className="rounded border border-slate-700 px-4 py-2" href="/analytics">Analytics</Link>
        <Link className="rounded border border-slate-700 px-4 py-2" href="/billing">Billing</Link>
      </div>
    </main>
  );
}
