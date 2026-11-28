import fs from 'node:fs';
import path from 'node:path';
import { createSeedData, type DatabaseState } from './seed.ts';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DB_FILE = path.join(DATA_DIR, 'branchdesk-db.json');

let state: DatabaseState | null = null;

export function loadDatabase(): DatabaseState {
  if (state) return state;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(raw) as DatabaseState;
      if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.courses)) {
        state = parsed;
        return state;
      }
    } catch {
      // Fallback to fresh seed if corrupted
    }
  }
  state = createSeedData();
  saveDatabase(state);
  return state;
}

export function saveDatabase(nextState: DatabaseState): void {
  state = nextState;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(nextState, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
}

export function resetDatabase(): DatabaseState {
  const fresh = createSeedData();
  saveDatabase(fresh);
  return fresh;
}

export function getUserCreditBalance(db: DatabaseState, userId: string): number {
  return db.creditLedger
    .filter((entry) => entry.userId === userId)
    .reduce((sum, entry) => sum + entry.amount, 0);
}
