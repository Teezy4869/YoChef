import { useEffect, useState, type FormEvent } from 'react';

import { useAdminAuth } from '@/features/auth/stores/AdminAuth';
import {
  listIngredients,
  NUTRIENTS,
  PANTRY_GROUPS,
  saveMapping,
  searchUsda,
  setIngredientPantryGroup,
  show,
  STATUS_LABEL,
  verifyMapping,
  type CanonicalFood,
  type IngredientRow,
  type PantryGroup,
} from '@/features/nutrition/api/nutrition';
import { input, btn, messageOf, type Notice } from '@/features/nutrition/utils/form';

import { NoticeLine } from './NoticeLine';

export function IngredientsTab() {
  const { client } = useAdminAuth();
  const [search, setSearch] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [rows, setRows] = useState<{ key: string; list: IngredientRow[]; error: string | null } | null>(null);
  const [picked, setPicked] = useState<IngredientRow | null>(null);
  const [query, setQuery] = useState('');
  const [foods, setFoods] = useState<CanonicalFood[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const key = `${search}#${attempt}`;

  useEffect(() => {
    let active = true;
    const t = setTimeout(() => {
      listIngredients(client, search).then(
        (list) => active && setRows({ key, list, error: null }),
        (e: unknown) => active && setRows({ key, list: [], error: messageOf(e) }),
      );
    }, 250);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [client, search, key]);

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
  const lookup = async (e: FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setBusy(true);
    try {
      setFoods(await searchUsda(client, query));
    } catch (err) {
      setFoods(null);
      setNotice({ ok: false, text: messageOf(err) });
    } finally {
      setBusy(false);
    }
  };
  const current = rows?.list.find((r) => r.id === picked?.id) ?? picked;

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <div className="flex flex-col gap-2">
        <label className="flex flex-col gap-1 text-sm">
          Tìm nguyên liệu
          <input className={input} value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
        {!rows || rows.key !== key ? <p role="status">Đang tải…</p> : rows.error ? <p role="alert" className="text-red-700">{rows.error}</p> : (
          <ul className="flex max-h-[32rem] flex-col overflow-auto rounded border border-slate-200 bg-white">
            {rows.list.map((r) => (
              <li key={r.id}>
                <button type="button" className={`flex w-full justify-between px-3 py-2 text-left text-sm hover:bg-slate-50 ${picked?.id === r.id ? 'bg-orange-50' : ''}`}
                  onClick={() => (setPicked(r), setFoods(null), setQuery(''), setNotice(null))}>
                  <span>{r.name}</span>
                  <span className="text-xs text-slate-500">{STATUS_LABEL[r.mapping?.status ?? 'UNMAPPED']}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {current ? (
        <div className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4" aria-label={`Dinh dưỡng của ${current.name}`}>
          <h2 className="text-lg font-semibold">{current.name}</h2>
          <label className="flex items-center gap-2 text-sm">
            <span>Nhóm tủ lạnh</span>
            <select
              className={input}
              aria-label="Nhóm tủ lạnh"
              value={current.pantryGroup}
              disabled={busy}
              onChange={(e) =>
                act(
                  () => setIngredientPantryGroup(client, current.id, e.target.value as PantryGroup),
                  'Đã cập nhật nhóm tủ lạnh.',
                )
              }
            >
              {PANTRY_GROUPS.map(([val, label]) => (
                <option key={val} value={val}>{label}</option>
              ))}
            </select>
          </label>
          <p className="text-sm">
            Trạng thái: <strong>{STATUS_LABEL[current.mapping?.status ?? 'UNMAPPED']}</strong>
            {current.mapping?.description ? ` · USDA ${current.mapping.externalId}: ${current.mapping.description}` : ''}
          </p>
          {current.mapping ? (
            <dl className="grid grid-cols-2 gap-1 text-sm">
              {NUTRIENTS.map(([k, label, unit]) => (
                <div key={k} className="flex justify-between gap-2"><dt>{label} /100 g</dt><dd>{show(current.mapping!.values[k], unit)}</dd></div>
              ))}
            </dl>
          ) : null}
          <div className="flex gap-2">
            {current.mapping && ['CANDIDATE', 'NEEDS_REVIEW'].includes(current.mapping.status) ? (
              <button type="button" className={`${btn} bg-green-700 text-white`} disabled={busy} onClick={() => act(() => verifyMapping(client, current.id), 'Đã xác minh.')}>
                Xác minh
              </button>
            ) : null}
            <button type="button" className={`${btn} border border-slate-300`} disabled={busy} onClick={() => act(() => saveMapping(client, current.id, null, 'UNAVAILABLE'), 'Đã ghi nhận không có dữ liệu.')}>
              Không có dữ liệu
            </button>
          </div>
          <form onSubmit={lookup} className="flex items-end gap-2">
            <label className="flex flex-1 flex-col gap-1 text-sm">
              Tìm trên USDA (tiếng Anh, ví dụ “pork loin raw”)
              <input className={input} value={query} onChange={(e) => setQuery(e.target.value)} maxLength={100} />
            </label>
            <button type="submit" className={`${btn} border border-slate-300`} disabled={busy || !query.trim()}>Tìm</button>
          </form>
          <NoticeLine notice={notice} />
          {foods ? (
            foods.length === 0 ? <p className="text-sm text-slate-600">Không có kết quả.</p> : (
              <ul className="flex flex-col gap-2">
                {foods.map((f) => (
                  <li key={f.externalId} className="rounded border border-slate-200 p-2 text-sm" aria-label={`USDA ${f.externalId}`}>
                    <p className="font-medium">{f.description}</p>
                    <p className="text-xs text-slate-500">
                      {f.dataType} · {f.basis ? 'trên 100 g' : 'không rõ căn cứ, không dùng được'}
                    </p>
                    <p className="text-xs">
                      {show(f.nutrients.energyKcal, 'kcal')} · đạm {show(f.nutrients.proteinG, 'g')} · béo {show(f.nutrients.fatG, 'g')} · bột {show(f.nutrients.carbsG, 'g')} · natri {show(f.nutrients.sodiumMg, 'mg')}
                    </p>
                    <button type="button" className={`${btn} mt-1 border border-slate-300`} disabled={busy || !f.basis}
                      onClick={() => act(() => saveMapping(client, current.id, f, 'CANDIDATE'), 'Đã lưu làm ứng viên. Kiểm tra rồi bấm Xác minh.')}>
                      Dùng thực phẩm này
                    </button>
                  </li>
                ))}
              </ul>
            )
          ) : null}
        </div>
      ) : (
        <p className="text-slate-600">Chọn một nguyên liệu.</p>
      )}
    </div>
  );
}
