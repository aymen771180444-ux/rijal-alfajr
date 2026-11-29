import Dexie, { type Table } from 'dexie';
import type { Mosque } from '@rijal/core';

export interface TodayRow {
  id: string;
  /** Missing in lists cached before C-09. */
  childId?: string;
  scannedAt: string;
  firstName: string;
  fatherName: string;
  age: number;
}

type MosqueRecord = Mosque & { key: 'mine' };
interface SecretRecord {
  mosqueId: string;
  bytes: Uint8Array;
}
interface MetaRecord {
  key: string;
  value: number;
}
interface TodayRecord {
  key: 'list';
  mosqueId: string;
  date: string;
  rows: TodayRow[];
}

class MosqueDb extends Dexie {
  mosque!: Table<MosqueRecord, string>;
  secret!: Table<SecretRecord, string>;
  meta!: Table<MetaRecord, string>;
  today!: Table<TodayRecord, string>;
  constructor() {
    super('rijal-mosque');
    this.version(1).stores({ mosque: 'key', secret: 'mosqueId', meta: 'key', today: 'key' });
  }
}

export const db = new MosqueDb();

export async function loadStoredMosque(): Promise<Mosque | null> {
  const rec = await db.mosque.get('mine');
  if (!rec) return null;
  const mosque: Mosque & { key?: string } = { ...rec };
  delete mosque.key;
  return mosque;
}
export async function storeMosque(m: Mosque): Promise<void> {
  await db.mosque.put({ ...m, key: 'mine' });
}
export async function loadSecret(mosqueId: string): Promise<Uint8Array | null> {
  const rec = await db.secret.get(mosqueId);
  return rec ? rec.bytes : null;
}
export async function storeSecret(mosqueId: string, bytes: Uint8Array): Promise<void> {
  await db.secret.put({ mosqueId, bytes });
}
export async function loadOffset(): Promise<number> {
  return (await db.meta.get('clockOffsetMs'))?.value ?? 0;
}
export async function storeOffset(value: number): Promise<void> {
  await db.meta.put({ key: 'clockOffsetMs', value });
}
export async function loadTodayCache(mosqueId: string, date: string): Promise<TodayRow[] | null> {
  const rec = await db.today.get('list');
  return rec && rec.mosqueId === mosqueId && rec.date === date ? rec.rows : null;
}
export async function storeTodayCache(
  mosqueId: string,
  date: string,
  rows: TodayRow[],
): Promise<void> {
  await db.today.put({ key: 'list', mosqueId, date, rows });
}
