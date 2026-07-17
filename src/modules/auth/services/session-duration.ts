export const STANDARD_SESSION_MAX_AGE_SECONDS = 12 * 60 * 60;
export const REMEMBERED_SESSION_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

export function sessionMaxAgeForRemembered(remember: boolean): number {
  return remember
    ? REMEMBERED_SESSION_MAX_AGE_SECONDS
    : STANDARD_SESSION_MAX_AGE_SECONDS;
}

export function normalizeSessionMaxAge(value: unknown): number {
  return value === REMEMBERED_SESSION_MAX_AGE_SECONDS
    ? REMEMBERED_SESSION_MAX_AGE_SECONDS
    : STANDARD_SESSION_MAX_AGE_SECONDS;
}
