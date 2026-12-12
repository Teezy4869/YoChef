

export const input = 'rounded border border-slate-300 px-2 py-1 text-sm';
export const btn = 'rounded px-3 py-1.5 text-sm font-medium disabled:opacity-50';
export const messageOf = (e: unknown) => (e instanceof Error ? e.message : 'Có lỗi xảy ra.');
export type Notice = { ok: boolean; text: string } | null;
