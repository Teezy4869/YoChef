import { type Content, type ContentStatus, type ReportStatus } from '@/features/moderation/api/moderation';

export const STATUS_LABEL: Record<ContentStatus, string> = { pending: 'Chờ duyệt', approved: 'Đã duyệt', rejected: 'Đã từ chối' };
export const REPORT_LABEL: Record<ReportStatus, string> = { open: 'Mới', reviewing: 'Đang xem', resolved: 'Đã xử lý', dismissed: 'Bỏ qua' };
export const KIND: Record<Content['table'], string> = { comments: 'Bình luận', cooking_photos: 'Ảnh' };
