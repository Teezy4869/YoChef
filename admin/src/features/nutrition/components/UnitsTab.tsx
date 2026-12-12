import { useEffect, useState, type FormEvent } from 'react';

import { useAdminAuth } from '@/features/auth/stores/AdminAuth';
import {
  listConversions,
  listIngredients,
  saveConversion,
  verifyConversion,
  type Conversion,
  type IngredientRow,
} from '@/features/nutrition/api/nutrition';
import { input, btn, messageOf, type Notice } from '@/features/nutrition/utils/form';

import { NoticeLine } from './NoticeLine';

export function UnitsTab() {
  const { client } = useAdminAuth();
  const [attempt, setAttempt] = useState(0);
  const [list, setList] = useState<{ attempt: number; rows: Conversion[]; error: string | null } | null>(null);
  const [form, setForm] = useState({ unit: '', grams: '', ingredientId: '', source: '', method: '' });
  const [ingredients, setIngredients] = useState<IngredientRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  useEffect(() => {
    let active = true;
    listConversions(client).then(
      (rows) => active && setList({ attempt, rows, error: null }),
      (e: unknown) => active && setList({ attempt, rows: [], error: messageOf(e) }),
    );
    return () => {
      active = false;
    };
  }, [client, attempt]);
  useEffect(() => {
    listIngredients(client, '').then(setIngredients, () => setIngredients([]));
  }, [client]);

  const act = async (work: () => Promise<void>, done: string) => {
    setNotice(null);
    setBusy(true);
    try {
      await work();
      setNotice({ ok: true, text: done });
      setAttempt((a) => a + 1);
    } catch (e) {
      setNotice({ ok: false, text: messageOf(e) });
    } finally {
      setBusy(false);
    }
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    void act(
      () => saveConversion(client, { ...form, ingredientId: form.ingredientId || null, grams: Number(form.grams.replace(',', '.')) }),
      'Đã lưu quy đổi (chưa xác minh).',
    ).then(() => setForm({ unit: '', grams: '', ingredientId: '', source: '', method: '' }));
  };

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={submit} className="flex flex-wrap items-end gap-2 rounded-lg border border-slate-200 bg-white p-4">
        <label className="flex flex-col gap-1 text-sm">Đơn vị<input className={input} value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} /></label>
        <label className="flex flex-col gap-1 text-sm">Số gam cho 1 đơn vị<input className={`${input} w-28`} inputMode="decimal" value={form.grams} onChange={(e) => setForm({ ...form, grams: e.target.value })} /></label>
        <label className="flex flex-col gap-1 text-sm">
          Áp dụng cho
          <select className={input} value={form.ingredientId} onChange={(e) => setForm({ ...form, ingredientId: e.target.value })}>
            <option value="">Mọi nguyên liệu</option>
            {ingredients.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">Nguồn<input className={input} value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} /></label>
        <label className="flex flex-col gap-1 text-sm">Cách đo<input className={input} value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })} /></label>
        <button type="submit" className={`${btn} bg-orange-700 text-white`} disabled={busy}>Lưu quy đổi</button>
      </form>
      <NoticeLine notice={notice} />
      {!list ? <p role="status">Đang tải…</p> : list.error ? <p role="alert" className="text-red-700">{list.error}</p> : (
        <table className="w-full border-collapse bg-white text-sm">
          <thead><tr className="border-b border-slate-200 text-left text-slate-600"><th className="p-2">Đơn vị</th><th className="p-2">Gam</th><th className="p-2">Áp dụng cho</th><th className="p-2">Nguồn · cách đo</th><th className="p-2">Xác minh</th></tr></thead>
          <tbody>
            {list.rows.map((c) => (
              <tr key={c.id} className="border-b border-slate-100">
                <td className="p-2">{c.unit}</td>
                <td className="p-2">{String(c.grams).replace('.', ',')}</td>
                <td className="p-2">{c.ingredientName ?? 'Mọi nguyên liệu'}</td>
                <td className="p-2">{[c.source, c.method].filter(Boolean).join(' · ') || '—'}</td>
                <td className="p-2">
                  {c.verified ? 'Đã xác minh' : (
                    <button type="button" className={`${btn} border border-slate-300`} disabled={busy} aria-label={`Xác minh quy đổi ${c.unit}`}
                      onClick={() => act(() => verifyConversion(client, c.id), 'Đã xác minh quy đổi.')}>
                      Xác minh
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
