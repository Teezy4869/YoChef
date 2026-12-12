import { type Content } from '@/features/moderation/api/moderation';
import { STATUS_LABEL, KIND } from '@/features/moderation/utils/labels';

export function Preview({ c }: { c: Content | null }) {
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
