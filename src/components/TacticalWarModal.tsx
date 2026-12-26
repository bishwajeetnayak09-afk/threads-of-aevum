import { useState } from 'react';
import {
  actTacticalTile,
  createTacticalBattle,
  endPlayerTacticalTurn,
  getTerrainAt,
  manhattan,
} from '../game/tacticalWar';
import type { GameState, TacticalBattleState } from '../types/game';
import { Shield, Swords, Heart, X, Flag } from 'lucide-react';

interface TacticalWarModalProps {
  state: GameState;
  onClose: () => void;
  onFinishBattle: (battle: TacticalBattleState) => void;
}

const TERRAIN_LABEL = { open: '', hill: 'Hill (+20% Atk)', forest: 'Woods (Cover)', trench: 'Trench (Cover)' };
const TERRAIN_BG = {
  open: 'bg-[#1f2c33]',
  hill: 'bg-[#363226]',
  forest: 'bg-[#183024]',
  trench: 'bg-[#2a2422]',
};

export function TacticalWarModal({ state, onClose, onFinishBattle }: TacticalWarModalProps) {
  const [battle, setBattle] = useState<TacticalBattleState>(() => createTacticalBattle(state));
  const selected = battle.units.find((u) => u.id === battle.selectedUnitId && u.hp > 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#060a14]/90 p-2 sm:p-5">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-lg border border-[#c9534b]/50 bg-[#131c30] shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#c9534b]/30 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <Swords className="h-5 w-5 text-[#f09b95]" />
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-[#f7eedc]">
                Tactical Battle · vs. {battle.enemyFaction}
              </h2>
              <p className="font-mono-num text-[11px] text-[#aeb7c9]">
                Turn {battle.turn} · Phase: {battle.phase.toUpperCase()} · Flank allies for +25% DMG, Hills +20% ATK
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {battle.phase === 'player' && (
              <button
                type="button"
                onClick={() => setBattle((b) => endPlayerTacticalTurn(b))}
                className="cursor-pointer rounded bg-[#d9a441] px-3 py-1 text-xs font-semibold text-[#131926]"
              >
                End Turn
              </button>
            )}
            <button type="button" aria-label="Close tactical battle" onClick={onClose} className="cursor-pointer rounded p-1.5 text-[#aeb7c9] hover:bg-[#1e2c48]">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="aevum-scroll flex-1 overflow-y-auto p-4 space-y-4">
          <div className="grid grid-cols-6 gap-1.5">
            {Array.from({ length: battle.rows * battle.cols }).map((_, idx) => {
              const x = idx % battle.cols;
              const y = Math.floor(idx / battle.cols);
              const t = getTerrainAt(battle, x, y);
              const unit = battle.units.find((u) => u.hp > 0 && u.x === x && u.y === y);
              const isSel = selected && selected.x === x && selected.y === y;
              const canMove = selected && !selected.acted && !unit && manhattan(selected.x, selected.y, x, y) <= selected.move;
              const canAttack = selected && !selected.acted && unit && unit.side === 'enemy' && manhattan(selected.x, selected.y, x, y) <= selected.range;
              const canHeal = selected && selected.role === 'medic' && !selected.acted && unit && unit.side === 'player' && unit.id !== selected.id && manhattan(selected.x, selected.y, x, y) <= selected.range;

              return (
                <button
                  key={`${x}_${y}`}
                  type="button"
                  onClick={() => setBattle((b) => actTacticalTile(b, x, y))}
                  className={`relative flex min-h-[76px] sm:min-h-[88px] cursor-pointer flex-col justify-between rounded border p-1.5 text-left transition ${TERRAIN_BG[t]} ${
                    isSel
                      ? 'border-[#f4cf76] ring-2 ring-[#f4cf76]/60'
                      : canAttack
                        ? 'border-[#f09b95] bg-[#3d1c20]'
                        : canHeal
                          ? 'border-[#72c997] bg-[#163626]'
                          : canMove
                            ? 'border-[#8cc8e6]/60'
                            : 'border-[#d9a441]/15'
                  }`}
                >
                  <span className="text-[9px] text-[#9ea9bf]">{TERRAIN_LABEL[t]}</span>
                  {unit && (
                    <div className={`rounded px-1.5 py-1 text-[10px] ${unit.side === 'player' ? 'bg-[#193352] text-[#e1efff]' : 'bg-[#451d23] text-[#ffd4d0]'} ${unit.acted ? 'opacity-55' : ''}`}>
                      <div className="flex items-center justify-between gap-1 font-semibold truncate">
                        <span className="truncate">{unit.name}</span>
                        {unit.role === 'medic' ? <Heart className="h-2.5 w-2.5 shrink-0 text-[#8ee0ad]" /> : unit.side === 'player' ? <Shield className="h-2.5 w-2.5 shrink-0 text-[#8cc8e6]" /> : <Flag className="h-2.5 w-2.5 shrink-0 text-[#f09b95]" />}
                      </div>
                      <div className="mt-1 h-1.5 w-full overflow-hidden rounded bg-[#0c121e]">
                        <div
                          className={unit.side === 'player' ? 'h-full bg-[#72c997]' : 'h-full bg-[#e06d65]'}
                          style={{ width: `${Math.round((unit.hp / unit.maxHp) * 100)}%` }}
                        />
                      </div>
                      <div className="mt-0.5 font-mono-num text-[9px] opacity-90">{unit.hp}/{unit.maxHp} · ATK {unit.atk}</div>
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="rounded border border-[#d9a441]/20 bg-[#0e1627] p-3 space-y-1 text-xs">
              <div className="font-semibold text-[#f4cf76]">Battle Log</div>
              {battle.log.slice(0, 4).map((l, i) => (
                <div key={i} className="text-[11px] text-[#cfd6e3]">• {l}</div>
              ))}
            </div>
            <div className="flex flex-col justify-center rounded border border-[#d9a441]/20 bg-[#0e1627] p-3 gap-2">
              {battle.phase === 'victory' || battle.phase === 'defeat' ? (
                <>
                  <div className={`font-display text-base font-bold ${battle.phase === 'victory' ? 'text-[#8ee0ad]' : 'text-[#f09b95]'}`}>
                    {battle.phase === 'victory' ? 'Victory Achieved!' : 'Forced Retreat'}
                  </div>
                  <button
                    type="button"
                    onClick={() => onFinishBattle(battle)}
                    className="cursor-pointer rounded bg-[#d9a441] px-4 py-2 text-xs font-bold text-[#131926]"
                  >
                    Record Outcome & Return
                  </button>
                </>
              ) : (
                <div className="text-[11px] text-[#c7d0e0]">
                  Selected: <strong className="text-[#f4cf76]">{selected?.name ?? 'None'}</strong>
                  {selected && ` · HP ${selected.hp}/${selected.maxHp} · Range ${selected.range} · Move ${selected.move} ${selected.acted ? '(Acted)' : '(Ready)'}`}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
