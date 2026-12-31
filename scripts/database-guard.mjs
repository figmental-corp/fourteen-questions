/**
 * The Neon project is shared with other apps (D-34), so migrations must only
 * ever run against this app's own database.
 */
export const APP_DATABASE = "fourteen_questions";

/**
 * Throws unless `url` points at APP_DATABASE. Never puts the URL in the error,
 * since it contains the password and build logs may be widely readable.
 *
 * @param {string} name environment variable name, for the error message
 * @param {string | undefined} url
 * @returns {string} the validated URL
 */
export function requireAppDatabase(name, url) {
  if (!url) throw new Error(`${name} is not set`);

  let database;
  try {
    database = decodeURIComponent(new URL(url).pathname.slice(1));
  } catch {
    throw new Error(`${name} is not a valid connection string`);
  }

  if (database !== APP_DATABASE) {
    throw new Error(
      `${name} points at database "${database}", expected "${APP_DATABASE}". Refusing to migrate.`,
    );
  }
  return url;
}
