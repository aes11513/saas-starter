export default function Analytics() {
  const bars = [12, 19, 8, 22, 30, 18, 24, 28, 33, 21, 17, 26, 31, 35];
  const max = Math.max(...bars);
  return (
    <main className="mx-auto max-w-5xl px-6 py-12">
      <h1 className="text-3xl font-bold">Analytics</h1>
      <p className="mt-2 text-slate-400">Events per day · last 14 days (seeded fake data).</p>
      <div className="mt-8 flex h-48 items-end gap-2 rounded-lg border border-slate-800 bg-slate-900/40 p-4">
        {bars.map((v, i) => (
          <div key={i} className="flex-1 rounded-t bg-emerald-400" style={{ height: `${(v / max) * 100}%` }} />
        ))}
      </div>
    </main>
  );
}
