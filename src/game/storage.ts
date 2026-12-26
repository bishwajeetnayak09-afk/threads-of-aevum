import type { GameState, PlayerState, RaceId, RegionId, SaveSlotMeta, Season } from '../types/game';
import { SAVE_VERSION } from './rules';

const PREFIX = 'threads_of_aevum_save_v1_slot_';
export const MAX_SAVE_BYTES = 2 * 1024 * 1024; // 2 MB cap against oversized/malicious save imports

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const VALID_SEASONS = new Set<Season>(['Spring', 'Summer', 'Autumn', 'Winter']);
const VALID_GENDERS = new Set<PlayerState['gender']>(['Female', 'Male', 'Nonbinary']);
const VALID_RACES = new Set<RaceId>(['human', 'elf', 'dwarf', 'beastfolk', 'tidefolk', 'emberborn', 'mixed']);
const VALID_REGIONS = new Set<RegionId>([
  'heartland',
  'varos',
  'sylwood',
  'karn_peaks',
  'ashen_wastes',
  'pearl_coast',
  'frostmarch',
  'hollow_deep',
]);

export interface SaveImportResult {
  ok: boolean;
  state?: GameState;
  error?: string;
}

export interface SaveWriteResult {
  ok: boolean;
  error?: string;
}

export function sanitizeUserText(value: unknown, maxLen: number, fallback = ''): string {
  if (typeof value !== 'string') return fallback;
  // Strip C0/C1 control chars (keep standard printable characters & spaces)
  const cleaned = value.replace(/[\u0000-\u001F\u007F-\u009F]/g, '').trim();
  if (!cleaned) return fallback;
  return cleaned.slice(0, maxLen);
}

/**
 * Strips __proto__, constructor, and prototype keys recursively to prevent prototype pollution.
 */
function stripUnsafeKeysDeep<T>(input: T, depth = 0): T {
  if (depth > 25 || input === null || typeof input !== 'object') return input;
  if (Array.isArray(input)) {
    return input.map((item) => stripUnsafeKeysDeep(item, depth + 1)) as unknown as T;
  }
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
    if (FORBIDDEN_KEYS.has(k)) continue;
    clean[k] = stripUnsafeKeysDeep(v, depth + 1);
  }
  return clean as T;
}

function safeParseJsonWithoutProto(raw: string): unknown {
  return JSON.parse(raw, (key, value) => {
    if (FORBIDDEN_KEYS.has(key)) return undefined;
    return value;
  });
}

