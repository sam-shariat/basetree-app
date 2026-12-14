export interface TextRecordChange { key: string; value: string }
export const SOCIAL_INDEX_RECORD = "xyz.basetree.socials";

/** Display may inherit legacy values; concurrency always compares the raw write target. */
export async function loadPublishedTextSnapshot(
  knownKeys: readonly string[],
  readTarget: (key: string) => Promise<string | null | undefined>,
  readLegacy?: (key: string) => Promise<string | null | undefined>,
  options: { defaultSocialKeys?: readonly string[]; baselineKeys?: readonly string[] } = {},
) {
  const read = async (key: string) => {
    const raw = (await readTarget(key)) ?? "";
    const legacy = !raw && readLegacy ? (await readLegacy(key)) ?? "" : undefined;
    return { key, raw, value: raw || legacy || "", legacy };
  };
  const index = await read(SOCIAL_INDEX_RECORD);
  const socialKeys = index.value ? index.value.split(",").map(key => key.trim()).filter(Boolean) : options.defaultSocialKeys || [];
  const displayKeys = new Set([...knownKeys, SOCIAL_INDEX_RECORD, ...socialKeys]);
  const keys = [...new Set([...displayKeys, ...(options.baselineKeys || [])])];
  const records = await Promise.all(keys.map(key => key === SOCIAL_INDEX_RECORD ? index : read(key)));
  return {
    records: records.filter(record => displayKeys.has(record.key)).map(({ key, value }) => ({ key, value })),
    baseline: new Map(records.map(({ key, raw }) => [key, raw])),
    legacyBaseline: new Map(records.filter(record => record.legacy !== undefined).map(record => [record.key, record.legacy!])),
    socialIndex: index.value,
  };
}

export function assertPublicationResolver(expected: string | null, current: string) {
  if (!expected || expected.toLowerCase() !== current.toLowerCase()) {
    throw new Error("This page's resolver changed since you opened it. Reload and compare your draft before publishing.");
  }
}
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
