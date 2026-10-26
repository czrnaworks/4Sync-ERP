/**
 * Downloadable project source (temporary). The archive lives in `public/` and
 * is regenerated with `pnpm package:source` (scripts/package-source.py).
 * BASE_URL keeps the link valid when the app is served from a sub-path;
 * at the default base it resolves to `/4sync-erp-source.zip`.
 */
export const SOURCE_ARCHIVE_NAME = "4sync-erp-source.zip"
export const SOURCE_ARCHIVE_URL = `${import.meta.env.BASE_URL}${SOURCE_ARCHIVE_NAME}`