function clampFinite(n: unknown, min: number, max: number, fallback: number): number {
  if (typeof n !== 'number' || !Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export function validateAndSanitizeGameState(candidate: unknown): SaveImportResult {
  if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
    return { ok: false, error: 'Save file does not contain a valid game object.' };
  }

  const root = stripUnsafeKeysDeep(candidate as Record<string, unknown>);
  // Support either bare GameState (localStorage legacy) or wrapped export envelope
  const maybeState =
    root.format === 'threads_of_aevum_save' && root.state && typeof root.state === 'object'
      ? (root.state as Record<string, unknown>)
      : root;

  const p = maybeState.player as Record<string, unknown> | undefined;
  const story = maybeState.story as Record<string, unknown> | undefined;
  if (!p || typeof p !== 'object' || Array.isArray(p)) {
    return { ok: false, error: 'Save file is missing player data.' };
  }
  if (!story || typeof story !== 'object' || Array.isArray(story)) {
    return { ok: false, error: 'Save file is missing story progression.' };
  }
  if (!Array.isArray(maybeState.npcs) || maybeState.npcs.length === 0 || maybeState.npcs.length > 2000) {
    return { ok: false, error: 'Save file has an invalid or missing resident directory.' };
  }

  const stats = (p.stats && typeof p.stats === 'object' ? p.stats : null) as Record<string, unknown> | null;
  if (!stats) {
    return { ok: false, error: 'Save file is missing character stats.' };
  }

  const version = clampFinite(maybeState.version, 1, SAVE_VERSION + 10, SAVE_VERSION);
  if (version > SAVE_VERSION + 5) {
    return { ok: false, error: `Save version (${version}) is newer than this game build.` };
  }

  // Validate inventory map safely
  const rawInv = (p.inventory && typeof p.inventory === 'object' && !Array.isArray(p.inventory) ? p.inventory : {}) as Record<string, unknown>;
  const safeInv: Record<string, number> = {};
  for (const [itemId, qty] of Object.entries(rawInv)) {
    if (FORBIDDEN_KEYS.has(itemId) || itemId.length > 64) continue;
    const count = Math.floor(clampFinite(qty, 0, 99999, 0));
    if (count > 0) safeInv[itemId] = count;
  }

  // Validate core NPC shapes
  const validNpcs = maybeState.npcs.filter((rawNpc) => {
    if (!rawNpc || typeof rawNpc !== 'object' || Array.isArray(rawNpc)) return false;
    const npc = rawNpc as Record<string, unknown>;
    return typeof npc.id === 'string' && typeof npc.name === 'string' && typeof npc.region === 'string';
  });
  if (validNpcs.length === 0) {
    return { ok: false, error: 'Save file contains no valid residents.' };
  }

  const gs = maybeState as unknown as GameState;
  gs.version = SAVE_VERSION;
  gs.seed = clampFinite(gs.seed, 1, 999_999_999, 123456);
  gs.day = Math.floor(clampFinite(gs.day, 1, 999_999, 1));
  gs.year = Math.floor(clampFinite(gs.year, 1, 99_999, 1));
  gs.hour = Math.floor(clampFinite(gs.hour, 0, 23, 9));
  gs.season = VALID_SEASONS.has(gs.season) ? gs.season : 'Spring';

  gs.player.name = sanitizeUserText(p.name, 24, 'Traveler');
  gs.player.gender = VALID_GENDERS.has(p.gender as PlayerState['gender']) ? (p.gender as PlayerState['gender']) : 'Female';
  gs.player.race = VALID_RACES.has(p.race as RaceId) ? (p.race as RaceId) : 'human';
  gs.player.region = VALID_REGIONS.has(p.region as RegionId) ? (p.region as RegionId) : 'heartland';
  gs.player.age = Math.floor(clampFinite(p.age, 0, 2000, 18));
  gs.player.maxAge = Math.floor(clampFinite(p.maxAge, 20, 2000, 80));
  gs.player.gold = clampFinite(p.gold, 0, 100_000_000, 0);
  gs.player.bankGold = clampFinite(p.bankGold, 0, 100_000_000, 0);
  gs.player.maxHealth = Math.floor(clampFinite(p.maxHealth, 20, 9999, 100));
  gs.player.health = clampFinite(p.health, 0, gs.player.maxHealth, gs.player.maxHealth);
  gs.player.hunger = clampFinite(p.hunger, 0, 100, 15);
  gs.player.fatigue = clampFinite(p.fatigue, 0, 100, 10);
  gs.player.stress = clampFinite(p.stress, 0, 100, 10);
  gs.player.happiness = clampFinite(p.happiness, 0, 100, 75);
  gs.player.inventory = safeInv;
  gs.player.stats = {
    str: Math.floor(clampFinite(stats.str, 1, 999, 6)),
    int: Math.floor(clampFinite(stats.int, 1, 999, 6)),
    cha: Math.floor(clampFinite(stats.cha, 1, 999, 6)),
    end: Math.floor(clampFinite(stats.end, 1, 999, 6)),
    agi: Math.floor(clampFinite(stats.agi, 1, 999, 6)),
  };
  if (gs.player.life?.will) {
    gs.player.life.will.message = sanitizeUserText(gs.player.life.will.message, 140, '');
  }

  if (!Array.isArray(gs.familyTree)) gs.familyTree = [];
  if (!Array.isArray(gs.clinicPatients)) gs.clinicPatients = [];
  if (!Array.isArray(gs.events)) gs.events = [];
  if (!Array.isArray(gs.quests)) gs.quests = [];
  if (!Array.isArray(gs.gossipFeed)) gs.gossipFeed = [];
  if (!Array.isArray(gs.log)) gs.log = [];
  if (gs.interior === undefined) gs.interior = null;

  return { ok: true, state: gs };
}

export function exportSaveToJson(state: GameState): string {
  const cleanState = stripUnsafeKeysDeep(structuredClone(state));
  return JSON.stringify(
    {
      format: 'threads_of_aevum_save',
      schemaVersion: SAVE_VERSION,
      exportedAt: new Date().toISOString(),
      state: cleanState,
    },
    null,
    2,
  );
}

export function importSaveFromJson(rawText: string): SaveImportResult {
  if (typeof rawText !== 'string' || rawText.length === 0) {
    return { ok: false, error: 'Selected file is empty.' };
  }
  const byteLength = new TextEncoder().encode(rawText).byteLength;
  if (byteLength > MAX_SAVE_BYTES) {
    return { ok: false, error: `Save file exceeds maximum safe size (${Math.round(MAX_SAVE_BYTES / 1024)} KB).` };
  }
  if (rawText.trim().length === 0) {
    return { ok: false, error: 'Selected file is empty.' };
  }
  try {
    const parsed = safeParseJsonWithoutProto(rawText);
    return validateAndSanitizeGameState(parsed);
  } catch {
    return { ok: false, error: 'Invalid JSON format — could not parse save file.' };
  }
}

function keyFor(slot: number): string {
  return `${PREFIX}${slot}`;
}

export function listSaveSlots(): SaveSlotMeta[] {
  const slots: SaveSlotMeta[] = [];
  for (let slot = 1; slot <= 3; slot++) {
    try {
      const raw = window.localStorage.getItem(keyFor(slot));
      if (!raw || raw.length > MAX_SAVE_BYTES) {
        slots.push({ slot, empty: true });
        continue;
      }
      const res = validateAndSanitizeGameState(safeParseJsonWithoutProto(raw));
      if (!res.ok || !res.state) {
        slots.push({ slot, empty: true });
        continue;
      }
      const parsed = res.state;
      slots.push({
        slot,
        empty: false,
        version: parsed.version ?? 1,
        savedAt: parsed.lastSavedAt ?? Date.now(),
        playerName: parsed.player.name,
        age: parsed.player.age,
        region: parsed.player.region,
        act: parsed.story.act ?? 1,
        year: parsed.year ?? 1,
        gold: parsed.player.gold ?? 0,
        generation: parsed.player.generation ?? 1,
      });
    } catch {
      slots.push({ slot, empty: true });
    }
  }
  return slots;
}

export function saveGameToSlot(state: GameState, slot: number): SaveWriteResult {
  if (slot < 1 || slot > 3) return { ok: false, error: 'Invalid save slot.' };
  try {
    const savedAt = Date.now();
    const clean = stripUnsafeKeysDeep(state);
    const payload: GameState = { ...clean, version: SAVE_VERSION, activeSlot: slot, lastSavedAt: savedAt };
    const serialized = JSON.stringify(payload);
    if (new TextEncoder().encode(serialized).byteLength > MAX_SAVE_BYTES) {
      return { ok: false, error: 'Save exceeds 2 MB storage safety cap.' };
    }
    window.localStorage.setItem(keyFor(slot), serialized);
    return { ok: true };
  } catch (err) {
    const reason = err instanceof Error && err.name === 'QuotaExceededError' ? 'Browser storage quota exceeded.' : 'Unable to write to browser storage.';
    return { ok: false, error: reason };
  }
}

export function loadGameFromSlot(slot: number): GameState | null {
  try {
    const raw = window.localStorage.getItem(keyFor(slot));
    if (!raw || raw.length > MAX_SAVE_BYTES) return null;
    const res = validateAndSanitizeGameState(safeParseJsonWithoutProto(raw));
    return res.ok && res.state ? res.state : null;
  } catch {
    return null;
  }
}

export function deleteSaveSlot(slot: number): void {
  try {
    window.localStorage.removeItem(keyFor(slot));
  } catch {
    // ignore storage failures
  }
}

export function hasAnySave(): boolean {
  return listSaveSlots().some((s) => !s.empty);
}
