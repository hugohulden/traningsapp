/** Familjedelens egen lagring, skild från träningsdatan. */
import Dexie, { type Table } from 'dexie';
import { useLiveQuery } from 'dexie-react-hooks';
import { APP, DEFAULT_COLOR, DEFAULT_NAME } from './app';

/** Siffrorna som följer med ett inlägg. Samma format i alla fyra apparna. */
export interface PostStats {
  /** Passets dag, ÅÅÅÅ-MM-DD. */
  date: string;
  minutes?: number;
  km?: number;
  meters?: number;
  exercises?: number;
  sets?: number;
  highlight?: string;
  /** false = rörlighet, räknas inte som pass. */
  counts?: boolean;
}

/** Ett gjort pass som går att dela. id är stabilt, så att samma pass inte delas två gånger. */
export interface ShareItem {
  id: string;
  kind: 'lop' | 'styrka' | 'sim' | 'annat';
  title: string;
  stats: PostStats;
}

/** Inlägg som väntar på nät. id = inläggets id i Supabase, så att inget dubbleras. */
interface OutboxRec {
  id: string;
  kind: string;
  title: string;
  stats: PostStats;
  text: string;
  photos: { path: string; data: ArrayBuffer }[];
  createdAt: number;
  error?: string;
}

export interface FamilySettings {
  name: string;
  color: string;
  member: { userId: string; familyId: string } | null;
  pushOn: boolean;
}

class FamilyDB extends Dexie {
  kv!: Table<{ key: string; value: unknown }, string>;
  outbox!: Table<OutboxRec, string>;
  /** Pass som delats (postId) eller valts bort med "Inte nu" (utan postId). */
  handled!: Table<{ id: string; postId?: string; at: number }, string>;
  constructor() {
    super(`familj-${APP}`);
    this.version(1).stores({ kv: 'key', outbox: 'id, createdAt', handled: 'id' });
  }
}
export const db = new FamilyDB();

const DEFAULTS: FamilySettings = { name: DEFAULT_NAME, color: DEFAULT_COLOR, member: null, pushOn: false };

export async function loadSettings(): Promise<FamilySettings> {
  return { ...DEFAULTS, ...((await db.kv.get('settings'))?.value as Partial<FamilySettings> | undefined) };
}
export async function saveSettings(patch: Partial<FamilySettings>): Promise<void> {
  await db.transaction('rw', db.kv, async () => {
    await db.kv.put({ key: 'settings', value: { ...(await loadSettings()), ...patch } });
  });
}
export const useFamilySettings = () => useLiveQuery(loadSettings, []);

export const uid = () => crypto.randomUUID();
