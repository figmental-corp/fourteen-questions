/** Loads data/question-library.csv (the starter questions) into question_library. */
import { readFileSync } from "node:fs";

const CSV = new URL("../data/question-library.csv", import.meta.url);
const HEADER = ["id", "category", "depth", "text"];
const CATEGORIES = [
  "playful",
  "curiosity",
  "values",
  "memory",
  "imagination",
  "craft",
  "shared",
];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * Splits CSV text into records of fields. Fields may be quoted ("" is a quote
 * inside); commas and quotes anywhere else are errors, not guesses.
 *
 * @param {string} csv
 * @returns {string[][]}
 */
function parseCsv(csv) {
  const records = [];
  let record = [];
  let field = "";
  let i = 0;
  const end = csv.length;

  while (i < end) {
    if (csv[i] === '"') {
      // Quoted field: runs to the next lone quote.
      i++;
      for (;;) {
        if (i >= end) throw new Error("Unterminated quote in question library");
        if (csv[i] === '"') {
          if (csv[i + 1] === '"') {
            field += '"';
            i += 2;
            continue;
          }
          i++;
          break;
        }
        field += csv[i++];
      }
      if (i < end && csv[i] !== "," && csv[i] !== "\n" && csv[i] !== "\r") {
        throw new Error("Text after a closing quote in question library");
      }
    } else {
      while (i < end && !",\n\r".includes(csv[i])) {
        if (csv[i] === '"') throw new Error("Stray quote in question library");
        field += csv[i++];
      }
    }

    if (csv[i] === ",") {
      record.push(field);
      field = "";
      i++;
      if (i >= end) {
        // A trailing comma leaves one more (empty) field.
        record.push("");
        records.push(record);
        record = [];
      }
      continue;
    }
    // End of record: "\n", "\r\n", or end of input.
    record.push(field);
    field = "";
    records.push(record);
    record = [];
    if (csv[i] === "\r") i++;
    if (csv[i] === "\n") i++;
  }
  return records;
}

/**
 * Parses and validates the library file's text. Throws on anything malformed,
 * including an empty file: loading must never deactivate the whole library.
 *
 * @param {string} csv
 * @returns {{ id: string; category: string; depth: number; text: string }[]}
 */
export function parseLibrary(csv) {
  // A file cut off mid-row would otherwise parse and overwrite that question.
  if (!csv.endsWith("\n")) {
    throw new Error("Question library must end with a newline");
  }
  const [header, ...records] = parseCsv(csv);
  if (!header || header.join(",") !== HEADER.join(",")) {
    throw new Error("Question library has a missing or wrong header");
  }
  if (records.length === 0) throw new Error("Question library has no rows");

  const ids = new Set();
  return records.map((fields, index) => {
    const row = `Question library row ${index + 2}`;
    if (fields.length !== HEADER.length) {
      throw new Error(`${row} has ${fields.length} fields, expected 4`);
    }
    const [id, category, depth, text] = fields;
    if (!UUID.test(id)) throw new Error(`${row} has an invalid id`);
    if (ids.has(id)) throw new Error(`${row} repeats an id`);
    ids.add(id);
    if (!CATEGORIES.includes(category)) {
      throw new Error(`${row} has an unknown category`);
    }
    if (!/^[123]$/.test(depth)) throw new Error(`${row} has an invalid depth`);
    if (text !== text.trim()) {
      throw new Error(`${row} has leading or trailing whitespace in text`);
    }
    if (text.length < 10 || text.length > 200) {
      throw new Error(`${row} has text outside 10-200 characters`);
    }
    return { id, category, depth: Number(depth), text };
  });
}

/** @returns {{ id: string; category: string; depth: number; text: string }[]} */
export function readLibrary() {
  return parseLibrary(readFileSync(CSV, "utf8"));
}

/**
 * Upserts every library question by id; rows no longer in the file become
 * inactive, never deleted (user questions reference them). Runs in one
 * transaction so older code serving from the same database never sees a
 * half-loaded or empty library. `query` must use a single connection.
 *
 * @param {(sql: string, params?: unknown[]) => Promise<{ rows: any[] }>} query
 * @returns {Promise<number>} rows in the file
 */
export async function loadLibrary(query) {
  const rows = readLibrary();
  await query("begin", []);
  try {
    await query(
      `insert into question_library (id, category, depth, text)
       select * from unnest($1::uuid[], $2::text[], $3::smallint[], $4::text[])
       on conflict (id) do update
         set category = excluded.category, depth = excluded.depth,
             text = excluded.text, active = true`,
      [
        rows.map((r) => r.id),
        rows.map((r) => r.category),
        rows.map((r) => r.depth),
        rows.map((r) => r.text),
      ],
    );
    await query(
      "update question_library set active = false where active and id <> all($1::uuid[])",
      [rows.map((r) => r.id)],
    );
    await query("commit", []);
  } catch (error) {
    // If rollback fails too, the original error is the useful one.
    await query("rollback", []).catch(() => {});
    throw error;
  }
  return rows.length;
}

/**
 * Loads the library as part of a deploy. Previews share the live database
 * (D-34), so one built from an older branch must not undo newer edits: it only
 * fills a library that is still empty.
 *
 * @param {(sql: string, params?: unknown[]) => Promise<{ rows: any[] }>} query
 * @param {string | undefined} vercelEnv the deploy's VERCEL_ENV
 * @returns {Promise<number | null>} rows in the file, or null if left alone
 */
export async function loadLibraryForDeploy(query, vercelEnv) {
  if (vercelEnv === "preview") {
    const { rows } = await query("select 1 from question_library limit 1");
    if (rows.length > 0) return null;
  }
  return loadLibrary(query);
}
