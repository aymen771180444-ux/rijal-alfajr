import Dexie, { type EntityTable } from 'dexie';
import type { Attendance, Child, FajrMode } from '@rijal/core';

export interface ChildRow extends Child {
  synced: boolean;
}

/**
 * Cached mosque: everything the window functions need offline (a full core `WindowConfig`).
 * The daily-Fajr fields (D35, C-08) are optional: rows cached before C-08 lack them and are 'fixed'.
 * Not indexed, so no Dexie schema change is needed.
 */
export interface MosqueRow {
  id: string;
  name: string;
  timeZone: string;
  fajrTime: string;
  lat?: number;
  lng?: number;
  fajrMode?: FajrMode;
  fajrMethod?: string;
  fajrOffsetMin?: number;
}

export interface MetaRow {
  key: string;
  value: unknown;
}

class FamilyDB extends Dexie {
  children!: EntityTable<ChildRow, 'id'>;
  attendance!: EntityTable<Attendance, 'id'>;
  mosques!: EntityTable<MosqueRow, 'id'>;
  meta!: EntityTable<MetaRow, 'key'>;

  constructor() {
    super('rijal-family');
    // `synced` is a boolean, which IndexedDB cannot index: filter it in JS.
    this.version(1).stores({
      children: 'id, guardianId',
      attendance: 'id, childId, [childId+date], mosqueId, date, status',
      mosques: 'id',
      meta: 'key',
    });
  }
}

export const db = new FamilyDB();

export async function getMeta<T>(key: string): Promise<T | undefined> {
  const row = await db.meta.get(key);
  return row?.value as T | undefined;
}

export async function setMeta(key: string, value: unknown): Promise<void> {
  await db.meta.put({ key, value });
}

export async function deleteAllLocalData(): Promise<void> {
  await Promise.all([
    db.children.clear(),
    db.attendance.clear(),
    db.mosques.clear(),
    db.meta.clear(),
  ]);
}
