export type GitErrorCode =
  | 'invalid-ref'
  | 'repository-not-found'
  | 'repository-moved'
  | 'ref-not-found'
  | 'too-large'
  | 'too-many-files'
  | 'timeout'
  | 'cancelled'
  | 'git-failed';

/** The message is safe to show. Raw Git output stays in `cause`, for logs only. */
export class GitError extends Error {
  override readonly name = 'GitError';

  constructor(
    readonly code: GitErrorCode,
    message: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
  }
}
