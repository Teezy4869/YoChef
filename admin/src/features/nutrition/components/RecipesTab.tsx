import { useState, type FormEvent } from 'react';

import { useAdminAuth } from '@/features/auth/stores/AdminAuth';
import {
  calculate,
  findRecipes,
  NUTRIENTS,
  REASON_LABEL,
  show,
  STATUS_LABEL,
  verifyRecipe,
  type RecipeResult,
} from '@/features/nutrition/api/nutrition';
import { input, btn, messageOf, type Notice } from '@/features/nutrition/utils/form';

import { NoticeLine } from './NoticeLine';

export function RecipesTab() {
  const { client } = useAdminAuth();
  const [search, setSearch] = useState('');
  const [found, setFound] = useState<{ id: string; name: string; status: string; nutrition: string | null }[]>([]);
  const [picked, setPicked] = useState<{ id: string; name: string } | null>(null);
  const [result, setResult] = useState<RecipeResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  const lookup = async (e: FormEvent) => {
    e.preventDefault();
    setNotice(null);
    try {
      setFound(await findRecipes(client, search));
    } catch (err) {
      setNotice({ ok: false, text: messageOf(err) });
    }
  };
  const run = async (recipe: { id: string; name: string }) => {
    setPicked(recipe);
    setNotice(null);
    setBusy(true);
    try {
      const res = await calculate(client, recipe.id);
      setResult(res);
      setFound((f) => f.map((x) => (x.id === recipe.id ? { ...x, nutrition: res.status } : x)));
    } catch (e) {
      setResult(null);
      setNotice({ ok: false, text: messageOf(e) });
    } finally {
      setBusy(false);
    }
  };
  const verify = async () => {
    if (!picked) return;
    setBusy(true);
    try {
      await verifyRecipe(client, picked.id);
      setResult((r) => (r ? { ...r, status: 'VERIFIED' } : r));
      setFound((f) => f.map((x) => (x.id === picked.id ? { ...x, nutrition: 'VERIFIED' } : x)));
      setNotice({ ok: true, text: 'Đã xác minh. Kết quả hiện công khai nếu công thức đã công bố.' });
    } catch (e) {
      setNotice({ ok: false, text: messageOf(e) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={lookup} className="flex items-end gap-2">
        <label className="flex flex-col gap-1 text-sm">Tìm công thức<input className={input} value={search} onChange={(e) => setSearch(e.target.value)} /></label>
        <button type="submit" className={`${btn} border border-slate-300`}>Tìm</button>
      </form>
      {found.length ? (
        <ul className="flex flex-col gap-1">
          {found.map((r) => (
            <li key={r.id} className="flex items-center gap-2 text-sm">
              <span>{r.name}</span>
              <span className="text-xs text-slate-500">{r.nutrition ? STATUS_LABEL[r.nutrition] : 'Chưa tính'}</span>
              <button type="button" className={`${btn} border border-slate-300`} disabled={busy} aria-label={`Tính dinh dưỡng ${r.name}`} onClick={() => void run(r)}>Tính</button>
            </li>
          ))}
        </ul>
      ) : null}
      <NoticeLine notice={notice} />
      {picked && result ? (
        <div className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4" aria-label="Kết quả dinh dưỡng">
          <h2 className="text-lg font-semibold">{picked.name}</h2>
          <p className="text-sm">
            Trạng thái: <strong>{STATUS_LABEL[result.status] ?? result.status}</strong> · đủ dữ liệu {Math.round(result.completeness * 100)}%
          </p>
          <table className="text-sm">
            <thead><tr className="text-left text-slate-600"><th className="pr-4">Chất</th><th className="pr-4">Cả món</th><th>Mỗi phần</th></tr></thead>
            <tbody>
              {NUTRIENTS.map(([k, label, unit]) => (
                <tr key={k}><td className="pr-4">{label}</td><td className="pr-4">{show(result.totals[k], unit)}</td><td>{show(result.per_serving?.[k], unit)}</td></tr>
              ))}
            </tbody>
          </table>
          {result.breakdown.some((b) => b.reasons.length) ? (
            <ul className="list-disc pl-5 text-sm text-amber-800">
              {result.breakdown.filter((b) => b.reasons.length).map((b) => (
                <li key={b.ingredient_id}>{b.name}: {b.reasons.map((r) => REASON_LABEL[r] ?? r).join(', ')}</li>
              ))}
            </ul>
          ) : null}
          {result.status === 'CALCULATED' ? (
            <button type="button" className={`${btn} self-start bg-green-700 text-white`} disabled={busy} onClick={() => void verify()}>Xác minh kết quả</button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
