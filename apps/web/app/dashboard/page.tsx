export default function Dashboard() {
  return (
    <main className="mx-auto max-w-5xl px-6 py-12">
      <h1 className="text-3xl font-bold">Dashboard</h1>
      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        {[
          { l: 'Total users', v: '1,284' },
          { l: 'Active today', v: '312' },
          { l: 'Revenue (MTD)', v: '$8,420' },
        ].map((k) => (
          <div key={k.l} className="rounded-lg border border-slate-800 bg-slate-900/60 p-5">
            <div className="text-sm text-slate-400">{k.l}</div>
            <div className="mt-1 text-2xl font-bold">{k.v}</div>
          </div>
        ))}
      </div>
    </main>
  );
}
