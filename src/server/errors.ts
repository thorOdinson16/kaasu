/** An error whose message is safe to show to the user. Anything else is logged and hidden. */
export class ActionError extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
    this.name = "ActionError";
  }
}

/** Runs a server action; unexpected failures are logged and replaced with a generic message. */
export async function guard<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof ActionError) throw e;
    console.error("[kaasu] unexpected server error", e);
    throw new ActionError("Something went wrong. Please try again.", 500);
  }
}
