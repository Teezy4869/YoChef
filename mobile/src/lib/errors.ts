/** Default fallback message when an error has no user-readable text. */
export const DEFAULT_ERROR_MESSAGE = "Có lỗi xảy ra. Vui lòng thử lại.";

/** User-facing domain or API error raised by data-access helpers. */
export class AppError extends Error {}

/**
 * Extracts a user-facing error message from an unknown thrown value.
 * When `onlyAppError` is true, non-AppError exceptions fall back to `fallback`
 * so unexpected runtime errors do not leak raw technical messages.
 */
export function getErrorMessage(
  error: unknown,
  fallback: string = DEFAULT_ERROR_MESSAGE,
  onlyAppError = false,
): string {
  if (onlyAppError && !(error instanceof AppError)) {
    return fallback;
  }
  if (error instanceof Error && error.message.trim() !== "") {
    return error.message;
  }
  return fallback;
}
