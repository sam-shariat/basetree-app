/** Serialize wallet publication attempts, including while a signature prompt is open. */
export function createPublicationGate() {
  let busy = false;
  return {
    async run<T>(work: () => Promise<T>): Promise<T> {
      if (busy) throw new Error("A publication is already pending. Finish or reject that wallet request first.");
      busy = true;
      try { return await work(); } finally { busy = false; }
    },
  };
}
