/**
 * The error's class name and nothing else. Use it when the message could hold
 * private data: query parameters, a storage key, a URL.
 */
export function errorName(e: unknown): string {
  return e instanceof Error ? e.constructor.name : typeof e;
}
