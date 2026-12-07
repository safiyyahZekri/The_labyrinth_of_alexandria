/**
 * The body of every error the server sends (400, 404, 405, 409, 500). Mirrors the server's
 * ErrorResponse. With HttpClient it arrives as `HttpErrorResponse.error`.
 */
export interface ErrorResponse {
  status: number;
  /** The standard status text, e.g. 'Bad Request'. */
  error: string;
  /** A sentence that can be shown to the player, e.g. 'Cannot move UP ...: ... is a wall'. */
  message: string;
}
