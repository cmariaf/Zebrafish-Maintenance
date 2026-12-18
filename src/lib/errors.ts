/** An error whose message is safe and helpful to show to the user. */
export class UserError extends Error {
  constructor(
    message: string,
    public field?: string,
  ) {
    super(message);
  }
}
