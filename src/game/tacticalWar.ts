import type { GameState, TacticalBattleState, TacticalUnit } from '../types/game';
import { clamp, createRng, hashString } from './rng';
import { ensureHumanLifeState } from './humanLife';

const COLS = 6;
const ROWS = 4;

export function createTacticalBattle(state: GameState): TacticalBattleState {
  const rng = createRng(hashString(`tac_${state.seed}_${state.day}_${state.war?.daysActive ?? 0}`));
  const intensity = state.war?.intensity ?? 2;
  const enemyFaction = state.war?.opponent ?? 'Ironcrest Coalition';
  const heroMax = Math.max(85, 80 + state.player.stats.str * 3 + state.player.stats.end * 3);

  const terrain: TacticalBattleState['terrain'] = Array.from({ length: COLS * ROWS }, (_, idx) => {
    const x = idx % COLS;
    const y = Math.floor(idx / COLS);
    if ((x === 2 && y === 1) || (x === 3 && y === 2)) return 'hill';
    if ((x === 1 && y === 2) || (x === 4 && y === 1)) return 'forest';
    if (x === 2 && y === 3) return 'trench';
    if (x === 3 && y === 0) return 'trench';
    return rng() < 0.1 ? 'forest' : 'open';
  });

  const units: TacticalUnit[] = [
    {
      id: 'u_hero',
      name: state.player.name.split(' ')[0],
      side: 'player',
      role: 'hero',
      x: 1,
      y: 1,
      hp: heroMax,
      maxHp: heroMax,
      atk: 24 + state.player.stats.str * 2,
      range: 1,
      move: 2,
      acted: false,
      morale: 95,
    },
    {
      id: 'u_van',
      name: 'Shield Vanguard',
      side: 'player',
      role: 'vanguard',
      x: 1,
      y: 2,
      hp: 92,
      maxHp: 92,
      atk: 19,
      range: 1,
      move: 2,
      acted: false,
      morale: 88,
    },
    {
      id: 'u_arc',
      name: 'Longbow Squad',
      side: 'player',
      role: 'archer',
      x: 0,
      y: 0,
      hp: 58,
      maxHp: 58,
      atk: 22,
      range: 3,
      move: 2,
      acted: false,
      morale: 84,
    },
    {
      id: 'u_med',
      name: 'Field Medics',
      side: 'player',
      role: 'medic',
      x: 0,
      y: 3,
      hp: 56,
      maxHp: 56,
      atk: 14,
      range: 2,
      move: 2,
      acted: false,
      morale: 90,
    },
    {
      id: 'e_shd',
      name: 'Enemy Shieldwall',
      side: 'enemy',
      role: 'shield',
      x: 4,
      y: 1,
      hp: 75 + intensity * 12,
      maxHp: 75 + intensity * 12,
      atk: 15 + intensity * 2,
      range: 1,
      move: 2,
      acted: false,
      morale: 80,
    },
    {
      id: 'e_rai',
      name: 'Flank Raiders',
      side: 'enemy',
      role: 'raider',
      x: 4,
      y: 2,
      hp: 62 + intensity * 8,
      maxHp: 62 + intensity * 8,
      atk: 18 + intensity * 2,
      range: 1,
      move: 2,
      acted: false,
      morale: 78,
    },
    {
      id: 'e_mrk',
      name: 'Crossbow Line',
      side: 'enemy',
      role: 'marksman',
      x: 5,
      y: 0,
      hp: 50 + intensity * 6,
      maxHp: 50 + intensity * 6,
      atk: 16 + intensity * 2,
      range: 3,
      move: 1,
      acted: false,
      morale: 76,
    },
    {
      id: 'e_war',
      name: 'War Captain',
      side: 'enemy',
      role: 'warlord',
      x: 5,
      y: 3,
      hp: 88 + intensity * 14,
      maxHp: 88 + intensity * 14,
      atk: 21 + intensity * 3,
      range: 1,
      move: 2,
      acted: false,
      morale: 90,
    },
  ];

  return {
    cols: COLS,
    rows: ROWS,
    terrain,
    turn: 1,
    phase: 'player',
    units,
    selectedUnitId: 'u_hero',
    log: [`Battle joined against ${enemyFaction} (Intensity ${intensity}). Select a unit, then click a tile to move, strike, or heal.`],
    enemyFaction,
    intensity,
  };
}

export function manhattan(x1: number, y1: number, x2: number, y2: number): number {
  return Math.abs(x1 - x2) + Math.abs(y1 - y2);
}

