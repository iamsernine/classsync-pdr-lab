export type ClassSyncContext = {
  title: string;
  description: string;
  excerpts: {
    source_id: string;
    source_type: "transcript" | "resource";
    excerpt: string;
    page: number | null;
    start_ms: number | null;
  }[];
};

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function offset(value: unknown): number | null {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : null;
}

export function readClassSyncContext(value: unknown): ClassSyncContext | undefined {
  if (!isRecord(value) || typeof value.title !== "string" || !Array.isArray(value.excerpts)) return;
  const excerpts: ClassSyncContext["excerpts"] = [];
  for (const row of value.excerpts.slice(0, 20)) {
    if (!isRecord(row) || typeof row.source_id !== "string" || !uuid.test(row.source_id)
      || typeof row.excerpt !== "string" || (row.source_type !== "transcript" && row.source_type !== "resource")) continue;
    excerpts.push({
      source_id: row.source_id,
      source_type: row.source_type,
      excerpt: row.excerpt.slice(0, 600),
      page: offset(row.page),
      start_ms: offset(row.start_ms),
    });
  }
  return {
    title: value.title.slice(0, 160),
    description: typeof value.description === "string" ? value.description.slice(0, 1000) : "",
    excerpts,
  };
}
