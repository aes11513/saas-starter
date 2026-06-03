'use client';
import { useState } from 'react';

export default function Billing() {
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');

  async function upgrade() {
    setLoading(true);
    setMsg('');
    try {
      const r = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/billing/checkout`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`,
          'X-Org-Id': localStorage.getItem('orgId') ?? '',
        },
      });
      const data = await r.json();
      if (r.ok) window.location.href = data.url;
      else setMsg(`✗ ${data.error?.code}`);
    } catch {
      setMsg('✗ Network error');
    } finally { setLoading(false); }
  }

  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <h1 className="text-3xl font-bold">Billing</h1>
      <p className="mt-2 text-slate-400">Manage your subscription. Powered by Stripe (test mode).</p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <article className="rounded-xl border border-slate-800 bg-slate-900/60 p-6">
          <h2 className="text-xl font-semibold">Free</h2>
          <p className="mt-1 text-3xl font-bold">$0</p>
          <p className="mt-2 text-sm text-slate-400">Up to 3 members, 1k events / month.</p>
          <button className="mt-6 w-full cursor-not-allowed rounded border border-slate-700 py-2 opacity-50">
            Current plan
          </button>
        </article>
        <article className="rounded-xl border border-emerald-700/50 bg-emerald-950/30 p-6">
          <h2 className="text-xl font-semibold">Pro</h2>
          <p className="mt-1 text-3xl font-bold">$29 <span className="text-base text-slate-400">/ mo</span></p>
          <p className="mt-2 text-sm text-slate-400">Unlimited members, 100k events, audit log export.</p>
          <button
            onClick={upgrade}
            disabled={loading}
            className="mt-6 w-full rounded bg-emerald-500 py-2 font-semibold text-slate-950 disabled:opacity-50"
          >
            {loading ? '…' : 'Upgrade to Pro'}
          </button>
        </article>
      </div>
      {msg && <p className="mt-4 text-sm text-red-400">{msg}</p>}

      <p className="mt-8 text-xs text-slate-500">
        💡 Use Stripe test card <code>4242 4242 4242 4242</code> (any future expiry, any CVC).
      </p>
    </main>
  );
}
