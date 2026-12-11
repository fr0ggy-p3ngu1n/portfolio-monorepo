import { useEffect, useState, type ReactNode } from 'react';
import { UpdateNowSchema, type NowData, type NowItem } from '@portfolio/shared';
import { api } from '../../lib/api';
import { nowMonth } from '../../lib/nowMonth';

const EMPTY: NowItem = { label: '', before: '', link: { href: 'https://', text: '' }, after: '' };
const input =
  'w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500';

// Edits the homepage "Now" card. Saving goes live on the next page load (the
// site refetches it); the next deploy also bakes it into the static HTML.
export default function NowSection() {
  const [items, setItems] = useState<NowItem[]>([]);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [status, setStatus] = useState<'loading' | 'idle' | 'saving' | 'saved' | 'error'>('loading');
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get<NowData>('/api/now')
      .then((d) => {
        setItems(d.items);
        setUpdatedAt(d.updatedAt);
        setStatus('idle');
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Could not load the Now card');
        setStatus('error');
      });
  }, []);

  const edit = (i: number, patch: (item: NowItem) => NowItem) => {
    setItems((prev) => prev.map((it, j) => (j === i ? patch(it) : it)));
    setStatus('idle');
  };
  const move = (i: number, by: -1 | 1) => {
    setItems((prev) => {
      const next = [...prev];
      [next[i], next[i + by]] = [next[i + by], next[i]];
      return next;
    });
    setStatus('idle');
  };

  const save = async () => {
    // Blank optional text is stored as absent, not ""
    const cleaned = items.map((it) => ({
      label: it.label.trim(),
      link: { href: it.link.href.trim(), text: it.link.text.trim() },
      ...(it.before ? { before: it.before } : {}),
      ...(it.after ? { after: it.after } : {}),
    }));
    const parsed = UpdateNowSchema.safeParse({ items: cleaned });
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const line = typeof issue.path[1] === 'number' ? `Line ${issue.path[1] + 1}: ` : '';
      setError(line + issue.message);
      setStatus('error');
      return;
    }
    setStatus('saving');
    setError('');
    try {
      const saved = await api.put<NowData>('/api/now', parsed.data);
      setItems(saved.items);
      setUpdatedAt(saved.updatedAt);
      setStatus('saved');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
      setStatus('error');
    }
  };

  return (
    <section>
      <div className="flex items-baseline justify-between mb-4">
        <h2 className="text-xl font-bold text-gray-900">Now card</h2>
        {updatedAt && <span className="text-sm text-gray-500">Shows “Updated {nowMonth(updatedAt)}”</span>}
      </div>
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-5">
        <p className="text-sm text-gray-600">
          Each line reads: <b>label</b>, then text before the link, the link, and text after it. Saving updates
          the date and is live on the next page load.
        </p>

        {status === 'loading' && <p className="text-sm text-gray-500">Loading…</p>}

        {items.map((it, i) => (
          <div key={i} className="rounded-lg border border-gray-200 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-gray-500">Line {i + 1}</span>
              <div className="space-x-3 text-sm">
                <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="text-gray-600 hover:text-gray-900 disabled:opacity-30">↑ Up</button>
                <button type="button" onClick={() => move(i, 1)} disabled={i === items.length - 1} className="text-gray-600 hover:text-gray-900 disabled:opacity-30">↓ Down</button>
                <button type="button" onClick={() => { setItems((p) => p.filter((_, j) => j !== i)); setStatus('idle'); }} className="text-red-600 hover:underline">Remove</button>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-[10rem_1fr]">
              <Field label="Label">
                <input className={input} value={it.label} maxLength={24} placeholder="Shipping" onChange={(e) => edit(i, (x) => ({ ...x, label: e.target.value }))} />
              </Field>
              <Field label="Text before the link (optional)">
                <input className={input} value={it.before ?? ''} maxLength={120} placeholder="the Pro Applications team at " onChange={(e) => edit(i, (x) => ({ ...x, before: e.target.value }))} />
              </Field>
            </div>
            <div className="grid gap-3 sm:grid-cols-[10rem_1fr]">
              <Field label="Link text">
                <input className={input} value={it.link.text} maxLength={60} placeholder="Sprout AAC" onChange={(e) => edit(i, (x) => ({ ...x, link: { ...x.link, text: e.target.value } }))} />
              </Field>
              <Field label="Link URL">
                <input className={input} value={it.link.href} type="url" placeholder="https://" onChange={(e) => edit(i, (x) => ({ ...x, link: { ...x.link, href: e.target.value } }))} />
              </Field>
            </div>
            <Field label="Text after the link (optional)">
              <input className={input} value={it.after ?? ''} maxLength={200} placeholder=": v0.2 is in progress" onChange={(e) => edit(i, (x) => ({ ...x, after: e.target.value }))} />
            </Field>
            <p className="text-sm text-gray-700 bg-gray-50 rounded-md px-3 py-2">
              <span className="block text-xs font-mono text-pink-700">{it.label || 'Label'}</span>
              {it.before}
              <span className="font-medium text-blue-700">{it.link.text || 'link'}</span>
              {it.after}
            </p>
          </div>
        ))}

        {status !== 'loading' && (
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => { setItems((p) => [...p, { ...EMPTY, link: { ...EMPTY.link } }]); setStatus('idle'); }}
              disabled={items.length >= 6}
              className="px-4 py-2 text-sm font-medium rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            >
              Add line
            </button>
            <button
              type="button"
              onClick={save}
              disabled={status === 'saving' || items.length === 0}
              className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {status === 'saving' ? 'Saving…' : 'Save'}
            </button>
            {status === 'saved' && <span className="text-sm text-green-600 font-medium">✓ Saved, live on next page load</span>}
            {status === 'error' && <span className="text-sm text-red-600">{error}</span>}
          </div>
        )}
      </div>
    </section>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="block text-xs font-medium text-gray-600 mb-1">{label}</span>
      {children}
    </label>
  );
}
