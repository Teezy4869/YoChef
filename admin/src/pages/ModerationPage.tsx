import { useEffect, useState } from 'react';

import { useAdminAuth } from '@/features/auth/stores/AdminAuth';
import {
  addReviewRule,
  deleteReviewRule,
  fetchQueue,
  fetchReports,
  fetchReviewRules,
  moderate,
  REASON_LABEL,
  REVIEW_MODE_LABEL,
  toggleReviewRule,
  updateReport,
  type Content,
  type ContentStatus,
  type Report,
  type ReportStatus,
  type ReviewRule,
  type ReviewRuleMode,
} from '@/features/moderation/api/moderation';

const STATUS_LABEL: Record<ContentStatus, string> = { pending: 'Chờ duyệt', approved: 'Đã duyệt', rejected: 'Đã từ chối' };
const REPORT_LABEL: Record<ReportStatus, string> = { open: 'Mới', reviewing: 'Đang xem', resolved: 'Đã xử lý', dismissed: 'Bỏ qua' };
const KIND: Record<Content['table'], string> = { comments: 'Bình luận', cooking_photos: 'Ảnh' };
const OPEN: ReportStatus[] = ['open', 'reviewing'];
const CLOSED: ReportStatus[] = ['resolved', 'dismissed'];
const btn = 'rounded px-3 py-1.5 text-sm font-medium disabled:opacity-50';
const messageOf = (e: unknown) => (e instanceof Error ? e.message : 'Có lỗi xảy ra.');

function Preview({ c }: { c: Content | null }) {
  if (!c) return <p className="text-sm text-slate-500">Nội dung đã bị xóa.</p>;
  return (
    <div className="flex flex-col gap-1">
      <p className="text-xs text-slate-500">
        {KIND[c.table]} của {c.authorName ?? 'người dùng YoChef'} · {STATUS_LABEL[c.status]}
      </p>
      {c.table === 'cooking_photos' ? (
        c.url ? <img src={c.url} alt={c.text ?? 'Ảnh chờ duyệt'} className="max-h-48 w-auto rounded" /> : <p className="text-sm text-slate-500">Không tải được ảnh.</p>
      ) : null}
      {c.text ? <p className="whitespace-pre-wrap">{c.text}</p> : null}
    </div>
  );
}

const TAB_LABEL: Record<'queue' | 'reports' | 'rules', string> = {
  queue: 'Hàng chờ duyệt',
  reports: 'Báo cáo vi phạm',
  rules: 'Từ khóa kiểm duyệt',
};

