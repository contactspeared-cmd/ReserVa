/** An error carrying an HTTP status; the global error handler maps it to a JSON response. */
export class HttpError extends Error {
  constructor(status, message, code = undefined) {
    super(message);
    this.status = status;
    if (code) this.code = code;
  }
}
