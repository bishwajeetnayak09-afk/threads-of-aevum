/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import careersJson from './data/careers.json';
import illnessesJson from './data/illnesses.json';
import itemsJson from './data/items.json';
import monstersJson from './data/monsters.json';
import threadsJson from './data/threads.json';
import { CareerModal } from './components/CareerModal';
import { CharacterCreator } from './components/CharacterCreator';
import { CombatScreen } from './components/CombatScreen';
import { DialogueModal } from './components/DialogueModal';
import { HudOverlay } from './components/HudOverlay';
import { InventoryModal } from './components/InventoryModal';
import { JournalModal } from './components/JournalModal';
import { LifeModal } from './components/LifeModal';
import { OutcomeModal } from './components/OutcomeModal';
import { PauseSaveModal } from './components/PauseSaveModal';
import { RealmModal } from './components/RealmModal';
import { SocialModal } from './components/SocialModal';
import { TacticalWarModal } from './components/TacticalWarModal';
import { ThreadModal } from './components/ThreadModal';
import { ThroneRoomModal } from './components/ThroneRoomModal';
import { TitleScreen } from './components/TitleScreen';
import { WorldMapModal } from './components/WorldMapModal';
import { ensureAllRegionSims, tickAllRegionSimsDay } from './game/regionalSim';
import {
  claimGratitudeFavor,
  ensureNpcBonding,
  evaluateGratitudeToLove,
  getRegionGratitudeDiscount,
  helpNpc,
  recordRelationshipEvent,
  respondToNpcRomance,
  tryGratitudeCombatRescue,
} from './game/gratitudeBonding';
import { applyTacticalBattleOutcome } from './game/tacticalWar';
import { resolveThronePetition } from './game/throneRoom';
import { soundEngine } from './game/audio';
import { PhaserWorldController } from './game/PhaserWorld';
import { clamp } from './game/rng';
import {
  advanceExpectingChild,
  applyDailyNeeds,
  canAffordRecipe,
  canMarryNpc,
  canRomanceNpc,
  canStartChild,
  checkStoryProgression,
  computePlayerAttack,
  computePlayerDefense,
  computeThreadDamage,
  computeThreadName,
  evaluateDiagnosis,
  GESTATION_DAYS,
  getDailyBondGain,
  getLifeStage,
  getRegionTaxDue,
  HOUSE_PRICE,
  getSeasonForDay,
  getThreadCostEffect,
} from './game/rules';
import {
  createInitialState,
  generateClinicPatients,
  getRegionData,
  pickRegionWeather,
  type CharacterCreationOptions,
} from './game/state';
import {
  buildDynamicNpcDialogue,
  buildVillageSummarySnapshot,
  ensureHeartlandSimulation,
  finalizeVillageSummary,
  getDynamicItemPrice,
  isMillerNpc,
  recalculateHeartlandPrices,
  recordPlayerActionWitnessed,
  tickHeartlandDay,
  triggerGriefAroundDeath,
  updateHeartlandShops,
} from './game/villageSim';
import {
  adoptChild,
  applyForJobWithChecks,
  careForChildOrParent,
  ensureHumanLifeState,
  fireBusinessStaff,
  handleCourtHearing,
  handleWarDecision,
  hireBusinessStaff,
  performBodyAction,
  performSocietyAction,
  performStageAction,
  resolvePartnerAction,
  retireFromJob,
  startPoliticalWar,
  tickHumanLifeDay,
} from './game/humanLife';
import {
  attemptRiseInRank,
  buyTradeGood,
  chooseOrPracticeFaith,
  dispatchCaravan,
  ensureRealmState,
  evaluateHeirThroneAcceptance,
  manageTradeFinance,
  performCharityOrShowOff,
  performRulerAction,
  respondToLoveLetter,
  sellTradeGood,
  tickRealmSystemsDay,
} from './game/realmSystems';
import { hasAnySave, loadGameFromSlot, saveGameToSlot } from './game/storage';
import { completeTutorialStep, dismissTutorial, ensureTutorialState } from './game/tutorial';
import type {
  ActiveModal,
  CareerData,
  CareerId,
  GameScreenState,
  GameState,
  ItemData,
  MonsterData,
  NPCData,
  RegionId,
  ThreadCostType,
  ThreadElement,
  ThreadStyle,
  TransportMode,
} from './types/game';

const DevDebugModal = import.meta.env.DEV
  ? lazy(() => import('./components/DebugModal').then((m) => ({ default: m.DebugModal })))
  : null;

