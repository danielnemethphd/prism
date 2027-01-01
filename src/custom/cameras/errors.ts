/** The account refused the saved sign-in, so retrying cannot help. */
export class SignInNeededError extends Error {
  constructor(message = 'Sign in again') {
    super(message);
    this.name = 'SignInNeededError';
  }
}

/** Anything else that went wrong, with words fit to show on the wall. */
export class CameraError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CameraError';
  }
}
