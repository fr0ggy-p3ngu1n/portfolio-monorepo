import { useEffect, useState } from 'react';
import { api } from '../../lib/api';

type Entry = { id: string; name: string; score: number; createdAt: string };

// Ring Runner scores: remove junk scores or names that shouldn't be public.
export default function LeaderboardSection() {
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [error, setError] = useState('');
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    api
      .get<{ entries: Entry[] }>('/api/leaderboard/all')
      .then((d) => setEntries(d.entries))
      .catch((err) => setError(err instanceof Error ? err.message : 'Could not load scores'));
  }, []);

  const remove = async (e: Entry) => {
    if (!confirm(`Delete ${e.name}'s score of ${e.score}?`)) return;
    setError('');
    try {
      await api.delete(`/api/leaderboard/${e.id}`);
      setEntries((prev) => prev?.filter((x) => x.id !== e.id) ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const shown = entries ? (showAll ? entries : entries.slice(0, 20)) : [];

  return (
    <section>
      <div className="flex items-baseline justify-between mb-4">
        <h2 className="text-xl font-bold text-gray-900">Ring Runner leaderboard</h2>
        {entries && <span className="text-sm text-gray-500">{entries.length} scores · the site shows the top 10</span>}
      </div>
      {error && <p className="text-sm text-red-600 mb-3">{error}</p>}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        {!entries ? (
          <p className="text-center py-8 text-gray-500">Loading…</p>
        ) : entries.length === 0 ? (
          <p className="text-center py-8 text-gray-500">No scores yet.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="text-left px-4 py-3 font-medium text-gray-700 w-12">#</th>
                <th className="text-left px-4 py-3 font-medium text-gray-700">Name</th>
                <th className="text-right px-4 py-3 font-medium text-gray-700">Score</th>
                <th className="text-left px-4 py-3 font-medium text-gray-700">When</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {shown.map((e, i) => (
                <tr key={e.id} className={i < 10 ? '' : 'text-gray-500'}>
                  <td className="px-4 py-2.5 text-gray-400">{i + 1}</td>
                  <td className="px-4 py-2.5 font-mono text-gray-900">{e.name}</td>
                  <td className="px-4 py-2.5 text-right font-mono">{e.score.toLocaleString('en-US')}</td>
                  <td className="px-4 py-2.5 text-gray-500">{new Date(e.createdAt).toLocaleDateString()}</td>
                  <td className="px-4 py-2.5 text-right">
                    <button type="button" onClick={() => remove(e)} className="text-red-600 hover:underline">Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {entries && entries.length > 20 && (
        <button type="button" onClick={() => setShowAll((s) => !s)} className="mt-3 text-sm text-blue-600 hover:underline">
          {showAll ? 'Show top 20' : `Show all ${entries.length}`}
        </button>
      )}
    </section>
  );
}