export function getTerrainAt(battle: TacticalBattleState, x: number, y: number): 'open' | 'hill' | 'forest' | 'trench' {
  return battle.terrain[y * battle.cols + x] ?? 'open';
}

export function actTacticalTile(battle: TacticalBattleState, x: number, y: number): TacticalBattleState {
  if (battle.phase !== 'player') return battle;
  const next: TacticalBattleState = {
    ...battle,
    units: battle.units.map((u) => ({ ...u })),
    log: [...battle.log],
  };

  const occupant = next.units.find((u) => u.hp > 0 && u.x === x && u.y === y);
  const selected = next.units.find((u) => u.hp > 0 && u.id === next.selectedUnitId);

  // Switch selection to another friendly unit
  if (occupant && occupant.side === 'player') {
    // Medic can heal a friendly unit in range!
    if (selected && selected.role === 'medic' && !selected.acted && selected.id !== occupant.id && manhattan(selected.x, selected.y, occupant.x, occupant.y) <= selected.range) {
      const heal = 26;
      occupant.hp = Math.min(occupant.maxHp, occupant.hp + heal);
      occupant.morale = Math.min(100, occupant.morale + 10);
      selected.acted = true;
      next.log.unshift(`${selected.name} tended ${occupant.name} (+${heal} HP, +10 morale).`);
      return checkAndMaybeEndTurn(next);
    }
    next.selectedUnitId = occupant.id;
    return next;
  }

  if (!selected || selected.acted) return next;
  const dist = manhattan(selected.x, selected.y, x, y);

  // Attack enemy unit
  if (occupant && occupant.side === 'enemy' && dist <= selected.range) {
    const atkTerrain = getTerrainAt(next, selected.x, selected.y);
    const defTerrain = getTerrainAt(next, occupant.x, occupant.y);
    const terrainMod = (atkTerrain === 'hill' ? 1.2 : 1) * (defTerrain === 'forest' || defTerrain === 'trench' ? 0.8 : 1);
    // Flanking bonus if another player unit stands adjacent to target
    const alliesFlanking = next.units.some((u) => u.side === 'player' && u.hp > 0 && u.id !== selected.id && manhattan(u.x, u.y, occupant.x, occupant.y) === 1);
    const dmg = Math.max(6, Math.round(selected.atk * terrainMod * (alliesFlanking ? 1.25 : 1)));
    occupant.hp = Math.max(0, occupant.hp - dmg);
    occupant.morale = clamp(occupant.morale - 14, 0, 100);
    selected.acted = true;
    next.log.unshift(
      `${selected.name} struck ${occupant.name} for ${dmg} DMG${alliesFlanking ? ' (Flank!)' : ''}${occupant.hp === 0 ? ' — routed!' : ''}`,
    );
    return checkAndMaybeEndTurn(next);
  }

  // Move to empty tile
  if (!occupant && dist >= 1 && dist <= selected.move) {
    selected.x = x;
    selected.y = y;
    selected.acted = true;
    const tName = getTerrainAt(next, x, y);
    next.log.unshift(`${selected.name} moved to (${x + 1},${y + 1})${tName !== 'open' ? ` [${tName}]` : ''}.`);
    return checkAndMaybeEndTurn(next);
  }

  return next;
}

export function endPlayerTacticalTurn(battle: TacticalBattleState): TacticalBattleState {
  if (battle.phase !== 'player') return battle;
  return runEnemyTurn({
    ...battle,
    units: battle.units.map((u) => ({ ...u })),
    log: [...battle.log],
  });
}

function checkAndMaybeEndTurn(battle: TacticalBattleState): TacticalBattleState {
  const enemiesAlive = battle.units.filter((u) => u.side === 'enemy' && u.hp > 0);
  if (enemiesAlive.length === 0) {
    battle.phase = 'victory';
    battle.log.unshift('Victory! The enemy line broke and withdrew.');
    return battle;
  }
  const playersAlive = battle.units.filter((u) => u.side === 'player' && u.hp > 0);
  if (playersAlive.length === 0) {
    battle.phase = 'defeat';
    battle.log.unshift('Your detachment was forced into retreat.');
    return battle;
  }
  if (playersAlive.every((u) => u.acted)) {
    return runEnemyTurn(battle);
  }
  const nextReady = playersAlive.find((u) => !u.acted);
  if (nextReady) battle.selectedUnitId = nextReady.id;
  return battle;
}