export default function App() {
  const [screen, setScreen] = useState<GameScreenState>(() => {
    if (import.meta.env.DEV && typeof window !== 'undefined' && window.location.search.includes('autostart=1')) {
      return 'playing';
    }
    return 'title';
  });
  const [gameState, setGameState] = useState<GameState | null>(() => {
    if (import.meta.env.DEV && typeof window !== 'undefined' && window.location.search.includes('autostart=1')) {
      return createInitialState({
        name: 'Aevan',
        gender: 'Female',
        race: 'human',
        background: 'Apothecary',
        startingElement: 'Null',
        startingAge: 18,
      });
    }
    return null;
  });
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [initialBagTab, setInitialBagTab] = useState<'bag' | 'craft' | 'market' | 'bank'>('bag');
  const [activeNpcId, setActiveNpcId] = useState<string | null>(null);
  const [titleLoadOpen, setTitleLoadOpen] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const phaserMountRef = useRef<HTMLDivElement | null>(null);
  const phaserRef = useRef<PhaserWorldController | null>(null);
  const stateRef = useRef<GameState | null>(gameState);
  stateRef.current = gameState;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((t) => (t === msg ? null : t)), 2600);
  }, []);

  // Mirror screen state to body[data-state] for testing/accessibility
  useEffect(() => {
    const mapped =
      screen === 'playing' || screen === 'combat'
        ? 'playing'
        : screen === 'paused'
          ? 'paused'
          : screen === 'gameover'
            ? 'gameover'
            : 'title';
    document.body.dataset.state = mapped;
  }, [screen]);

  const cloneState = (s: GameState): GameState => structuredClone(s);

  const mutateState = useCallback((fn: (draft: GameState) => void) => {
    setGameState((prev) => {
      if (!prev) return prev;
      const next = cloneState(prev);
      fn(next);
      checkStoryProgression(next);
      if (next.deathCause && !next.story.ending) {
        setScreen('gameover');
      }
      return next;
    });
  }, []);

  const runLifeAction = useCallback(
    (fn: (draft: GameState) => { ok: boolean; message: string }) => {
      if (!gameState) return { ok: false, message: 'No active game.' };
      const next = cloneState(gameState);
      const res = fn(next);
      checkStoryProgression(next);
      if (next.deathCause && !next.story.ending) {
        setScreen('gameover');
      }
      setGameState(next);
      return res;
    },
    [gameState],
  );

  // Advance days (summary simulation for distant NPCs + aging + seasons + taxes + daily needs)
  const advanceDays = useCallback(
    (days: number) => {
      mutateState((draft) => {
        ensureHeartlandSimulation(draft);
        const summaryBefore = days >= 2 ? buildVillageSummarySnapshot(draft) : null;
        for (let d = 0; d < days; d++) {
          draft.day += 1;
          if (draft.day % 112 === 1) {
            draft.year += 1;
            draft.player.age += 1;
            draft.player.lifeStage = getLifeStage(draft.player.age, draft.player.race);
            // Age family members
            for (const f of draft.familyTree) {
              if (f.relation === 'Player') {
                f.age = draft.player.age;
                f.thread = draft.player.thread.name;
              } else if (f.alive) {
                f.age += 1;
                if (f.age > 95) f.alive = false;
              }
            }
            // Summary simulation for all 340+ NPCs (aging, Thread-snap risk + grief in Heartland)
            for (const npc of draft.npcs) {
              if (!npc.alive) continue;
              npc.age += 1;
              if (npc.age >= npc.maxAge) {
                npc.alive = false;
                draft.story.threadsSnappedTotal += 1;
                if (npc.region === 'heartland') {
                  triggerGriefAroundDeath(draft, npc, 'old age');
                }
              }
            }
            draft.log.unshift({
              day: draft.day,
              year: draft.year,
              text: `You turned ${draft.player.age} years old (${draft.player.lifeStage}).`,
              kind: 'story',
            });
          }
          draft.season = getSeasonForDay(draft.day);
          draft.weather = pickRegionWeather(draft.player.region, draft.seed, draft.day);
          draft.hour = 9;

          // Seasonal interest & business/property income
          if (draft.day % 28 === 1) {
            const interest = Math.round(draft.player.bankGold * 0.04);
            const propInc = draft.player.properties.reduce((s, p) => s + p.income, 0);
            const bizInc = draft.player.career.ownsBusiness ? draft.player.career.businessIncome : 0;
            draft.player.bankGold += interest;
            draft.player.gold += propInc + bizInc;
            const region = getRegionData(draft.player.region);
            draft.player.taxOwed += getRegionTaxDue(propInc + bizInc + 40, region.economy.baseTaxRate);
          }

          // World events countdown
          for (const ev of draft.events) {
            if (!ev.resolved && ev.daysLeft > 0) ev.daysLeft -= 1;
          }

          // Realistic childbirth countdown — child arrives ONLY after full gestation period!
          if (draft.player.expectingChild) {
            const exp = draft.player.expectingChild;
            const resChild = advanceExpectingChild(exp, 1);
            draft.player.expectingChild = resChild.next;
            if (resChild.born) {
              const spouse = draft.npcs.find((n) => n.id === exp.spouseId);
              const childNum = draft.familyTree.filter((f) => f.relation === 'Child').length + 1;
              const childName = ['Luma', 'Rowan', 'Bram', 'Eira', 'Soren', 'Tali'][childNum % 6];
              draft.familyTree.push({
                id: `fam_child_${draft.day}_${childNum}`,
                name: `${childName} ${draft.player.name.split(' ')[0]}`,
                race: spouse && spouse.race !== draft.player.race ? 'mixed' : draft.player.race,
                relation: 'Child',
                birthYear: draft.year,
                age: 0,
                alive: true,
                career: 'student',
                traits: [draft.player.inheritedTraits[0] ?? 'Resilient', spouse?.personality[0] ?? 'Bright'],
                thread: `${draft.player.thread.element} ${spouse?.threadStyle ?? draft.player.thread.style}`,
                parentIds: ['fam_self', `fam_spouse_${exp.spouseId}`],
              });
              draft.player.happiness = clamp(draft.player.happiness + 20, 0, 100);
              draft.log.unshift({
                day: draft.day,
                year: draft.year,
                text: `Welcome! After ${exp.daysTotal} days of waiting, your child ${childName} was born with ${exp.spouseName}!`,
                kind: 'story',
              });
              soundEngine.playSfx('fanfare');
            }
          }

          tickHeartlandDay(draft);
          tickAllRegionSimsDay(draft);
          const lifeNotes = tickHumanLifeDay(draft);
          const realmNotes = tickRealmSystemsDay(draft);
          for (const note of [...lifeNotes.slice(0, 2), ...realmNotes.slice(0, 2)]) {
            draft.log.unshift({ day: draft.day, year: draft.year, text: note, kind: 'warn' });
          }

          const res = applyDailyNeeds(draft.player, draft.weather);
          if (res.diedOf) {
            draft.deathCause = res.diedOf;
            break;
          }
        }
        if (summaryBefore) {
          finalizeVillageSummary(draft, summaryBefore);
        }
        draft.clinicPatients = generateClinicPatients(draft, 4);
      });
    },
    [mutateState],
  );

  // Start combat helper
  const startCombat = useCallback(
    (enemy: MonsterData, source: 'wild' | 'quest' | 'boss' | 'guard' | 'debug') => {
      mutateState((draft) => {
        const companion = draft.player.companionId
          ? draft.npcs.find((n) => n.id === draft.player.companionId && n.alive)
          : undefined;
        draft.combat = {
          enemy,
          enemyHp: enemy.hp,
          enemyMaxHp: enemy.hp,
          enemyStatuses: [],
          playerStatuses: [],
          companionId: companion?.id,
          companionName: companion?.name.split(' ')[0],
          companionHp: companion ? 55 : 0,
          turn: 1,
          log: [`Encountered ${enemy.name} (${enemy.behavior}) in ${getRegionData(draft.player.region).name}!`],
          isPlayerTurn: true,
          source,
        };
      });
      setActiveModal(null);
      setScreen('combat');
      soundEngine.playSfx('danger');
    },
    [mutateState],
  );

  // Mount Phaser 3 world once when entering playing/paused/combat with a valid state
  useEffect(() => {
    const hasWorld = gameState !== null && (screen === 'playing' || screen === 'paused' || screen === 'combat');
    if (!hasWorld) {
      if (phaserRef.current) {
        phaserRef.current.destroy();
        phaserRef.current = null;
      }
      return;
    }
    if (!phaserMountRef.current || phaserRef.current) return;

    phaserRef.current = new PhaserWorldController(
      phaserMountRef.current,
      () => stateRef.current,
      {
        onInteractNpc: (npc) => {
          setActiveNpcId(npc.id);
          setActiveModal('dialogue');
        },
        onInteractBuilding: (building) => {
          if (building.kind === 'home_sale') {
            const cur = stateRef.current;
            if (!cur) return;
            const regName = getRegionData(cur.player.region).name;
            const ownsHere = cur.player.properties.some((p) => p.region === cur.player.region);
            if (!ownsHere) {
              if (cur.player.gold < HOUSE_PRICE) {
                soundEngine.playSfx('danger');
                showToast(`Need ${HOUSE_PRICE}g to buy this cottage (you have ${Math.round(cur.player.gold)}g).`);
                return;
              }
              mutateState((draft) => {
                draft.player.gold -= HOUSE_PRICE;
                draft.player.properties.push({
                  region: draft.player.region,
                  name: `${regName} Cottage`,
                  value: HOUSE_PRICE,
                  income: 32,
                });
                draft.player.happiness = clamp(draft.player.happiness + 18, 0, 100);
                draft.log.unshift({
                  day: draft.day,
                  year: draft.year,
                  text: `Purchased a cozy cottage in ${regName} for ${HOUSE_PRICE}g!`,
                  kind: 'good',
                });
              });
              soundEngine.playSfx('fanfare');
              showToast(`Bought ${regName} Cottage! Press E again to step inside.`);
              return;
            }
            mutateState((draft) => {
              draft.interior = {
                buildingId: building.id,
                buildingName: `${regName} Cottage`,
                kind: 'home',
                regionId: draft.player.region,
                exteriorTx: building.tx,
                exteriorTy: building.ty + 1,
                floor: 1,
              };
            });
            soundEngine.playSfx('click');
            showToast(`Entered your ${regName} Cottage`);
            return;
          }
          const validKinds = ['clinic', 'market', 'forge', 'shrine', 'inn', 'guild', 'dock', 'court', 'ruin', 'farm', 'home'] as const;
          const kind = (validKinds.includes(building.kind as (typeof validKinds)[number]) ? building.kind : 'market') as (typeof validKinds)[number];
          mutateState((draft) => {
            const residents =
              kind === 'home'
                ? draft.npcs.filter((n) => n.alive && n.region === draft.player.region && n.sim?.homeId === building.id)
                : [];
            const fallbackResidents =
              kind === 'home' && residents.length === 0
                ? draft.npcs.filter((n) => n.alive && n.region === draft.player.region).slice(0, 2)
                : residents;
            draft.interior = {
              buildingId: building.id,
              buildingName: fallbackResidents[0] && kind === 'home' ? `${fallbackResidents[0].name.split(' ')[0]}'s Home` : building.name,
              kind,
              regionId: draft.player.region,
              exteriorTx: building.tx,
              exteriorTy: building.ty + 1,
              floor: 1,
              residentIds: kind === 'home' ? fallbackResidents.map((r) => r.id) : undefined,
              ownerName: kind === 'home' ? fallbackResidents[0]?.name : undefined,
            };
          });
          soundEngine.playSfx('click');
          showToast(`Entered ${building.name}`);
        },
        onInteractStation: (station) => {
          const cur = stateRef.current;
          if (!cur?.interior) return;
          switch (station.action) {
            case 'exit':
              mutateState((draft) => {
                if (!draft.interior) return;
                draft.player.tx = draft.interior.exteriorTx;
                draft.player.ty = draft.interior.exteriorTy;
                draft.interior = null;
              });
              soundEngine.playSfx('click');
              showToast(`Returned to ${getRegionData(cur.player.region).name}`);
              break;
            case 'clinic':
              setActiveModal('career');
              break;
            case 'work':
              setActiveModal('career');
              break;
            case 'market':
            case 'craft':
              setActiveModal('inventory');
              break;
            case 'thread':
              setActiveModal('thread');
              break;
            case 'journal':
              setActiveModal('journal');
              break;
            case 'social':
              setActiveModal('social');
              break;
            case 'throne_room':
              setActiveModal('throne_room');
              break;
            case 'eat':
              mutateState((draft) => {
                if (draft.player.gold < 8) {
                  draft.log.unshift({ day: draft.day, year: draft.year, text: 'Not enough gold for a hot meal (8g).', kind: 'warn' });
                  return;
                }
                draft.player.gold -= 8;
                draft.player.hunger = Math.max(0, draft.player.hunger - 45);
                draft.player.happiness = Math.min(100, draft.player.happiness + 10);
                draft.player.health = Math.min(draft.player.maxHealth, draft.player.health + 12);
                draft.log.unshift({ day: draft.day, year: draft.year, text: `Shared a warm meal at ${draft.interior?.buildingName}.`, kind: 'good' });
              });
              soundEngine.playSfx('heal');
              showToast('Enjoyed a hot meal (+Full, +Mood)');
              break;
            case 'rest':
              advanceDays(1);
              mutateState((draft) => {
                draft.player.fatigue = 0;
                draft.player.health = Math.min(draft.player.maxHealth, draft.player.health + 32);
                draft.player.stress = Math.max(0, draft.player.stress - 24);
                draft.player.happiness = Math.min(100, draft.player.happiness + 8);
              });
              soundEngine.playSfx('heal');
              showToast(`Rested inside ${cur.interior.buildingName} (+1 day)`);
              break;
            case 'pay_fine':
              mutateState((draft) => {
                if (draft.player.wantedLevel > 0) {
                  const fine = draft.player.wantedLevel * 25;
                  if (draft.player.gold >= fine) {
                    draft.player.gold -= fine;
                    draft.player.wantedLevel = 0;
                    draft.log.unshift({ day: draft.day, year: draft.year, text: `Paid ${fine}g court fine. Standing cleared.`, kind: 'good' });
                  }
                } else {
                  draft.log.unshift({ day: draft.day, year: draft.year, text: 'Your record stands clear before the magistrate.', kind: 'info' });
                }
              });
              showToast(cur.player.wantedLevel > 0 ? 'Resolved court fine' : 'Your record is clean');
              break;
            case 'gather_relic':
              mutateState((draft) => {
                const drop = Math.random() < 0.35 ? 'void_thread' : 'echo_shard';
                draft.player.inventory[drop] = (draft.player.inventory[drop] ?? 0) + 1;
                draft.player.gold += 20 + (draft.interior?.floor ?? 1) * 10;
                draft.log.unshift({
                  day: draft.day,
                  year: draft.year,
                  text: `Recovered ${drop.replace('_', ' ')} inside Floor ${draft.interior?.floor}.`,
                  kind: 'good',
                });
              });
              soundEngine.playSfx('coin');
              showToast('Found ancient relic & gold!');
              break;
            case 'next_floor':
              mutateState((draft) => {
                if (!draft.interior || draft.interior.floor >= 5) return;
                draft.interior.floor += 1;
                draft.story.actProgress = Math.min(100, draft.story.actProgress + 12);
              });
              soundEngine.playSfx('thread');
              showToast(`Descended to Floor ${cur.interior.floor + 1}`);
              break;
            case 'delve_combat': {
              const floor = cur.interior.floor;
              if (floor >= 5) {
                const boss = (monstersJson as MonsterData[]).find((m) => m.id === 'severed_loom')
                  ?? (monstersJson as MonsterData[]).find((m) => m.isBoss && m.habitat === cur.player.region);
                if (boss) startCombat(boss, 'boss');
              } else {
                const pool = (monstersJson as MonsterData[]).filter((m) => !m.isBoss && m.habitat === cur.player.region);
                const foe = pool[floor % Math.max(1, pool.length)] ?? (monstersJson as MonsterData[])[0];
                startCombat(foe, 'wild');
              }
              break;
            }
          }
        },
        onMovePlayerTile: (tx, ty) => {
          const cur = stateRef.current;
          if (cur && !cur.interior) {
            cur.player.tx = tx;
            cur.player.ty = ty;
            if (
              cur.tutorial?.active &&
              !cur.tutorial.completedSteps.includes('move') &&
              (tx !== cur.tutorial.startTx || ty !== cur.tutorial.startTy)
            ) {
              mutateState((d) => {
                completeTutorialStep(d, 'move');
              });
            }
          }
        },
        onHintChange: (h) => setHint(h),
      },
    );

    return () => {
      phaserRef.current?.destroy();
      phaserRef.current = null;
    };
    // Intentionally tied only to world lifecycle mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameState !== null, screen === 'title' || screen === 'creator']);

  // Track play-driven tutorial steps when modals/interiors open
  useEffect(() => {
    if (!gameState?.tutorial?.active || gameState.tutorial.dismissed) return;
    if (activeModal === 'dialogue' && !gameState.tutorial.completedSteps.includes('talk')) {
      mutateState((d) => {
        completeTutorialStep(d, 'talk');
      });
    } else if (activeModal === 'inventory' && !gameState.tutorial.completedSteps.includes('bag')) {
      mutateState((d) => {
        completeTutorialStep(d, 'bag');
      });
    } else if ((activeModal === 'map' || gameState.interior !== null) && !gameState.tutorial.completedSteps.includes('explore')) {
      mutateState((d) => {
        completeTutorialStep(d, 'explore');
      });
    }
  }, [activeModal, gameState?.interior, gameState?.tutorial?.active, gameState?.tutorial?.dismissed, gameState?.tutorial?.completedSteps, mutateState]);

  // Block Phaser keyboard movement whenever a modal, pause, or combat is active
  useEffect(() => {
    phaserRef.current?.setBlocked(screen !== 'playing' || activeModal !== null);
    if (screen === 'playing' && activeModal === null) {
      phaserRef.current?.syncScene();
    }
  }, [screen, activeModal, gameState?.player.region, gameState?.interior?.buildingId, gameState?.interior?.floor]);

  // Global keyboard shortcuts while playing
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA')) return;

      if (e.key === 'Escape') {
        if (activeModal) {
          setActiveModal(null);
        } else if (screen === 'playing') {
          setScreen('paused');
        } else if (screen === 'paused') {
          setScreen('playing');
        }
        return;
      }

      if (screen !== 'playing') return;
      const k = e.key.toLowerCase();
      if (k === 'm') setActiveModal((m) => (m === 'map' ? null : 'map'));
      else if (k === 'i') setActiveModal((m) => (m === 'inventory' ? null : 'inventory'));
      else if (k === 'c') setActiveModal((m) => (m === 'career' ? null : 'career'));
      else if (k === 'r') setActiveModal((m) => (m === 'social' ? null : 'social'));
      else if (k === 'l') setActiveModal((m) => (m === 'life' ? null : 'life'));
      else if (k === 'k') setActiveModal((m) => (m === 'realm' ? null : 'realm'));
      else if (k === 't') setActiveModal((m) => (m === 'thread' ? null : 'thread'));
      else if (k === 'j') setActiveModal((m) => (m === 'journal' ? null : 'journal'));
      else if (import.meta.env.DEV && (k === '`' || k === '~')) setActiveModal((m) => (m === 'debug' ? null : 'debug'));
      else if (k === 'e' && !activeModal) phaserRef.current?.triggerInteract();
      else if (k === 'p') setScreen('paused');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen, activeModal]);

  const handleCreateCharacter = (opts: CharacterCreationOptions) => {
    const fresh = createInitialState(opts);
    setGameState(fresh);
    setActiveModal(null);
    setScreen('playing');
    const saveRes = saveGameToSlot(fresh, 1);
    soundEngine.playSfx('fanfare');
    showToast(saveRes.ok ? `Welcome to Heartland, ${fresh.player.name}.` : `Welcome, ${fresh.player.name} (${saveRes.error ?? 'autosave skipped'}).`);
  };

  const handleNpcInteract = (
    npcId: string,
    kind:
      | 'chat'
      | 'gossip'
      | 'gift'
      | 'befriend'
      | 'mentor'
      | 'rival'
      | 'flirt'
      | 'buy_house'
      | 'marry'
      | 'separate'
      | 'child'
      | 'recruit'
      | 'accept_quest'
      | 'probe_secret'
      | 'steal',
  ): string => {
    let reply = 'Safe travels beneath the cracked sky.';
    const prev = stateRef.current;
    if (!prev) return reply;
    const draft = cloneState(prev);
    const apply = () => {
      const npc = draft.npcs.find((n) => n.id === npcId);
      if (!npc) return;

      const sameDayPositive = npc.memories.filter((m) => m.day === draft.day && m.delta > 0).length;
      let bondCappedNote = '';
      const addMem = (text: string, delta: number) => {
        const paced = getDailyBondGain(delta, sameDayPositive);
        if (paced.capped) {
          bondCappedNote = ' (Already spent lots of time together today — visit again tomorrow for deeper trust!)';
        }
        npc.memories.unshift({ day: draft.day, text, delta: paced.gain });
        npc.memories = npc.memories.slice(0, 8);
        npc.relationship = clamp(npc.relationship + paced.gain, -100, 100);
        npc.mood = clamp(npc.mood + Math.round(paced.gain / 2), 0, 100);
      };

      switch (kind) {
        case 'chat': {
          addMem('Shared a friendly conversation', 6);
          const b = ensureNpcBonding(npc, draft.seed, draft.day, draft.year);
          b.sharedTimeCount += 1;
          draft.player.happiness = clamp(draft.player.happiness + 4, 0, 100);
          if (npc.id === 'npc_maren') {
            draft.story.flags.metMaren = true;
            const q = draft.quests.find((qu) => qu.id === 'story_act1_reeve');
            if (q && q.status === 'active') {
              q.progress = 1;
              q.status = 'completed';
              draft.player.gold += q.rewardGold;
              draft.player.xp += q.rewardXp;
            }
          }
          const dynamicLine = buildDynamicNpcDialogue(npc, draft, sameDayPositive + npc.memories.length);
          recordRelationshipEvent(draft, npc, 'Conversation', dynamicLine, { bond: 6 });
          evaluateGratitudeToLove(draft, npc);
          reply = `${dynamicLine}${bondCappedNote}`;
          soundEngine.playSfx('click');
          break;
        }
        case 'gossip': {
          const rumor = `${npc.name} whispered: "${npc.secret.toLowerCase()}"`;
          draft.gossipFeed.unshift(rumor);
          draft.gossipFeed = draft.gossipFeed.slice(0, 12);
          reply = `Keep your voice low—around town they say ${draft.gossipFeed[1] ?? 'something stirs beneath Hollow Deep.'}`;
          soundEngine.playSfx('click');
          break;
        }
        case 'gift':
          if (draft.player.gold < 15) {
            reply = "Oh, you shouldn't spend coin you don't have—keep your silver for bread.";
          } else {
            draft.player.gold -= 15;
            addMem('Received a thoughtful gift', 16);
            const trustAdd = sameDayPositive >= 2 ? 2 : 10;
            npc.trust = clamp(npc.trust + trustAdd, 0, 100);
            if (npc.sim) npc.sim.gold += 15;
            recordPlayerActionWitnessed(draft, npc, 'gift');
            recordRelationshipEvent(draft, npc, 'Thoughtful Gift', `Accepted your gift warmly.${bondCappedNote}`, {
              bond: 16,
              trust: trustAdd,
              gratitude: 6,
            });
            evaluateGratitudeToLove(draft, npc);
            completeTutorialStep(draft, 'kindness');
            reply = `Truly, for me? Thank you, ${draft.player.name}. I will remember your kindness.${bondCappedNote}`;
            soundEngine.playSfx('coin');
          }
          break;
        case 'befriend':
          addMem('Pledged friendship', 12);
          if (npc.relationship >= 30 && npc.relationTag !== 'Spouse') npc.relationTag = 'Friend';
          recordRelationshipEvent(draft, npc, 'Pledged Friendship', 'Agreed to watch out for one another as friends.', { bond: 12, trust: 4 });
          evaluateGratitudeToLove(draft, npc);
          completeTutorialStep(draft, 'kindness');
          reply = `Always glad to share a hearth with a friend. Let's watch out for one another.`;
          soundEngine.playSfx('heal');
          break;
        case 'mentor':
          if (draft.player.gold < 20) {
            reply = 'I can show you the finer points of my craft once you bring 20 gold for supplies.';
          } else {
            draft.player.gold -= 20;
            draft.player.career.xp += 25;
            draft.player.stats.int += 1;
            npc.relationTag = npc.relationTag === 'Spouse' ? 'Spouse' : 'Mentor';
            addMem('Mentored in craft', 8);
            reply = `Good stance! Practice that each morning and your hands will steady quickly. (+Int, +Career XP)`;
            soundEngine.playSfx('quest');
          }
          break;
        case 'rival':
          addMem('Declared a spirited rivalry', -12);
          npc.grudge += 10;
          npc.relationTag = 'Rival';
          draft.player.reputation += 2;
          recordPlayerActionWitnessed(draft, npc, 'rival');
          recordRelationshipEvent(draft, npc, 'Declared Rivalry', 'Vowed to outlast one another this season.', { bond: -12, trust: -8 });
          reply = `Fine then! Let's see whose work outlasts the season.`;
          soundEngine.playSfx('danger');
          break;
        case 'probe_secret':
          if (npc.trust >= 25 || draft.player.thread.unlockedNodes.includes('knot_6')) {
            draft.player.discoveredSecrets.push(`${npc.name}: ${npc.secret}`);
            reply = `I shouldn't tell anyone... ${npc.secret}`;
            soundEngine.playSfx('thread');
          } else {
            reply = `I don't know you well enough to open that ledger yet. (Raise bond/trust first.)`;
          }
          break;
        case 'recruit':
          if (draft.player.companionId === npc.id) {
            draft.player.companionId = null;
            reply = "I'll return to my hearth. Call whenever you need a steady hand on the road.";
          } else {
            draft.player.companionId = npc.id;
            addMem('Joined as traveling companion', 10);
            reply = `I'll pack my satchel and watch your back in battle!`;
            soundEngine.playSfx('quest');
          }
          break;
        case 'accept_quest':
          if (npc.questOffer) {
            draft.quests.unshift({
              id: npc.questOffer.id,
              title: npc.questOffer.title,
              description: npc.questOffer.description,
              sourceNpcId: npc.id,
              region: npc.region,
              kind: 'side',
              progress: 0,
              goal: 1,
              rewardGold: npc.questOffer.rewardGold,
              rewardXp: npc.questOffer.rewardXp,
              status: 'active',
            });
            reply = `Thank you! Complete it when you can and I'll pay ${npc.questOffer.rewardGold} gold.`;
            soundEngine.playSfx('quest');
          }
          break;
        case 'flirt':
          if (!canRomanceNpc(draft.player.age, npc.age)) {
            reply = 'Romance is only for adults.';
          } else if (npc.familyIds.partnerId && npc.familyIds.partnerId !== 'player') {
            reply = `${npc.name} gently steps back — they are already married.`;
          } else if (draft.npcs.some((n) => n.alive && n.relationTag === 'Spouse' && n.id !== npc.id)) {
            reply = `You are already married to someone else.`;
          } else {
            const b = ensureNpcBonding(npc, draft.seed, draft.day, draft.year);
            if (npc.trust < 25) {
              b.flatteryCount += 1;
              npc.trust = clamp(npc.trust - 4, 0, 100);
              recordRelationshipEvent(draft, npc, 'Premature Flattery', 'Felt rushed — trust dropped until real sincerity is shown.', { trust: -4 });
              reply = `${npc.name} looks uneasy: "We barely know or trust each other yet. Don't push so fast." (-4 Trust)`;
            } else {
              addMem('Shared a tender moment', 14);
              if (npc.relationship >= 40 && npc.relationTag !== 'Spouse') npc.relationTag = 'Partner';
              draft.player.happiness = clamp(draft.player.happiness + 10, 0, 100);
              recordRelationshipEvent(draft, npc, 'Tender Moment', 'Shared quiet warmth and growing closeness.', { bond: 14, romance: 10 });
              evaluateGratitudeToLove(draft, npc);
              reply = `You always know how to brighten a twilight shift, ${draft.player.name}.${bondCappedNote}`;
              soundEngine.playSfx('heal');
            }
          }
          break;
        case 'buy_house': {
          if (draft.player.gold < HOUSE_PRICE) {
            reply = `You need ${HOUSE_PRICE} gold to buy a cottage first. You currently have ${Math.round(draft.player.gold)}g.`;
          } else {
            const region = getRegionData(draft.player.region);
            draft.player.gold -= HOUSE_PRICE;
            draft.player.properties.push({
              region: draft.player.region,
              name: `${region.name} Hearth`,
              value: HOUSE_PRICE,
              income: 32,
            });
            draft.player.happiness = clamp(draft.player.happiness + 12, 0, 100);
            draft.log.unshift({
              day: draft.day,
              year: draft.year,
              text: `Purchased a cottage in ${region.name} for ${HOUSE_PRICE}g! Ready to build a family.`,
              kind: 'good',
            });
            recordPlayerActionWitnessed(draft, npc, 'buy_house');
            reply = `A home of your own in ${region.name}! Now we have a warm roof to share.`;
            soundEngine.playSfx('coin');
          }
          break;
        }
        case 'marry': {
          const check = canMarryNpc(
            draft.player.age,
            npc.age,
            npc.relationship,
            draft.player.properties.length,
            {
              playerAlreadyMarried: draft.npcs.some((n) => n.alive && n.relationTag === 'Spouse' && n.id !== npc.id),
              npcAlreadyMarriedToOther: Boolean(npc.familyIds.partnerId && npc.familyIds.partnerId !== 'player'),
            },
          );
          if (!check.allowed) {
            reply = check.reason ?? 'Not ready for marriage yet.';
          } else {
            npc.relationTag = 'Spouse';
            npc.familyIds.partnerId = 'player';
            draft.familyTree.push({
              id: `fam_spouse_${npc.id}`,
              name: npc.name,
              race: npc.race,
              relation: 'Spouse',
              birthYear: draft.year - npc.age,
              age: npc.age,
              alive: true,
              career: npc.job,
              traits: npc.personality,
              thread: `${npc.threadElement} ${npc.threadStyle}`,
              parentIds: [],
              partnerId: 'fam_self',
            });
            draft.player.happiness = 100;
            draft.log.unshift({ day: draft.day, year: draft.year, text: `You married ${npc.name}!`, kind: 'story' });
            recordPlayerActionWitnessed(draft, npc, 'marry');
            const b = ensureNpcBonding(npc, draft.seed, draft.day, draft.year);
            b.romanceStage = 'partner';
            recordRelationshipEvent(draft, npc, 'Wedding Vows', 'Exchanged vows and began a shared life.', { bond: 20, trust: 15, romance: 25 });
            reply = `Yes! Now that we have our own home, let's build a warm hearth together.`;
            soundEngine.playSfx('fanfare');
          }
          break;
        }
        case 'separate':
          npc.relationTag = 'Ex-Spouse';
          addMem('Parted ways', -25);
          recordRelationshipEvent(draft, npc, 'Parted Ways', 'Chose separate paths after hard seasons.', { bond: -25, trust: -15, romance: -40 });
          draft.player.happiness = clamp(draft.player.happiness - 18, 0, 100);
          if (draft.player.expectingChild?.spouseId === npc.id) {
            draft.player.expectingChild = null;
          }
          reply = `Perhaps it's kinder to walk different paths now.`;
          break;
        case 'child': {
          const check = canStartChild(
            draft.player.age,
            npc.age,
            draft.player.properties.length,
            draft.player.expectingChild,
            draft.player.fatigue,
          );
          if (!check.allowed) {
            reply = check.reason ?? 'Not able to start a family right now.';
          } else {
            draft.player.expectingChild = {
              spouseId: npc.id,
              spouseName: npc.name,
              daysRemaining: GESTATION_DAYS,
              daysTotal: GESTATION_DAYS,
            };
            draft.player.happiness = clamp(draft.player.happiness + 14, 0, 100);
            draft.log.unshift({
              day: draft.day,
              year: draft.year,
              text: `You and ${npc.name} are expecting a child! Estimated arrival in ${GESTATION_DAYS} days (3 seasons).`,
              kind: 'story',
            });
            reply = `We're expecting a child together! It will take ${GESTATION_DAYS} days (3 seasons) before our little one arrives — let's prepare our home!`;
            soundEngine.playSfx('heal');
          }
          break;
        }
        case 'steal':
          if (Math.random() < 0.55) {
            const loot = 22 + Math.floor(Math.random() * 25);
            draft.player.gold += loot;
            draft.player.morality = clamp(draft.player.morality - 8, -100, 100);
            reply = `(You slipped away with ${loot} gold unnoticed.)`;
            soundEngine.playSfx('coin');
          } else {
            draft.player.wantedLevel += 1;
            draft.player.reputation = clamp(draft.player.reputation - 10, -100, 100);
            addMem('Caught pickpocketing!', -30);
            recordPlayerActionWitnessed(draft, npc, 'crime_caught');
            recordRelationshipEvent(draft, npc, 'Caught Stealing', 'Saw you reaching into their pockets and called the watch.', { bond: -30, trust: -25 });
            reply = `Guards! Catch this thief before they reach the road! (Wanted +1)`;
            soundEngine.playSfx('danger');
          }
          break;
      }
    };
    apply();
    checkStoryProgression(draft);
    if (draft.deathCause && !draft.story.ending) {
      setScreen('gameover');
    }
    stateRef.current = draft;
    setGameState(draft);
    return reply;
  };

  // Combat turn handler
  const handleCombatAction = (
    action: 'attack' | 'thread' | 'defend' | 'item' | 'talk' | 'intimidate' | 'run',
    itemId?: string,
  ) => {
    mutateState((draft) => {
      const c = draft.combat;
      if (!c || c.outcome) return;
      const p = draft.player;

      if (action === 'attack') {
        const atk = computePlayerAttack(p);
        const dmg = Math.max(4, atk - Math.round(c.enemy.defense * 0.45) + Math.floor(Math.random() * 6));
        c.enemyHp -= dmg;
        c.log.unshift(`You strike ${c.enemy.name} for ${dmg} damage!`);
        soundEngine.playSfx('hit');
      } else if (action === 'thread') {
        const cost = getThreadCostEffect(p.thread.costType, p.thread.unlockedNodes.includes('knot_2'));
        p.fatigue = clamp(p.fatigue + cost.fatigue, 0, 100);
        p.health = clamp(p.health - cost.hp, 1, p.maxHealth);
        p.stress = clamp(p.stress + cost.stress, 0, 100);
        p.gold = Math.max(0, p.gold - cost.gold);
        const res = computeThreadDamage(p.thread, p.level, p.stats.int, c.enemy.weakness, Boolean(c.enemy.isBoss));
        c.enemyHp -= res.damage;
        if (res.healAmount > 0) p.health = clamp(p.health + res.healAmount, 0, p.maxHealth);
        if (res.bindTurns > 0) c.enemyStatuses.push({ kind: 'Bind', turns: res.bindTurns });
        if (p.thread.unlockedNodes.includes('knot_5')) p.health = clamp(p.health + Math.round(p.maxHealth * 0.1), 0, p.maxHealth);
        p.thread.resonance += 2;
        c.log.unshift(
          `You weave ${p.thread.name} for ${res.damage} dmg${res.isWeak ? ' (Weakness!)' : ''}${res.isMutation ? ' [Mutation!]' : ''}${res.healAmount > 0 ? ` and heal ${res.healAmount} HP` : ''}!`,
        );
        soundEngine.playSfx('thread');
      } else if (action === 'defend') {
        c.playerStatuses.push({ kind: 'Guard', turns: 2 });
        c.log.unshift('You brace defensively, halving incoming blows.');
        soundEngine.playSfx('click');
      } else if (action === 'item' && itemId) {
        const item = (itemsJson as ItemData[]).find((i) => i.id === itemId);
        if (item && (p.inventory[itemId] ?? 0) > 0) {
          p.inventory[itemId] -= 1;
          const heal = item.health ?? Math.abs(item.hunger ?? 22);
          p.health = clamp(p.health + heal, 0, p.maxHealth);
          c.log.unshift(`Used ${item.name}, restoring ${heal} HP.`);
          soundEngine.playSfx('heal');
        }
      } else if (action === 'talk') {
        if (!c.enemy.isBoss && p.stats.cha >= 7 && Math.random() < 0.45) {
          c.outcome = 'spared';
          p.happiness = clamp(p.happiness + 8, 0, 100);
          p.morality = clamp(p.morality + 6, -100, 100);
          c.log.unshift(`Your calm voice softens ${c.enemy.name}. It backs away peacefully.`);
          soundEngine.playSfx('heal');
          return;
        }
        c.log.unshift(`You call out, but ${c.enemy.name} hesitates only briefly.`);
      } else if (action === 'intimidate') {
        if (!c.enemy.isBoss && Math.random() < 0.35 + p.stats.str * 0.02) {
          c.outcome = 'fled';
          c.log.unshift(`${c.enemy.name} recoils from your Threadless stare and flees!`);
          soundEngine.playSfx('fanfare');
          return;
        }
        c.enemyStatuses.push({ kind: 'Weak', turns: 2 });
        c.log.unshift(`${c.enemy.name} is rattled — its attacks weaken!`);
      } else if (action === 'run') {
        if (Math.random() < 0.72) {
          c.outcome = 'fled';
          c.log.unshift('You escaped back toward the lanterns.');
          return;
        }
        c.log.unshift('Failed to slip away!');
      }

      // Companion assist
      if (c.enemyHp > 0 && c.companionName) {
        const allyDmg = 7 + Math.floor(Math.random() * 6);
        c.enemyHp -= allyDmg;
        c.log.unshift(`${c.companionName} strikes alongside you for ${allyDmg} damage!`);
      }

      // Victory check
      if (c.enemyHp <= 0) {
        c.enemyHp = 0;
        c.outcome = 'victory';
        p.gold += c.enemy.gold;
        p.xp += c.enemy.xp;
        if (p.xp >= p.level * 80) {
          p.xp -= p.level * 80;
          p.level += 1;
          p.maxHealth += 12;
          p.health = p.maxHealth;
          p.stats.str += 1;
          p.stats.int += 1;
          p.stats.end += 1;
          c.log.unshift(`Level Up! You are now Level ${p.level}!`);
        }
        for (const drop of c.enemy.drops) {
          p.inventory[drop] = (p.inventory[drop] ?? 0) + 1;
        }
        if (c.enemy.isBoss && !p.defeatedBosses.includes(c.enemy.id)) {
          p.defeatedBosses.push(c.enemy.id);
          draft.story.actProgress = Math.min(100, draft.story.actProgress + 50);
        }
        c.log.unshift(`Defeated ${c.enemy.name}! Gained ${c.enemy.gold}g and ${c.enemy.xp} XP.`);
        soundEngine.playSfx('fanfare');
        return;
      }

      // Enemy turn
      const isBound = c.enemyStatuses.some((s) => s.kind === 'Bind');
      if (isBound) {
        c.log.unshift(`${c.enemy.name} struggles against your Thread bindings!`);
      } else {
        let edmg = Math.max(3, c.enemy.attack - Math.round(computePlayerDefense(p) * 0.45));
        if (c.enemyStatuses.some((s) => s.kind === 'Weak')) edmg = Math.round(edmg * 0.7);
        if (c.playerStatuses.some((s) => s.kind === 'Guard')) edmg = Math.round(edmg * 0.5);
        p.health = Math.max(0, p.health - edmg);
        c.log.unshift(`${c.enemy.name} hits you for ${edmg} damage.`);
        soundEngine.playSfx('hit');
      }

      // Tick status durations
      c.enemyStatuses = c.enemyStatuses.map((s) => ({ ...s, turns: s.turns - 1 })).filter((s) => s.turns > 0);
      c.playerStatuses = c.playerStatuses.map((s) => ({ ...s, turns: s.turns - 1 })).filter((s) => s.turns > 0);
      c.turn += 1;

      if (p.health <= 0) {
        if (p.thread.unlockedNodes.includes('knot_8') && !draft.story.flags.usedUnbreakable) {
          draft.story.flags.usedUnbreakable = true;
          p.health = 15;
          c.log.unshift('Unbreakable Cord flashes! You survive with 15 HP!');
        } else {
          const rescue = tryGratitudeCombatRescue(draft);
          if (rescue.rescued) {
            c.log.unshift(`${rescue.rescuerName} raced in out of gratitude and pulled you clear with 24 HP!`);
            draft.log.unshift({ day: draft.day, year: draft.year, text: `${rescue.rescuerName} rescued you from mortal danger out of deep gratitude.`, kind: 'good' });
            soundEngine.playSfx('heal');
          } else {
            c.outcome = 'defeat';
            draft.deathCause = `Slain by ${c.enemy.name} in ${getRegionData(p.region).name}.`;
          }
        }
      }
    });
  };

  const activeNpc = gameState?.npcs.find((n) => n.id === activeNpcId) ?? null;

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0d1526]">
      {/* Isolated Phaser 3 Canvas Container */}
      <div
        ref={phaserMountRef}
        data-testid="game-canvas-mount"
        className={`h-full w-full ${gameState && (screen === 'playing' || screen === 'paused' || screen === 'combat') ? 'block' : 'hidden'}`}
      />

      {/* Title Screen */}
      {screen === 'title' && (
        <TitleScreen
          hasSaves={hasAnySave()}
          onStartNew={() => setScreen('creator')}
          onOpenLoad={() => setTitleLoadOpen(true)}
        />
      )}

      {titleLoadOpen && screen === 'title' && (
        <PauseSaveModal
          mode="load_only"
          state={null}
          onClose={() => setTitleLoadOpen(false)}
          onSaveSlot={() => {}}
          onLoadSlot={(slot) => {
            const loaded = loadGameFromSlot(slot);
            if (loaded) {
              ensureHeartlandSimulation(loaded);
              ensureHumanLifeState(loaded);
              ensureRealmState(loaded);
              ensureAllRegionSims(loaded);
              ensureTutorialState(loaded);
              setGameState(loaded);
              setTitleLoadOpen(false);
              setScreen('playing');
              showToast(`Loaded Slot ${slot}`);
            } else {
              showToast(`Slot ${slot} could not be loaded.`);
            }
          }}
        />
      )}

      {/* Character Creator */}
      {screen === 'creator' && (
        <CharacterCreator
          onBack={() => setScreen('title')}
          onConfirm={handleCreateCharacter}
        />
      )}

      {/* Active World HUD */}
      {gameState && screen === 'playing' && (
        <HudOverlay
          state={gameState}
          hint={hint}
          onOpenModal={(m) => {
            if (m === 'inventory') setInitialBagTab('bag');
            setActiveModal(m);
          }}
          onOpenProperty={() => {
            setInitialBagTab('bank');
            setActiveModal('inventory');
          }}
          onInteractPrompt={() => phaserRef.current?.triggerInteract()}
          onPause={() => setScreen('paused')}
          onToggleMute={() => {
            mutateState((draft) => {
              draft.muted = !draft.muted;
              soundEngine.setMuted(draft.muted);
              if (!draft.muted) soundEngine.startMusic(getRegionData(draft.player.region).musicMood);
            });
          }}
          onQuickSave={() => {
            const res = saveGameToSlot(gameState, gameState.activeSlot || 1);
            if (res.ok) {
              showToast(`Saved to Slot ${gameState.activeSlot || 1}`);
              soundEngine.playSfx('coin');
            } else {
              showToast(res.error ?? 'Save failed');
            }
          }}
          onRest={() => {
            const ownsHome = gameState.player.properties.length > 0;
            const canPayInn = gameState.player.gold >= 8;
            advanceDays(1);
            mutateState((d) => {
              if (ownsHome) {
                d.player.fatigue = 0;
                d.player.health = Math.min(d.player.maxHealth, d.player.health + 38);
                d.player.stress = Math.max(0, d.player.stress - 30);
                d.player.happiness = Math.min(100, d.player.happiness + 10);
              } else if (canPayInn) {
                d.player.gold -= 8;
                d.player.fatigue = Math.max(0, d.player.fatigue - 60);
                d.player.health = Math.min(d.player.maxHealth, d.player.health + 20);
                d.player.stress = Math.max(0, d.player.stress - 14);
              } else {
                d.player.fatigue = Math.max(0, d.player.fatigue - 30);
                d.player.stress = Math.min(100, d.player.stress + 8);
              }
            });
            soundEngine.playSfx('heal');
            showToast(
              ownsHome
                ? 'Rested soundly in your home (+1 day, Free!)'
                : canPayInn
                  ? 'Stayed at the Inn (-8g, +1 day)'
                  : 'Slept outdoors — buy a cottage or save 8g for an inn!',
            );
          }}
          onHunt={() => {
            const pool = (monstersJson as MonsterData[]).filter((m) => !m.isBoss && m.habitat === gameState.player.region);
            const foe = pool[Math.floor(Math.random() * pool.length)] ?? (monstersJson as MonsterData[])[0];
            startCombat(foe, 'wild');
          }}
          onExitInterior={() => {
            mutateState((draft) => {
              if (!draft.interior) return;
              draft.player.tx = draft.interior.exteriorTx;
              draft.player.ty = draft.interior.exteriorTy;
              draft.interior = null;
            });
            soundEngine.playSfx('click');
            showToast(`Returned to ${getRegionData(gameState.player.region).name}`);
          }}
          onVirtualMove={(dx, dy) => phaserRef.current?.setVirtualMove(dx, dy)}
          onDismissTutorial={() => {
            mutateState((d) => {
              dismissTutorial(d);
            });
            showToast('Guide skipped — open Journal (J) anytime.');
          }}
        />
      )}

      {/* Modals */}
      {gameState && screen === 'playing' && activeModal === 'dialogue' && activeNpc && (
        <DialogueModal
          state={gameState}
          npc={activeNpc}
          onClose={() => setActiveModal(null)}
          onInteract={handleNpcInteract}
        />
      )}

      {gameState && screen === 'playing' && activeModal === 'map' && (
        <WorldMapModal
          state={gameState}
          onClose={() => setActiveModal(null)}
          onSetTransport={(mode: TransportMode) => mutateState((d) => { d.player.activeTransport = mode; })}
          onTravel={(to: RegionId, days: number) => {
            advanceDays(days);
            mutateState((d) => {
              d.interior = null;
              d.player.region = to;
              d.player.tx = 22;
              d.player.ty = 17;
              if (!d.player.visitedRegions.includes(to)) {
                d.player.visitedRegions.push(to);
                d.story.actProgress = Math.min(100, d.story.actProgress + 20);
              }
              d.weather = pickRegionWeather(to, d.seed, d.day);
              d.log.unshift({ day: d.day, year: d.year, text: `Arrived in ${getRegionData(to).name} after ${days} days.`, kind: 'info' });
            });
            setActiveModal(null);
            soundEngine.playSfx('fanfare');
            showToast(`Arrived in ${getRegionData(to).name}`);
          }}
          onChallengeBoss={(regionId: RegionId) => {
            const boss = (monstersJson as MonsterData[]).find((m) => m.isBoss && m.habitat === regionId);
            if (boss) startCombat(boss, 'boss');
          }}
        />
      )}

      {gameState && screen === 'playing' && activeModal === 'career' && (
        <CareerModal
          state={gameState}
          onClose={() => setActiveModal(null)}
          onSwitchCareer={(id: CareerId) => {
            const res = runLifeAction((d) => applyForJobWithChecks(d, id));
            showToast(res.message);
          }}
          onTrain={() => {
            mutateState((d) => {
              const c = (careersJson as CareerData[]).find((x) => x.id === d.player.career.id)!;
              if (d.player.gold >= c.trainingCost) {
                d.player.gold -= c.trainingCost;
                d.player.career.rank = Math.min(c.ranks.length - 1, d.player.career.rank + 1);
                d.player.stats[c.primaryStat] += 1;
                d.log.unshift({ day: d.day, year: d.year, text: `Promoted to ${c.ranks[d.player.career.rank]}!`, kind: 'good' });
              }
            });
            soundEngine.playSfx('quest');
          }}
          onOpenBusiness={() => {
            mutateState((d) => {
              const c = (careersJson as CareerData[]).find((x) => x.id === d.player.career.id)!;
              if (d.player.gold >= c.businessCost && !d.player.career.ownsBusiness) {
                d.player.gold -= c.businessCost;
                d.player.career.ownsBusiness = true;
                d.player.career.businessIncome = Math.round(c.basePay * 3);
                d.log.unshift({ day: d.day, year: d.year, text: `Opened ${c.businessName}!`, kind: 'good' });
              }
            });
            soundEngine.playSfx('fanfare');
          }}
          onWorkShift={(quality) => {
            mutateState((d) => {
              const c = (careersJson as CareerData[]).find((x) => x.id === d.player.career.id)!;
              const earned = Math.round(c.basePay * (1 + d.player.career.rank * 0.25) * quality);
              d.player.gold += earned;
              d.player.fatigue = clamp(d.player.fatigue + 14, 0, 100);
              d.player.career.shiftsWorked += 1;
              d.player.career.xp += 18;
              d.hour = (d.hour + 4) % 24;
              const q = d.quests.find((qu) => qu.id === 'side_harvest_work');
              if (q && q.status === 'active') {
                q.progress = 1;
                q.status = 'completed';
                d.player.gold += q.rewardGold;
              }
              d.log.unshift({ day: d.day, year: d.year, text: `Worked a ${c.name} shift (+${earned}g).`, kind: 'good' });
            });
            soundEngine.playSfx('coin');
          }}
          onExaminePatient={(patientId) => {
            mutateState((d) => {
              const pat = d.clinicPatients.find((p) => p.id === patientId);
              const ill = pat ? illnessesJson.find((i) => i.id === pat.illnessId) : null;
              if (pat && ill) {
                pat.revealedSymptoms = [...ill.symptoms];
              }
            });
            soundEngine.playSfx('click');
          }}
          onDiagnosePatient={(patientId, illnessId) => {
            const pat = gameState.clinicPatients.find((p) => p.id === patientId);
            if (!pat) return { correct: false, message: 'Patient not found.' };
            const res = evaluateDiagnosis(illnessId, pat.illnessId);
            mutateState((d) => {
              const target = d.clinicPatients.find((p) => p.id === patientId);
              if (!target) return;
              if (res.correct) {
                target.diagnosed = true;
                target.treated = true;
                d.player.gold += target.fee;
                d.player.reputation = clamp(d.player.reputation + 5, -100, 100);
                d.story.actProgress = Math.min(100, d.story.actProgress + 18);
                const q = d.quests.find((qu) => qu.id === 'story_act1_clinic');
                if (q && q.status === 'active') {
                  q.progress = 1;
                  q.status = 'completed';
                  d.player.gold += q.rewardGold;
                }
                d.log.unshift({ day: d.day, year: d.year, text: `Treated ${target.name} (+${target.fee}g).`, kind: 'good' });
              } else {
                d.player.reputation = clamp(d.player.reputation - 2, -100, 100);
              }
            });
            soundEngine.playSfx(res.correct ? 'heal' : 'danger');
            return res;
          }}
          onRetire={() => {
            showToast(runLifeAction((d) => retireFromJob(d)).message);
          }}
          onHireStaff={() => {
            showToast(runLifeAction((d) => hireBusinessStaff(d)).message);
          }}
          onFireStaff={(staffId) => {
            showToast(runLifeAction((d) => fireBusinessStaff(d, staffId)).message);
          }}
        />
      )}

      {gameState && screen === 'playing' && activeModal === 'inventory' && (
        <InventoryModal
          state={gameState}
          initialTab={initialBagTab}
          onClose={() => setActiveModal(null)}
          onUseItem={(id) => {
            const item = (itemsJson as ItemData[]).find((i) => i.id === id);
            if (!item) return;
            mutateState((d) => {
              if ((d.player.inventory[id] ?? 0) <= 0) return;
              d.player.inventory[id] -= 1;
              if (item.hunger) d.player.hunger = clamp(d.player.hunger + item.hunger, 0, 100);
              if (item.health) d.player.health = clamp(d.player.health + item.health, 0, d.player.maxHealth);
              if (item.fatigue) d.player.fatigue = clamp(d.player.fatigue + item.fatigue, 0, 100);
              if (item.stress) d.player.stress = clamp(d.player.stress + item.stress, 0, 100);
              if (item.happiness) d.player.happiness = clamp(d.player.happiness + item.happiness, 0, 100);
            });
            soundEngine.playSfx('heal');
            showToast(`Used ${item.name}`);
          }}
          onEquipItem={(id) => {
            const item = (itemsJson as ItemData[]).find((i) => i.id === id);
            if (!item) return;
            mutateState((d) => {
              if (item.kind === 'weapon') d.player.equippedWeapon = id;
              if (item.kind === 'armor') d.player.equippedArmor = id;
            });
            showToast(`Equipped ${item.name}`);
          }}
          onBuyItem={(id) => {
            const item = (itemsJson as ItemData[]).find((i) => i.id === id);
            if (!item) return;
            const rawPrice = getDynamicItemPrice(gameState, id, item.value);
            const disc = getRegionGratitudeDiscount(gameState, gameState.player.region);
            const livePrice = disc.percent > 0 ? Math.max(1, Math.round(rawPrice * (1 - disc.percent / 100))) : rawPrice;
            if (gameState.player.region === 'heartland' && id === 'oat_loaf' && (gameState.heartlandSim?.breadStock ?? 1) <= 0) {
              showToast('Millbrook Bakery is sold out of bread!');
              return;
            }
            if (gameState.player.gold < livePrice) {
              showToast(`Need ${livePrice}g to buy ${item.name}.`);
              return;
            }
            mutateState((d) => {
              ensureHeartlandSimulation(d);
              const basePrice = getDynamicItemPrice(d, id, item.value);
              const dDisc = getRegionGratitudeDiscount(d, d.player.region);
              const price = dDisc.percent > 0 ? Math.max(1, Math.round(basePrice * (1 - dDisc.percent / 100))) : basePrice;
              if (d.player.gold < price) return;
              if (d.player.region === 'heartland' && id === 'oat_loaf' && d.heartlandSim) {
                if (d.heartlandSim.breadStock <= 0) return;
                d.heartlandSim.breadStock -= 1;
                d.heartlandSim.treasury += 1;
                const seller = d.npcs.find((n) => n.alive && n.region === 'heartland' && (n.job === 'baker' || n.job === 'merchant'));
                if (seller?.sim) seller.sim.gold += Math.max(1, price - 1);
                recalculateHeartlandPrices(d.heartlandSim);
                updateHeartlandShops(d);
              }
              d.player.gold -= price;
              if (item.transport && !d.player.transports.includes(item.transport)) {
                d.player.transports.push(item.transport);
                d.player.activeTransport = item.transport;
              } else if (item.kind === 'pet') {
                d.player.pets.push({ id: `pet_${Date.now()}`, name: item.name.split(' ')[1] ?? 'Pip', species: item.name, bond: 40 });
                d.player.happiness = clamp(d.player.happiness + 12, 0, 100);
              } else {
                d.player.inventory[id] = (d.player.inventory[id] ?? 0) + 1;
              }
            });
            soundEngine.playSfx('coin');
            showToast(`Purchased ${item.name} (${livePrice}g${disc.percent > 0 ? `, -${disc.percent}% friend discount` : ''})`);
          }}
          onSellItem={(id) => {
            const item = (itemsJson as ItemData[]).find((i) => i.id === id);
            if (!item) return;
            mutateState((d) => {
              if ((d.player.inventory[id] ?? 0) <= 0) return;
              d.player.inventory[id] -= 1;
              d.player.gold += Math.max(1, Math.round(item.value * 0.7));
            });
            soundEngine.playSfx('coin');
          }}
          onCraftItem={(id) => {
            const item = (itemsJson as ItemData[]).find((i) => i.id === id);
            if (!item) return;
            mutateState((d) => {
              if (!canAffordRecipe(d.player.inventory, item.recipe)) return;
              for (const [k, v] of Object.entries(item.recipe!)) {
                d.player.inventory[k] -= v;
              }
              d.player.inventory[id] = (d.player.inventory[id] ?? 0) + 1;
            });
            soundEngine.playSfx('quest');
            showToast(`Crafted ${item.name}`);
          }}
          onGather={(kind) => {
            mutateState((d) => {
              const id = kind === 'fish' ? 'river_trout' : kind === 'mine' ? 'iron_ore' : 'wild_herbs';
              d.player.inventory[id] = (d.player.inventory[id] ?? 0) + 1;
              d.player.fatigue = clamp(d.player.fatigue + 6, 0, 100);
              d.hour = (d.hour + 1) % 24;
            });
            soundEngine.playSfx('click');
            showToast(`Gathered ${kind === 'fish' ? 'River Trout' : kind === 'mine' ? 'Iron Ore' : 'Wild Herbs'}`);
          }}
          onBank={(kind, amount) => {
            mutateState((d) => {
              if (kind === 'deposit' && d.player.gold >= amount) {
                d.player.gold -= amount;
                d.player.bankGold += amount;
              } else if (kind === 'withdraw' && d.player.bankGold >= amount) {
                d.player.bankGold -= amount;
                d.player.gold += amount;
              } else if (kind === 'pay_tax' && d.player.gold >= amount) {
                d.player.gold -= amount;
                d.player.taxOwed = 0;
                d.player.reputation = clamp(d.player.reputation + 4, -100, 100);
              }
            });
            soundEngine.playSfx('coin');
          }}
          onBuyProperty={() => {
            mutateState((d) => {
              if (d.player.gold < 180) return;
              d.player.gold -= 180;
              d.player.properties.push({ region: d.player.region, name: `${getRegionData(d.player.region).name} Hearth`, value: 180, income: 32 });
              d.player.happiness = clamp(d.player.happiness + 15, 0, 100);
            });
            soundEngine.playSfx('fanfare');
            showToast('Purchased a home!');
          }}
        />
      )}

      {gameState && screen === 'playing' && activeModal === 'social' && (
        <SocialModal
          state={gameState}
          onClose={() => setActiveModal(null)}
          onTalkNpc={(npc) => {
            setActiveNpcId(npc.id);
            setActiveModal('dialogue');
          }}
          onBuyProperty={() => {
            mutateState((d) => {
              if (d.player.gold < HOUSE_PRICE) return;
              d.player.gold -= HOUSE_PRICE;
              d.player.properties.push({
                region: d.player.region,
                name: `${getRegionData(d.player.region).name} Cottage`,
                value: HOUSE_PRICE,
                income: 32,
              });
              d.player.happiness = clamp(d.player.happiness + 18, 0, 100);
            });
            soundEngine.playSfx('fanfare');
            showToast('Bought a cozy cottage!');
          }}
          onHelpNpc={(npcId, kind, level, ulterior) =>
            runLifeAction((d) => {
              const res = helpNpc(d, npcId, kind, level, ulterior);
              if (res.ok) completeTutorialStep(d, 'kindness');
              return res;
            })
          }
          onClaimFavor={(npcId, favor) => runLifeAction((d) => claimGratitudeFavor(d, npcId, favor))}
          onRespondRomance={(npcId, choice) => runLifeAction((d) => respondToNpcRomance(d, npcId, choice))}
        />
      )}

      {gameState && screen === 'playing' && activeModal === 'thread' && (
        <ThreadModal
          state={gameState}
          onClose={() => setActiveModal(null)}
          onReweave={(element: ThreadElement, style: ThreadStyle, costType: ThreadCostType) => {
            mutateState((d) => {
              d.player.thread.element = element;
              d.player.thread.style = style;
              d.player.thread.costType = costType;
              d.player.thread.name = computeThreadName(element, style);
              const mut = threadsJson.mutations.find((m) => m.combo[0] === element && m.combo[1] === style);
              if (mut && !d.player.thread.mutations.includes(mut.name)) {
                d.player.thread.mutations.push(mut.name);
              }
            });
            soundEngine.playSfx('thread');
          }}
          onUnlockNode={(nodeId) => {
            mutateState((d) => {
              if (!d.player.thread.unlockedNodes.includes(nodeId)) {
                d.player.thread.unlockedNodes.push(nodeId);
                d.story.actProgress = Math.min(100, d.story.actProgress + 20);
              }
            });
            soundEngine.playSfx('fanfare');
          }}
        />
      )}

      {gameState && screen === 'playing' && activeModal === 'journal' && (
        <JournalModal
          state={gameState}
          onClose={() => setActiveModal(null)}
          onChooseEnding={(ending) => {
            mutateState((d) => {
              d.story.ending = ending;
            });
            setActiveModal(null);
            setScreen('gameover');
            soundEngine.playSfx('fanfare');
          }}
        />
      )}

      {gameState && screen === 'playing' && activeModal === 'life' && (
        <LifeModal
          state={gameState}
          onClose={() => setActiveModal(null)}
          onBodyAction={(action) => runLifeAction((d) => performBodyAction(d, action))}
          onStageAction={(actionId) => runLifeAction((d) => performStageAction(d, actionId))}
          onPartnerAction={(action) => runLifeAction((d) => resolvePartnerAction(d, action))}
          onAdoptChild={() => runLifeAction((d) => adoptChild(d))}
          onCareFamily={(target, id, mode) => runLifeAction((d) => careForChildOrParent(d, target, id, mode))}
          onUpdateWill={(heirPct, spousePct, charityPct, message) => {
            mutateState((d) => {
              const life = ensureHumanLifeState(d);
              life.will = { heirPercent: heirPct, spousePercent: spousePct, charityPercent: charityPct, message };
            });
          }}
          onWarDecision={(choice) => runLifeAction((d) => handleWarDecision(d, choice))}
          onCourtPlea={(plea) => runLifeAction((d) => handleCourtHearing(d, plea))}
          onSocietyAction={(action) => runLifeAction((d) => performSocietyAction(d, action))}
          onOpenTacticalWar={() => setActiveModal('tactical_war')}
        />
      )}

      {gameState && screen === 'playing' && activeModal === 'realm' && (
        <RealmModal
          state={gameState}
          onClose={() => setActiveModal(null)}
          onBuyTrade={(good, qty, haggle) => runLifeAction((d) => buyTradeGood(d, good, qty, haggle))}
          onSellTrade={(good, qty, haggle) => runLifeAction((d) => sellTradeGood(d, good, qty, haggle))}
          onDispatchCaravan={(to, good, qty, guards) => runLifeAction((d) => dispatchCaravan(d, to, good, qty, guards))}
          onFinance={(action) => runLifeAction((d) => manageTradeFinance(d, action))}
          onCharity={(region, action) => runLifeAction((d) => performCharityOrShowOff(d, region, action))}
          onFaith={(faith, action) => runLifeAction((d) => chooseOrPracticeFaith(d, faith, action))}
          onLetterReply={(id, choice) => runLifeAction((d) => respondToLoveLetter(d, id, choice))}
          onRise={(path) => runLifeAction((d) => attemptRiseInRank(d, path))}
          onRulerAction={(action) => runLifeAction((d) => performRulerAction(d, action))}
          onOpenThroneRoom={() => setActiveModal('throne_room')}
        />
      )}

      {gameState && screen === 'playing' && activeModal === 'tactical_war' && (
        <TacticalWarModal
          state={gameState}
          onClose={() => setActiveModal('life')}
          onFinishBattle={(battle) => {
            const msg = runLifeAction((d) => ({ ok: true, message: applyTacticalBattleOutcome(d, battle) }));
            showToast(msg.message);
            setActiveModal('life');
          }}
        />
      )}

      {gameState && screen === 'playing' && activeModal === 'throne_room' && (
        <ThroneRoomModal
          state={gameState}
          onClose={() => setActiveModal('realm')}
          onDecree={(petition, choice) => runLifeAction((d) => resolveThronePetition(d, petition, choice))}
        />
      )}

      {import.meta.env.DEV && DevDebugModal && gameState && screen === 'playing' && activeModal === 'debug' && (
        <Suspense fallback={null}>
          <DevDebugModal
          state={gameState}
          onClose={() => setActiveModal(null)}
          onTimeSkip={(days) => {
            advanceDays(days);
            showToast(`Skipped +${days} days`);
          }}
          onAddGold={(amt) => {
            mutateState((d) => { d.player.gold += amt; });
            soundEngine.playSfx('coin');
          }}
          onChangeAge={(delta) => {
            mutateState((d) => {
              d.player.age = clamp(d.player.age + delta, 1, d.player.maxAge + 5);
              d.player.lifeStage = getLifeStage(d.player.age, d.player.race);
            });
          }}
          onTeleport={(regionId) => {
            mutateState((d) => {
              d.interior = null;
              d.player.region = regionId;
              d.player.tx = 22;
              d.player.ty = 17;
              if (!d.player.visitedRegions.includes(regionId)) d.player.visitedRegions.push(regionId);
            });
            showToast(`Teleported to ${getRegionData(regionId).name}`);
          }}
          onFullHeal={() => {
            mutateState((d) => {
              d.player.health = d.player.maxHealth;
              d.player.hunger = 0;
              d.player.fatigue = 0;
              d.player.stress = 0;
              d.player.happiness = 100;
              d.player.illness = null;
              d.player.deathWarning = null;
            });
            soundEngine.playSfx('heal');
          }}
          onUnlockAct5={() => {
            mutateState((d) => {
              d.story.act = 5;
              d.story.actProgress = 100;
            });
            showToast('Jumped to Act V — open Journal to choose ending.');
          }}
          onTriggerBoss={() => {
            const boss = (monstersJson as MonsterData[]).find((m) => m.isBoss && m.habitat === gameState.player.region);
            if (boss) startCombat(boss, 'debug');
          }}
          onTriggerOutbreak={() => {
            mutateState((d) => {
              d.events.unshift({
                id: `ev_plague_${Date.now()}`,
                title: 'Thread-Snap Outbreak!',
                region: d.player.region,
                kind: 'plague',
                daysLeft: 14,
                description: 'Sudden spike in Thread-Snap Spasms reported across town clinics.',
                resolved: false,
              });
              d.clinicPatients = generateClinicPatients(d, 5);
            });
            showToast('Outbreak triggered! Check Career → Clinic.');
          }}
          onSickenMiller={() => {
            mutateState((d) => {
              ensureHeartlandSimulation(d);
              const miller = d.npcs.find((n) => n.alive && n.region === 'heartland' && isMillerNpc(n));
              if (miller?.sim) {
                miller.sim.illness = 'Hearth Fever';
                miller.sim.illnessDays = 1;
                miller.sim.recentEvent = 'Fell ill with Hearth Fever (mill halted)';
                d.heartlandSim!.flourStock = Math.max(0, d.heartlandSim!.flourStock - 10);
                d.heartlandSim!.news.unshift({
                  id: `news_mill_${d.day}_${Date.now()}`,
                  day: d.day,
                  year: d.year,
                  category: 'health',
                  headline: `${miller.name} fell ill with Hearth Fever!`,
                  cause: 'Fever struck the mill.',
                  effect: 'Flour milling paused — skip 7 days to watch bread prices rise & theft climb.',
                });
                recalculateHeartlandPrices(d.heartlandSim!);
                updateHeartlandShops(d);
              }
            });
            showToast('Master Miller is now sick! Skip +7 days to see cause & effect.');
          }}
          onBadHarvest={() => {
            mutateState((d) => {
              ensureHeartlandSimulation(d);
              const s = d.heartlandSim!;
              s.harvestQuality = 0.42;
              s.wheatStock = Math.max(2, Math.round(s.wheatStock * 0.25));
              s.flourStock = Math.max(0, s.flourStock - 12);
              s.breadStock = Math.max(0, s.breadStock - 14);
              s.news.unshift({
                id: `news_harv_${d.day}_${Date.now()}`,
                day: d.day,
                year: d.year,
                category: 'economy',
                headline: 'Severe blight ruined Millbrook’s wheat harvest!',
                cause: 'Unseasonal storms and blight struck Heartland fields.',
                effect: 'Harvest fell to 42% — bread price jumped sharply.',
              });
              recalculateHeartlandPrices(s);
              updateHeartlandShops(d);
            });
            showToast('Bad harvest triggered! Check Market & Village News.');
          }}
          onClearShortage={() => {
            mutateState((d) => {
              ensureHeartlandSimulation(d);
              const s = d.heartlandSim!;
              s.harvestQuality = 1.05;
              s.wheatStock = 40;
              s.flourStock = 28;
              s.breadStock = 30;
              s.crimeRate = 10;
              for (const n of d.npcs) {
                if (n.region === 'heartland' && n.sim) {
                  n.sim.illness = null;
                  n.sim.illnessDays = 0;
                  if (n.age >= 14 && n.age < 70) n.sim.employed = true;
                }
              }
              recalculateHeartlandPrices(s);
              updateHeartlandShops(d);
            });
            showToast('Millbrook restored to healthy supply & steady prices.');
          }}
          onTriggerWar={() => {
            mutateState((d) => {
              ensureHeartlandSimulation(d);
              startPoliticalWar(d);
              updateHeartlandShops(d);
            });
            showToast('War declared! Bread & iron prices surged. Check Life → War.');
          }}
          onTriggerSummons={() => {
            mutateState((d) => {
              const life = ensureHumanLifeState(d);
              life.courtSummons = {
                charge: 'Market dispute & unpaid tax',
                fine: 48,
                jailDays: 2,
                dayIssued: d.day,
                source: 'crime',
              };
            });
            showToast('Court summons issued! Open Life → Society.');
          }}
        />
        </Suspense>
      )}

      {/* Turn-Based Combat Screen */}
      {gameState && screen === 'combat' && (
        <CombatScreen
          state={gameState}
          onAction={handleCombatAction}
          onCloseAfterCombat={() => {
            mutateState((d) => { d.combat = null; });
            if (gameState.deathCause) setScreen('gameover');
            else setScreen('playing');
          }}
        />
      )}

      {/* Pause & Save Slots */}
      {gameState && screen === 'paused' && (
        <PauseSaveModal
          mode="pause"
          state={gameState}
          onClose={() => setScreen('playing')}
          onSaveSlot={(slot) => {
            const res = saveGameToSlot(gameState, slot);
            if (res.ok) showToast(`Saved to Slot ${slot}`);
            else showToast(res.error ?? 'Save failed');
          }}
          onLoadSlot={(slot) => {
            const loaded = loadGameFromSlot(slot);
            if (loaded) {
              ensureHeartlandSimulation(loaded);
              ensureHumanLifeState(loaded);
              ensureRealmState(loaded);
              ensureAllRegionSims(loaded);
              ensureTutorialState(loaded);
              setGameState(loaded);
              setScreen('playing');
              showToast(`Loaded Slot ${slot}`);
            } else {
              showToast(`Slot ${slot} could not be loaded.`);
            }
          }}
          onRestart={() => setScreen('creator')}
          onTitle={() => {
            setScreen('title');
            setGameState(null);
          }}
        />
      )}

      {/* Death / Heir / Ending Outcome Screen */}
      {gameState && screen === 'gameover' && (
        <OutcomeModal
          state={gameState}
          onContinueAsHeir={() => {
            mutateState((d) => {
              const life = ensureHumanLifeState(d);
              const throneCheck = evaluateHeirThroneAcceptance(d);
              const heir = d.familyTree.find((f) => f.relation === 'Child' && f.alive);
              const netEstate = Math.max(0, d.player.gold + d.player.bankGold - d.player.taxOwed);
              const heirShare = Math.round((netEstate * life.will.heirPercent) / 100);
              d.player.name = heir ? heir.name : `${d.player.name.split(' ')[0]} II`;
              d.player.age = 18;
              d.player.lifeStage = 'adult';
              d.player.generation += 1;
              d.player.health = d.player.maxHealth;
              d.player.hunger = 10;
              d.player.fatigue = 10;
              d.player.deathWarning = null;
              d.player.gold = heirShare;
              d.player.bankGold = 0;
              d.player.taxOwed = 0;
              d.player.life = undefined;
              ensureHumanLifeState(d);
              d.deathCause = null;
              d.log.unshift({ day: d.day, year: d.year, text: `Generation ${d.player.generation}: Continued as ${d.player.name} (inherited ${heirShare}g). ${throneCheck.note}`, kind: 'story' });
            });
            setScreen('playing');
            soundEngine.playSfx('fanfare');
          }}
          onNewGame={() => {
            setGameState(null);
            setScreen('creator');
          }}
        />
      )}

      {/* Subtle Toast Notification */}
      {toast && (
        <div className="pointer-events-none fixed left-1/2 top-4 z-[60] -translate-x-1/2 rounded-md border border-[#f4cf76]/60 bg-[#0d1526]/95 px-4 py-1.5 text-xs font-medium text-[#fff4d6] shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
}
