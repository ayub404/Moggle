/**
 * Local routine / habit / streak persistence (IndexedDB).
 * Stores only local check-ins; never uploaded.
 */
import { openDB, type IDBPDatabase } from 'idb';

export interface RoutineItem {
  id: string;
  label: string;
  group: 'Morning' | 'Evening' | 'Grooming & Hair Framing' | 'Weekly Check-In';
}

export interface RoutinePlan {
  items: RoutineItem[];
  createdAt: number;
  sourceScanId?: string;
}

export interface DayRecord {
  date: string; // YYYY-MM-DD
  done: Record<string, boolean>;
}

const DB_NAME = 'facemetric-routine';
const DB_VERSION = 1;
const DAYS = 'days';
const PLAN = 'plan';

const dbPromise: Promise<IDBPDatabase> = openDB(DB_NAME, DB_VERSION, {
  upgrade(db) {
    if (!db.objectStoreNames.contains(DAYS)) db.createObjectStore(DAYS);
    if (!db.objectStoreNames.contains(PLAN)) db.createObjectStore(PLAN);
  },
});

export function dateKey(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export async function getDayRecord(key: string): Promise<DayRecord> {
  const db = await dbPromise;
  const rec = (await db.get(DAYS, key)) as DayRecord | undefined;
  return rec ?? { date: key, done: {} };
}

export async function setHabitDone(key: string, habitId: string, done: boolean): Promise<DayRecord> {
  const db = await dbPromise;
  const rec = await getDayRecord(key);
  rec.done[habitId] = done;
  await db.put(DAYS, rec, key);
  return rec;
}

export async function savePlan(plan: RoutinePlan): Promise<void> {
  const db = await dbPromise;
  await db.put(PLAN, plan, 'current');
}

export async function getPlan(): Promise<RoutinePlan | null> {
  const db = await dbPromise;
  return ((await db.get(PLAN, 'current')) as RoutinePlan | undefined) ?? null;
}

export async function getLast7Days(): Promise<DayRecord[]> {
  const out: DayRecord[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    out.push(await getDayRecord(dateKey(d)));
  }
  return out;
}

export async function computeStreak(): Promise<number> {
  const db = await dbPromise;
  let streak = 0;
  for (let i = 0; i < 365; i++) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = dateKey(d);
    const rec = (await db.get(DAYS, key)) as DayRecord | undefined;
    const completed = rec && Object.values(rec.done).some(Boolean);
    if (completed) streak++;
    else if (i > 0) break; // allow today to be unchecked without breaking yesterday's streak
  }
  return streak;
}

export async function clearRoutineData(): Promise<void> {
  const db = await dbPromise;
  await Promise.all([db.clear(DAYS), db.clear(PLAN)]);
}