function runEnemyTurn(battle: TacticalBattleState): TacticalBattleState {
  battle.phase = 'enemy';
  const enemies = battle.units.filter((u) => u.side === 'enemy' && u.hp > 0);
  const players = () => battle.units.filter((u) => u.side === 'player' && u.hp > 0);

  for (const e of enemies) {
    const targets = players();
    if (targets.length === 0) break;
    targets.sort((a, b) => manhattan(e.x, e.y, a.x, a.y) - manhattan(e.x, e.y, b.x, b.y));
    const target = targets[0];
    if (manhattan(e.x, e.y, target.x, target.y) <= e.range) {
      const defTerrain = getTerrainAt(battle, target.x, target.y);
      const dmg = Math.max(5, Math.round(e.atk * (defTerrain === 'forest' || defTerrain === 'trench' ? 0.78 : 1)));
      target.hp = Math.max(0, target.hp - dmg);
      battle.log.unshift(`${e.name} hit ${target.name} for ${dmg} DMG${target.hp === 0 ? ' — fallen!' : ''}`);
    } else {
      // Step closer
      const stepX = e.x + Math.sign(target.x - e.x);
      const stepY = e.y + Math.sign(target.y - e.y);
      const occupied = (nx: number, ny: number) => battle.units.some((u) => u.hp > 0 && u.x === nx && u.y === ny);
      if (!occupied(stepX, e.y)) e.x = clamp(stepX, 0, battle.cols - 1);
      else if (!occupied(e.x, stepY)) e.y = clamp(stepY, 0, battle.rows - 1);
      if (manhattan(e.x, e.y, target.x, target.y) <= e.range) {
        const dmg = Math.max(4, Math.round(e.atk * 0.85));
        target.hp = Math.max(0, target.hp - dmg);
        battle.log.unshift(`${e.name} advanced and hit ${target.name} for ${dmg} DMG.`);
      }
    }
  }

  const remainingPlayers = players();
  if (remainingPlayers.length === 0) {
    battle.phase = 'defeat';
    battle.log.unshift('Retreat sounded! Casualties were heavy.');
    return battle;
  }

  battle.turn += 1;
  battle.phase = 'player';
  for (const p of remainingPlayers) p.acted = false;
  battle.selectedUnitId = remainingPlayers[0].id;
  battle.log = battle.log.slice(0, 12);
  return battle;
}

export function applyTacticalBattleOutcome(state: GameState, battle: TacticalBattleState): string {
  const life = ensureHumanLifeState(state);
  const won = battle.phase === 'victory';
  const fallenAllies = battle.units.filter((u) => u.side === 'player' && u.hp <= 0).length;
  const hero = battle.units.find((u) => u.id === 'u_hero');

  life.warService.battlesFought += 1;
  if (won) {
    life.warService.rank = Math.min(4, life.warService.rank + 1);
  }
  if (state.war) {
    state.war.casualties += fallenAllies + (won ? 2 : 6);
    if (won) {
      state.war.intensity = Math.max(1, state.war.intensity - 1);
    }
  }

  const goldReward = won ? 65 + battle.intensity * 20 : 15;
  state.player.gold += goldReward;
  state.player.reputation = clamp(state.player.reputation + (won ? 10 : -4), -100, 100);
  state.player.stress = clamp(state.player.stress + (won ? 6 : 16), 0, 100);

  if (hero && hero.hp < hero.maxHp * 0.65) {
    state.player.injury = 'Battle Wound';
    life.warService.wounds += 1;
    state.player.health = clamp(Math.round((hero.hp / hero.maxHp) * 100), 18, 100);
  }
  if (fallenAllies > 0) {
    life.warService.trauma = clamp(life.warService.trauma + fallenAllies * 12, 0, 100);
    life.griefDays = Math.max(life.griefDays, fallenAllies * 5);
  }
  life.confidence = clamp(life.confidence + (won ? 8 : -4), 0, 100);
  if (state.realm) {
    state.realm.popularSupport = clamp(state.realm.popularSupport + (won ? 8 : -3), 0, 100);
    state.realm.thronePathLog.unshift(
      `Y${state.year} D${state.day}: Commanded tactical ${won ? 'victory' : 'retreat'} against ${battle.enemyFaction} (${fallenAllies} squads lost).`,
    );
  }

  const msg = won
    ? `Tactical Victory against ${battle.enemyFaction}! Earned ${goldReward}g, +10 rep, +8 support (${fallenAllies} squads lost).`
    : `Retreated from ${battle.enemyFaction}. Received ${goldReward}g salvage, +${fallenAllies * 12} trauma.`;
  state.log.unshift({ day: state.day, year: state.year, text: msg, kind: 'combat' });
  return msg;
}
