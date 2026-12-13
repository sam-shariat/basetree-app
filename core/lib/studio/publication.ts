export interface TextRecordChange { key: string; value: string }
/** Preflight is optimistic concurrency detection, not an atomic chain compare-and-swap. */
export async function assertPublishedTextBaseline(
  changes: readonly TextRecordChange[],
  baseline: ReadonlyMap<string, string>,
  read: (key: string) => Promise<string | null | undefined>,
): Promise<void> {
  const values = await Promise.all(changes.map(async record => ({ key: record.key, value: (await read(record.key)) || "" })));
  for (const record of values) {
    if (record.value !== (baseline.get(record.key) || "")) throw new Error("This page changed since you opened it. Reload and compare your draft before publishing.");
  }
}
