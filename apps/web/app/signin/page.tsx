'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function SignIn() {
  const router = useRouter();
  const [email, setEmail] = useState('demo@alextod.dev');
  const [password, setPassword] = useState('demo1234');
  const [msg, setMsg] = useState('');

  async function submit(path: '/auth/signin' | '/auth/demo') {
    setMsg('…');
    try {
      const r = await fetch(process.env.NEXT_PUBLIC_API_URL + path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: path === '/auth/demo' ? '{}' : JSON.stringify({ email, password }),
      });
      const data = await r.json();
      if (!r.ok) return setMsg(`✗ ${data.error?.code ?? 'ERROR'}`);
      localStorage.setItem('token', data.token);
      const primaryOrgId = data.memberships?.[0]?.orgId;
      if (primaryOrgId) localStorage.setItem('orgId', primaryOrgId);
      router.push('/dashboard');
    } catch { setMsg('✗ Network error'); }
  }

  return (
    <main className="mx-auto max-w-md px-6 py-16">
      <h1 className="text-3xl font-bold">Sign in</h1>
      <div className="mt-6 space-y-3">
        <input className="w-full rounded border border-slate-700 bg-slate-900 px-3 py-2"
               value={email} onChange={(e) => setEmail(e.target.value)} placeholder="email" />
        <input className="w-full rounded border border-slate-700 bg-slate-900 px-3 py-2"
               type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
        <div className="flex gap-2">
          <button onClick={() => submit('/auth/signin')}
                  className="flex-1 rounded bg-emerald-500 py-2 font-semibold text-slate-950">Sign in</button>
          <button onClick={() => submit('/auth/demo')}
                  className="rounded border border-slate-700 px-3 py-2">Try demo</button>
        </div>
        {msg && <p className="text-sm text-slate-400">{msg}</p>}
      </div>
    </main>
  );
}
