/** Loads data/zcta.csv (Census 2025 ZCTA centroids) into the zcta table. */
import { readFileSync } from "node:fs";

const CSV = new URL("../data/zcta.csv", import.meta.url);

/** @returns {{ zip: string; lat: number; lng: number }[]} */
export function readZcta() {
  return readFileSync(CSV, "utf8")
    .split("\n")
    .filter((line) => line !== "")
    .map((line) => {
      const [zip, lat, lng] = line.split(",");
      return { zip, lat: Number(lat), lng: Number(lng) };
    });
}

/**
 * Upserts every ZCTA. Rows are never deleted: profiles reference them.
 * Skips the write when the table already holds the same number of rows.
 *
 * @param {(sql: string, params: unknown[]) => Promise<{ rows: any[] }>} query
 * @returns {Promise<number>} rows written
 */
export async function loadZcta(query) {
  const rows = readZcta();
  const { rows: counted } = await query(
    "select count(*)::int as n from zcta",
    [],
  );
  // The count check won't notice changed coordinates with the same row count:
  // compare a checksum when the data is next refreshed.
  if (counted[0].n === rows.length) return 0;

  await query(
    `insert into zcta (zip, lat, lng)
     select * from unnest($1::text[], $2::real[], $3::real[])
     on conflict (zip) do update set lat = excluded.lat, lng = excluded.lng`,
    [rows.map((r) => r.zip), rows.map((r) => r.lat), rows.map((r) => r.lng)],
  );
  return rows.length;
}
