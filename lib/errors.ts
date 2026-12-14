// Turns errors from Supabase or the network into short messages for the user.
export function friendlyError(error: unknown): string {
  const message = error instanceof Error ? error.message : typeof error === 'string' ? error :
    error && typeof error === 'object' && 'message' in error && typeof error.message === 'string' ? error.message : '';
  const lower = message.toLowerCase();

  if (lower.includes('invalid login credentials')) return 'Email or password is wrong.';
  if (lower.includes('email not confirmed')) return 'This account is not active yet. Contact Tenant Relations.';
  if (lower.includes('failed to fetch') || lower.includes('network request failed') || lower.includes('networkerror')) {
    return "Can't reach the server. Check your internet connection and try again.";
  }
  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return 'Too many tries. Please wait a few minutes and try again.';
  }
  if (lower.includes('jwt expired') || lower.includes('refresh token')) {
    return 'Your session has ended. Please log in again.';
  }
  if (lower.includes('row-level security') || lower.includes('permission denied')) {
    return 'You do not have permission to do this. Refresh the page or contact Tenant Relations.';
  }
  if (lower.includes('duplicate key')) return 'This information already exists. Refresh and check before trying again.';
  if (lower.includes('timeout') || lower.includes('timed out')) {
    return 'The server took too long to respond. Check whether your change was saved before retrying.';
  }
  // Messages written in our own database rules are already plain English.
  return message || 'Something went wrong. Please try again.';
}
