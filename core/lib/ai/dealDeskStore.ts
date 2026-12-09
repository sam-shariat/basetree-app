import fs from "node:fs";
import path from "node:path";
import type { SanitizedDealBrief } from "./dealDesk.ts";

export interface PrivateDealDeskDestination {
  basename: string;
  webhookUrl: string;
  updatedAt: number;
  updatedBy: string;
}

export interface DealDeskStore {
  getDestination(basename: string): Promise<PrivateDealDeskDestination | null>;
  setDestination(dest: PrivateDealDeskDestination): Promise<void>;
  clearDestination(basename: string): Promise<void>;
  appendBrief(basename: string, brief: SanitizedDealBrief): Promise<void>;
  listBriefs(basename: string): Promise<SanitizedDealBrief[]>;
}

interface PersistedDealDeskFile {
  destinations: Record<string, PrivateDealDeskDestination>;
  inboxes: Record<string, SanitizedDealBrief[]>;
}

const MAX_INBOX_PER_BASENAME = 50;

export function createMemoryDealDeskStore(): DealDeskStore {
  const destinations = new Map<string, PrivateDealDeskDestination>();
  const inboxes = new Map<string, SanitizedDealBrief[]>();

  return {
    async getDestination(basename) {
      return destinations.get(basename.toLowerCase()) ?? null;
    },
    async setDestination(dest) {
      destinations.set(dest.basename.toLowerCase(), dest);
    },
    async clearDestination(basename) {
      destinations.delete(basename.toLowerCase());
    },
    async appendBrief(basename, brief) {
      const key = basename.toLowerCase();
      const prev = inboxes.get(key) || [];
      inboxes.set(key, [brief, ...prev].slice(0, MAX_INBOX_PER_BASENAME));
    },
    async listBriefs(basename) {
      return inboxes.get(basename.toLowerCase()) || [];
    },
  };
}

export function createFileDealDeskStore(filePath?: string): DealDeskStore {
  const resolvedPath =
    filePath || path.join(process.cwd(), ".basetree-data", "deal-desk.json");
  let fallback: PersistedDealDeskFile = { destinations: {}, inboxes: {} };

  const readState = (): PersistedDealDeskFile => {
    try {
      if (fs.existsSync(resolvedPath)) {
        const parsed = JSON.parse(fs.readFileSync(resolvedPath, "utf8"));
        if (parsed && typeof parsed === "object") {
          fallback = {
            destinations: parsed.destinations || {},
            inboxes: parsed.inboxes || {},
          };
        }
      }
    } catch {
      // Keep fallback
    }
    return fallback;
  };

  const writeState = (state: PersistedDealDeskFile) => {
    fallback = state;
    try {
      fs.mkdirSync(path.dirname(resolvedPath), { recursive: true });
      fs.writeFileSync(resolvedPath, JSON.stringify(state, null, 2), "utf8");
    } catch {
      // Read-only FS — keep in-memory fallback
    }
  };

  return {
    async getDestination(basename) {
      const state = readState();
      return state.destinations[basename.toLowerCase()] ?? null;
    },
    async setDestination(dest) {
      const state = readState();
      state.destinations[dest.basename.toLowerCase()] = dest;
      writeState(state);
    },
    async clearDestination(basename) {
      const state = readState();
      delete state.destinations[basename.toLowerCase()];
      writeState(state);
    },
    async appendBrief(basename, brief) {
      const state = readState();
      const key = basename.toLowerCase();
      const prev = state.inboxes[key] || [];
      state.inboxes[key] = [brief, ...prev].slice(0, MAX_INBOX_PER_BASENAME);
      writeState(state);
    },
    async listBriefs(basename) {
      const state = readState();
      return state.inboxes[basename.toLowerCase()] || [];
    },
  };
}

function createUpstashKvDealDeskStore(
  restUrl: string,
  restToken: string
): DealDeskStore {
  const baseUrl = restUrl.replace(/\/+$/, "");

  const cmd = async <T = any>(args: Array<string | number>): Promise<T> => {
    const res = await fetch(baseUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${restToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(args),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) throw new Error(`KV HTTP ${res.status}`);
    const data = await res.json();
    return data?.result as T;
  };

  return {
    async getDestination(basename) {
      const raw = await cmd<string | null>([
        "GET",
        `bt:dd:dest:${basename.toLowerCase()}`,
      ]);
      if (!raw) return null;
      try {
        return JSON.parse(raw) as PrivateDealDeskDestination;
      } catch {
        return null;
      }
    },
    async setDestination(dest) {
      await cmd([
        "SET",
        `bt:dd:dest:${dest.basename.toLowerCase()}`,
        JSON.stringify(dest),
      ]);
    },
    async clearDestination(basename) {
      await cmd(["DEL", `bt:dd:dest:${basename.toLowerCase()}`]);
    },
    async appendBrief(basename, brief) {
      const key = `bt:dd:inbox:${basename.toLowerCase()}`;
      const existing = await this.listBriefs(basename);
      const next = [brief, ...existing].slice(0, MAX_INBOX_PER_BASENAME);
      await cmd(["SET", key, JSON.stringify(next)]);
    },
    async listBriefs(basename) {
      const raw = await cmd<string | null>([
        "GET",
        `bt:dd:inbox:${basename.toLowerCase()}`,
      ]);
      if (!raw) return [];
      try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? (parsed as SanitizedDealBrief[]) : [];
      } catch {
        return [];
      }
    },
  };
}

let singletonStore: DealDeskStore | null = null;

export function getDefaultDealDeskStore(): DealDeskStore {
  if (singletonStore) return singletonStore;
  const kvUrl =
    process.env.KV_REST_API_URL?.trim() ||
    process.env.UPSTASH_REDIS_REST_URL?.trim();
  const kvToken =
    process.env.KV_REST_API_TOKEN?.trim() ||
    process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  singletonStore =
    kvUrl && kvToken
      ? createUpstashKvDealDeskStore(kvUrl, kvToken)
      : createFileDealDeskStore();
  return singletonStore;
}