/** Content queue, user reports, and keyword review rules (moderator, super_admin). */
export function ModerationPage() {
  const { client } = useAdminAuth();
  const [tab, setTab] = useState<'queue' | 'reports' | 'rules'>('queue');
  const [showClosed, setShowClosed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const key = `${tab}#${showClosed}#${attempt}`;
  const [loaded, setLoaded] = useState<{
    key: string;
    queue: Content[];
    reports: Report[];
    rules: ReviewRule[];
    error: string | null;
  } | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [pattern, setPattern] = useState('');
  const [matchMode, setMatchMode] = useState<ReviewRuleMode>('folded_word');
  const [ruleNote, setRuleNote] = useState('');
  const [ruleQuery, setRuleQuery] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    (tab === 'queue'
      ? fetchQueue(client).then((queue) => ({ queue, reports: [] as Report[], rules: [] as ReviewRule[] }))
      : tab === 'reports'
        ? fetchReports(client, showClosed ? CLOSED : OPEN).then((reports) => ({ queue: [] as Content[], reports, rules: [] as ReviewRule[] }))
        : fetchReviewRules(client).then((rules) => ({ queue: [] as Content[], reports: [] as Report[], rules }))
    ).then(
      (r) => active && setLoaded({ key, ...r, error: null }),
      (e: unknown) => active && setLoaded({ key, queue: [], reports: [], rules: [], error: messageOf(e) }),
    );
    return () => {
      active = false;
    };
  }, [client, tab, showClosed, key]);

  const act = async (id: string, work: () => Promise<void>, done: string) => {
    setNotice(null);
    setBusy(id);
    try {
      await work();
      setNotice({ ok: true, text: done });
      setNotes((n) => ({ ...n, [id]: '' }));
      setAttempt((a) => a + 1);
    } catch (e) {
      setNotice({ ok: false, text: messageOf(e) });
    } finally {
      setBusy(null);
    }
  };

  const current = loaded?.key === key ? loaded : null;
  const noteField = (id: string, label: string) => (
    <label className="flex flex-col gap-1 text-sm">
      {label}
      <input
        className="rounded border border-slate-300 px-2 py-1"
        value={notes[id] ?? ''}
        maxLength={1000}
        onChange={(e) => setNotes((n) => ({ ...n, [id]: e.target.value }))}
      />
    </label>
  );

  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">Kiểm duyệt</h1>
      <div role="tablist" className="flex flex-wrap gap-2">
        {(['queue', 'reports', 'rules'] as const).map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            className={`${btn} ${tab === t ? 'bg-orange-700 text-white' : 'border border-slate-300'}`}
            onClick={() => setTab(t)}
          >
            {TAB_LABEL[t]}
          </button>
        ))}
      </div>
      {notice ? (
        <p role={notice.ok ? 'status' : 'alert'} className={notice.ok ? 'text-green-800' : 'text-red-700'}>
          {notice.text}
        </p>
      ) : null}
      {!current ? (
        <p role="status">Đang tải…</p>
      ) : current.error ? (
        <p role="alert" className="text-red-700">
          {current.error}
        </p>
      ) : tab === 'queue' ? (
        current.queue.length === 0 ? (
          <p className="text-slate-600">Không còn nội dung chờ duyệt.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {current.queue.map((c) => (
              <li key={`${c.table}:${c.id}`} className="flex flex-col gap-2 rounded-lg border border-slate-200 bg-white p-4" aria-label={`${KIND[c.table]} chờ duyệt`}>
                <Preview c={c} />
                {noteField(c.id, 'Lý do (không bắt buộc)')}
                <div className="flex gap-2">
                  <button
                    className={`${btn} bg-green-700 text-white`}
                    disabled={busy !== null}
                    onClick={() => act(c.id, () => moderate(client, c, 'approved', notes[c.id] ?? ''), `Đã duyệt ${KIND[c.table].toLowerCase()}.`)}
                  >
                    Duyệt
                  </button>
                  <button
                    className={`${btn} bg-red-700 text-white`}
                    disabled={busy !== null}
                    onClick={() => act(c.id, () => moderate(client, c, 'rejected', notes[c.id] ?? ''), `Đã từ chối ${KIND[c.table].toLowerCase()}.`)}
                  >
                    Từ chối
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )
      ) : tab === 'reports' ? (
        <>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={showClosed} onChange={(e) => setShowClosed(e.target.checked)} />
            Xem báo cáo đã đóng
          </label>
          {current.reports.length === 0 ? (
            <p className="text-slate-600">{showClosed ? 'Chưa có báo cáo đã đóng.' : 'Không có báo cáo nào đang mở.'}</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {current.reports.map((r) => (
                <li key={r.id} className="flex flex-col gap-2 rounded-lg border border-slate-200 bg-white p-4" aria-label={`Báo cáo: ${REASON_LABEL[r.reason] ?? r.reason}`}>
                  <p className="text-sm">
                    <strong>{REASON_LABEL[r.reason] ?? r.reason}</strong> · {REPORT_LABEL[r.status]} · bởi {r.reporterName ?? 'người dùng YoChef'}
                  </p>
                  {r.details ? <p className="text-sm italic text-slate-700">“{r.details}”</p> : null}
                  {r.note ? <p className="text-sm text-slate-600">Ghi chú: {r.note}</p> : null}
                  <Preview c={r.content} />
                  {noteField(r.id, 'Ghi chú nội bộ (không bắt buộc)')}
                  <div className="flex flex-wrap gap-2">
                    {r.status === 'open' ? (
                      <button className={`${btn} border border-slate-300`} disabled={busy !== null} onClick={() => act(r.id, () => updateReport(client, r.id, 'reviewing', notes[r.id] ?? ''), 'Đã chuyển sang đang xem.')}>
                        Đang xem
                      </button>
                    ) : null}
                    {r.content && r.content.status !== 'rejected' && !showClosed ? (
                      <button
                        className={`${btn} bg-red-700 text-white`}
                        disabled={busy !== null}
                        onClick={() =>
                          act(
                            r.id,
                            async () => {
                              await moderate(client, r.content!, 'rejected', notes[r.id] || `Báo cáo: ${REASON_LABEL[r.reason] ?? r.reason}`);
                              await updateReport(client, r.id, 'resolved', notes[r.id] ?? '');
                            },
                            'Đã ẩn nội dung và đóng báo cáo.',
                          )
                        }
                      >
                        Ẩn nội dung
                      </button>
                    ) : null}
                    {!showClosed ? (
                      <>
                        <button className={`${btn} border border-slate-300`} disabled={busy !== null} onClick={() => act(r.id, () => updateReport(client, r.id, 'resolved', notes[r.id] ?? ''), 'Đã đóng báo cáo.')}>
                          Đã xử lý
                        </button>
                        <button className={`${btn} border border-slate-300`} disabled={busy !== null} onClick={() => act(r.id, () => updateReport(client, r.id, 'dismissed', notes[r.id] ?? ''), 'Đã bỏ qua báo cáo.')}>
                          Bỏ qua
                        </button>
                      </>
                    ) : (
                      <button className={`${btn} border border-slate-300`} disabled={busy !== null} onClick={() => act(r.id, () => updateReport(client, r.id, 'open', notes[r.id] ?? ''), 'Đã mở lại báo cáo.')}>
                        Mở lại
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : (
        <div className="flex flex-col gap-4">
          <p className="text-sm text-slate-600">
            Bình luận sạch sẽ được tự động duyệt ngay. Bình luận khớp với bất kỳ từ khóa đang bật nào dưới đây sẽ bị giữ lại ở hàng chờ để kiểm duyệt viên xem xét.
          </p>
          <form
            className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4"
            onSubmit={(e) => {
              e.preventDefault();
              void act(
                'add-rule',
                async () => {
                  await addReviewRule(client, pattern, matchMode, ruleNote);
                  setPattern('');
                  setRuleNote('');
                },
                'Đã thêm từ khóa kiểm duyệt.',
              );
            }}
          >
            <div className="grid gap-3 md:grid-cols-3">
              <label className="flex flex-col gap-1 text-sm">
                Từ khóa / mẫu cần chặn
                <input
                  className="rounded border border-slate-300 px-2 py-1.5"
                  value={pattern}
                  maxLength={200}
                  placeholder="Ví dụ: lừa đảo, zalo..."
                  onChange={(e) => setPattern(e.target.value)}
                />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                Kiểu khớp
                <select
                  className="rounded border border-slate-300 px-2 py-1.5"
                  value={matchMode}
                  onChange={(e) => setMatchMode(e.target.value as ReviewRuleMode)}
                >
                  <option value="folded_word">Từ khóa (bỏ dấu)</option>
                  <option value="raw_word">Từ đúng dấu</option>
                  <option value="raw_regex">Regex</option>
                </select>
              </label>
              <label className="flex flex-col gap-1 text-sm">
                Ghi chú (không bắt buộc)
                <input
                  className="rounded border border-slate-300 px-2 py-1.5"
                  value={ruleNote}
                  maxLength={200}
                  placeholder="Ví dụ: Spam, Xúc phạm..."
                  onChange={(e) => setRuleNote(e.target.value)}
                />
              </label>
            </div>
            <div>
              <button
                type="submit"
                className={`${btn} bg-orange-700 text-white`}
                disabled={busy !== null || !pattern.trim()}
              >
                Thêm từ khóa
              </button>
            </div>
          </form>

          <label className="flex flex-col gap-1 text-sm">
            Tìm trong danh sách
            <input
              className="max-w-sm rounded border border-slate-300 bg-white px-2 py-1.5"
              value={ruleQuery}
              placeholder="Lọc theo từ khóa hoặc ghi chú…"
              onChange={(e) => setRuleQuery(e.target.value)}
            />
          </label>

          {(() => {
            const q = ruleQuery.trim().toLowerCase();
            const filtered = q
              ? current.rules.filter(
                  (r) => r.pattern.toLowerCase().includes(q) || (r.note ?? '').toLowerCase().includes(q),
                )
              : current.rules;
            if (filtered.length === 0) {
              return <p className="text-slate-600">Không có từ khóa phù hợp.</p>;
            }
            return (
              <ul className="flex flex-col gap-2">
                {filtered.map((r) => (
                  <li
                    key={r.id}
                    aria-label={`Từ khóa: ${r.pattern}`}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-4 py-3"
                  >
                    <div className="flex flex-col gap-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <code className="rounded bg-slate-100 px-1.5 py-0.5 text-sm font-medium">{r.pattern}</code>
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-700">
                          {REVIEW_MODE_LABEL[r.matchMode]}
                        </span>
                        <span
                          className={`rounded px-2 py-0.5 text-xs font-medium ${
                            r.isActive ? 'bg-green-100 text-green-800' : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {r.isActive ? 'Đang bật' : 'Đang tắt'}
                        </span>
                      </div>
                      {r.note ? <p className="text-xs text-slate-500">Ghi chú: {r.note}</p> : null}
                    </div>
                    <div className="flex gap-2">
                      <button
                        className={`${btn} border border-slate-300`}
                        disabled={busy !== null}
                        onClick={() =>
                          act(
                            `toggle-${r.id}`,
                            () => toggleReviewRule(client, r.id, !r.isActive),
                            r.isActive ? 'Đã tắt từ khóa.' : 'Đã bật từ khóa.',
                          )
                        }
                      >
                        {r.isActive ? 'Tắt' : 'Bật'}
                      </button>
                      <button
                        className={`${btn} bg-red-700 text-white`}
                        disabled={busy !== null}
                        onClick={() =>
                          act(`del-${r.id}`, () => deleteReviewRule(client, r.id), 'Đã xóa từ khóa.')
                        }
                      >
                        Xóa
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            );
          })()}
        </div>
      )}
    </section>
  );
}
