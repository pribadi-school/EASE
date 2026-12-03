/** Thrown when a signed-in user tries to touch data that isn't theirs. */
export class ForbiddenError extends Error {
  constructor(message = "You don't have access to this.") {
    super(message);
    this.name = "ForbiddenError";
  }
}
