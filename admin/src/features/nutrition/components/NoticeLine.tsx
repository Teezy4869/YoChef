import type { Notice } from '@/features/nutrition/utils/form';

export function NoticeLine({ notice }: { notice: Notice }) {
  return notice ? (
    <p role={notice.ok ? 'status' : 'alert'} className={notice.ok ? 'text-green-800' : 'text-red-700'}>
      {notice.text}
    </p>
  ) : null;
}
