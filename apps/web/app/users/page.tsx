export default function Users() {
  const rows = Array.from({ length: 8 }, (_, i) => ({
    id: `usr_${i + 1}`,
    email: `user${i + 1}@alextod.dev`,
    role: i === 0 ? 'ADMIN' : 'USER',
  }));
  return (
    <main className="mx-auto max-w-5xl px-6 py-12">
      <h1 className="text-3xl font-bold">Users</h1>
      <table className="mt-6 w-full text-left text-sm">
        <thead className="text-slate-400">
          <tr><th className="py-2">ID</th><th>Email</th><th>Role</th></tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="border-t border-slate-800">
              <td className="py-2 font-mono text-slate-400">{r.id}</td>
              <td>{r.email}</td>
              <td>{r.role}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
