import itemsJson from '../data/items.json';
import threadsJson from '../data/threads.json';
import { getPlayerPortraitUrl } from '../game/lpcSprites';
import type { GameState, ItemData } from '../types/game';
import { Shield, Sparkles, Swords, Heart, MessageSquare, Flame, Footprints } from 'lucide-react';

interface CombatScreenProps {
  state: GameState;
  onAction: (action: 'attack' | 'thread' | 'defend' | 'item' | 'talk' | 'intimidate' | 'run', itemId?: string) => void;
  onCloseAfterCombat: () => void;
}

export function CombatScreen({ state, onAction, onCloseAfterCombat }: CombatScreenProps) {
  const combat = state.combat;
  if (!combat) return null;
  const { enemy, playerStatuses, enemyStatuses } = combat;
  const items = itemsJson as ItemData[];
  const healItem = items.find((i) => (i.kind === 'medicine' || i.kind === 'food') && (state.player.inventory[i.id] ?? 0) > 0);
  const elemColor = threadsJson.elements.find((e) => e.id === state.player.thread.element)?.color ?? '#d9a441';
  const enemyPct = Math.max(0, Math.min(100, Math.round((combat.enemyHp / combat.enemyMaxHp) * 100)));
  const playerPct = Math.max(0, Math.min(100, Math.round((state.player.health / state.player.maxHealth) * 100)));

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-between overflow-hidden bg-[#0c111e]">
      <img
        src="/src/assets/images/combat_bg_1798192799133.jpg"
        alt="Twilight battleground road beneath a cracked sky"
        referrerPolicy="no-referrer"
        className="absolute inset-0 h-full w-full object-cover opacity-80"
      />
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: 'linear-gradient(180deg, rgba(10,14,26,0.72) 0%, rgba(10,14,26,0.28) 45%, rgba(10,14,26,0.92) 100%)' }}
      />

      {/* Top Enemy Readout */}
      <div className="relative z-10 flex items-start justify-between p-5">
        <div className="rounded-md border border-[#d9a441]/35 bg-[#101829]/90 px-4 py-2.5 shadow-xl">
          <div className="flex items-center gap-2">
            <span className="font-display text-lg font-bold text-[#f7eedc]">{enemy.name}</span>
            {enemy.isBoss && <span className="text-[10px] font-semibold text-[#f4cf76]">BOSS</span>}
          </div>
          <div className="mt-0.5 text-[11px] text-[#aeb7c9]">
            Lvl {enemy.level} · {enemy.behavior} · Weak to {enemy.weakness}
          </div>
          <div className="mt-2 h-2.5 w-60 overflow-hidden rounded-sm bg-[#2a3348]">
            <div className="h-full bg-[#c9534b] transition-all duration-200" style={{ width: `${enemyPct}%` }} />
          </div>
          <div className="mt-1 flex items-center justify-between font-mono-num text-[11px] text-[#dcd6c8]">
            <span>{Math.max(0, Math.round(combat.enemyHp))} / {combat.enemyMaxHp} HP</span>
            <span>{enemyStatuses.map((s) => `${s.kind} (${s.turns})`).join(', ')}</span>
          </div>
        </div>

        <div className="rounded-md border border-[#d9a441]/30 bg-[#101829]/85 px-3 py-1.5 font-mono-num text-xs text-[#f4cf76]">
          Turn {combat.turn}
        </div>
      </div>

      {/* Center Arena Staging */}
      <div className="relative z-10 mx-auto mt-auto flex w-full max-w-4xl items-end justify-around px-6 pb-8">
        <div className="flex flex-col items-center">
          <div className="rounded-md bg-[#0d1526]/85 px-3 py-0.5 text-xs font-medium text-[#f7eedc] mb-2">
            {state.player.name} {combat.companionName ? `& ${combat.companionName}` : ''}
          </div>
          <img
            src={getPlayerPortraitUrl(state.player.lifeStage, state.player.gender, state.player.race)}
            alt={state.player.name}
            width={104}
            height={104}
            className="h-24 w-24 sm:h-[104px] sm:w-[104px] rounded-lg border-2 bg-[#1a2233] object-cover shadow-2xl"
            style={{ imageRendering: 'pixelated', borderColor: elemColor }}
          />
          <div className="mt-1 h-3 w-24 rounded-full bg-black/50 blur-[2px]" />
        </div>

        <div className="flex flex-col items-center">
          <div className="mb-2 max-w-[220px] rounded bg-[#0d1526]/75 px-2.5 py-1 text-center text-[11px] text-[#e2dfd7]">
            {enemy.description}
          </div>
          <div className="relative flex h-36 w-36 items-center justify-center">
            <svg width="136" height="128" viewBox="0 0 120 112" aria-hidden="true">
              {enemy.behavior === 'defensive' ? (
                <>
                  {/* Armored shell / construct silhouette */}
                  <ellipse cx="60" cy="70" rx="44" ry="26" fill={enemy.isBoss ? '#593326' : '#3d574c'} stroke={enemy.isBoss ? '#f4cf76' : '#89b8a1'} strokeWidth="2.5" />
                  <path d="M26 66 Q60 36 94 66" fill={enemy.isBoss ? '#7a4532' : '#537364'} stroke="#1b2420" strokeWidth="2" />
                  <path d="M40 50 L60 66 L80 50" fill="none" stroke="#1b2420" strokeWidth="2" />
                  <circle cx="24" cy="72" r="13" fill="#2c3d35" stroke="#89b8a1" strokeWidth="2" />
                  <circle cx="20" cy="69" r="3" fill="#ffd97d" />
                  <rect x="28" y="88" width="12" height="14" rx="4" fill="#2c3d35" />
                  <rect x="78" y="88" width="12" height="14" rx="4" fill="#2c3d35" />
                </>
              ) : enemy.behavior === 'status' ? (
                <>
                  {/* Luminous spirit / rift entity */}
                  <path d="M60 14 C84 26, 98 54, 86 78 C78 94, 42 94, 34 78 C22 54, 36 26, 60 14 Z" fill={enemy.isBoss ? '#4c2666' : '#343059'} stroke={enemy.isBoss ? '#f4cf76' : '#c394f5'} strokeWidth="2.5" />
                  <path d="M40 30 Q60 58 80 30" fill="none" stroke="#d8b8ff" strokeWidth="1.5" strokeOpacity="0.6" />
                  <circle cx="48" cy="52" r="4.5" fill="#fff0b8" />
                  <circle cx="72" cy="52" r="4.5" fill="#fff0b8" />
                  <path d="M52 68 L60 75 L68 68" stroke="#c394f5" strokeWidth="2.5" fill="none" />
                </>
              ) : (
                <>
                  {/* Fierce beast / hunter / boss silhouette */}
                  <path d="M22 92 L32 42 L48 56 L60 32 L72 56 L88 42 L98 92 Z" fill={enemy.isBoss ? '#5c1f2c' : '#4a3531'} stroke={enemy.isBoss ? '#f4cf76' : '#c98882'} strokeWidth="2.5" />
                  <polygon points="34,44 26,18 46,38" fill={enemy.isBoss ? '#f4cf76' : '#735049'} />
                  <polygon points="86,44 94,18 74,38" fill={enemy.isBoss ? '#f4cf76' : '#735049'} />
                  <circle cx="46" cy="64" r="4.5" fill="#ffd97d" />
                  <circle cx="74" cy="64" r="4.5" fill="#ffd97d" />
                  <path d="M44 80 L52 75 L60 80 L68 75 L76 80" stroke="#f2e8d4" strokeWidth="2.5" fill="none" />
                </>
              )}
              {enemy.isBoss && (
                <path d="M40 20 L48 8 L60 18 L72 8 L80 20" fill="#f4cf76" stroke="#131926" strokeWidth="1.5" />
              )}
            </svg>
          </div>
          <div className="-mt-2 h-3.5 w-32 rounded-full bg-black/55 blur-[2px]" />
        </div>
      </div>

      {/* Bottom Action Console & Log */}
      <div className="relative z-10 mx-auto w-full max-w-5xl p-4">
        <div className="grid grid-cols-1 gap-3 rounded-lg border border-[#d9a441]/40 bg-[#101829]/95 p-4 shadow-2xl md:grid-cols-12">
          {/* Player Bar & Actions */}
          <div className="space-y-3 md:col-span-7">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#f7eedc]">
                {state.player.name} · HP <span className="font-mono-num">{Math.round(state.player.health)}/{state.player.maxHealth}</span>
              </span>
              <span className="text-[11px] text-[#c9d2e2]">
                {playerStatuses.map((s) => `${s.kind} (${s.turns})`).join(' · ') || 'Ready'}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-sm bg-[#253047]">
              <div className="h-full bg-[#62b578] transition-all duration-200" style={{ width: `${playerPct}%` }} />
            </div>

            {combat.outcome ? (
              <div className="flex items-center justify-between gap-3 pt-1">
                <div className="font-display text-base font-bold text-[#f4cf76]">
                  {combat.outcome === 'victory' && 'Victory!'}
                  {combat.outcome === 'spared' && 'Conflict Resolved Peacefully'}
                  {combat.outcome === 'fled' && 'Escaped Safely'}
                  {combat.outcome === 'defeat' && 'Defeated'}
                </div>
                <button
                  type="button"
                  onClick={onCloseAfterCombat}
                  className="cursor-pointer rounded-md bg-[#d9a441] px-5 py-2 text-xs font-semibold text-[#131926] hover:bg-[#e8b959]"
                >
                  Return to World
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <button
                  type="button"
                  onClick={() => onAction('attack')}
                  className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded border border-[#d9a441]/40 bg-[#1d2b45] px-3 py-2 text-xs font-semibold text-[#f7eedc] hover:bg-[#2a3c5f]"
                >
                  <Swords className="h-3.5 w-3.5 text-[#f4cf76]" /> Attack
                </button>
                <button
                  type="button"
                  onClick={() => onAction('thread')}
                  className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded border border-[#c394f5]/50 bg-[#2a2140] px-3 py-2 text-xs font-semibold text-[#f3e8ff] hover:bg-[#3a2c57]"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#c394f5]" /> {state.player.thread.style}
                </button>
                <button
                  type="button"
                  onClick={() => onAction('defend')}
                  className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded border border-[#6ca6c1]/40 bg-[#182c3a] px-3 py-2 text-xs font-semibold text-[#dceef7] hover:bg-[#223c4e]"
                >
                  <Shield className="h-3.5 w-3.5 text-[#8cc8e6]" /> Defend
                </button>
                <button
                  type="button"
                  disabled={!healItem}
                  onClick={() => healItem && onAction('item', healItem.id)}
                  className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded border px-3 py-2 text-xs font-semibold ${
                    healItem
                      ? 'border-[#62b578]/40 bg-[#193326] text-[#d6f5df] hover:bg-[#224534]'
                      : 'cursor-not-allowed border-[#343f54] bg-[#161e2e] text-[#6d778c]'
                  }`}
                >
                  <Heart className="h-3.5 w-3.5" /> {healItem ? healItem.name.split(' ')[0] : 'No Item'}
                </button>
                <button
                  type="button"
                  onClick={() => onAction('talk')}
                  className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded border border-[#d9a441]/25 bg-[#152036] px-3 py-2 text-xs text-[#e6dac3] hover:bg-[#20304f]"
                >
                  <MessageSquare className="h-3.5 w-3.5 text-[#d9a441]" /> Talk
                </button>
                <button
                  type="button"
                  onClick={() => onAction('intimidate')}
                  className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded border border-[#d9a441]/25 bg-[#152036] px-3 py-2 text-xs text-[#e6dac3] hover:bg-[#20304f]"
                >
                  <Flame className="h-3.5 w-3.5 text-[#e88a3c]" /> Intimidate
                </button>
                <button
                  type="button"
                  onClick={() => onAction('run')}
                  className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded border border-[#c9534b]/40 bg-[#2c1a1f] px-3 py-2 text-xs text-[#f5b5ad] hover:bg-[#3d2329] sm:col-span-2"
                >
                  <Footprints className="h-3.5 w-3.5" /> Run
                </button>
              </div>
            )}
          </div>

          {/* Combat Log */}
          <div className="aevum-scroll max-h-32 overflow-y-auto rounded border border-[#d9a441]/15 bg-[#0b1120] p-2.5 text-xs text-[#cfd6e3] md:col-span-5">
            {combat.log.map((line, idx) => (
              <div key={idx} className={`mb-1 ${idx === 0 ? 'font-medium text-[#f7eedc]' : 'text-[#9ea9bf]'}`}>
                {line}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
