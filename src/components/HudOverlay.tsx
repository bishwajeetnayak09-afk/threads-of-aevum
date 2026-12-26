import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Backpack,
  BookOpen,
  Briefcase,
  Bug,
  Coins,
  Crown,
  DoorOpen,
  Heart,
  Home,
  Map as MapIcon,
  Moon,
  Pause,
  Save,
  Sparkles,
  Swords,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { getPlayerPortraitUrl } from '../game/lpcSprites';
import { getRegionData } from '../game/state';
import type { ActiveModal, GameState } from '../types/game';
import { TutorialBanner } from './TutorialBanner';

interface HudOverlayProps {
  state: GameState;
  hint: string | null;
  onOpenModal: (modal: ActiveModal) => void;
  onPause: () => void;
  onToggleMute: () => void;
  onQuickSave: () => void;
  onRest: () => void;
  onHunt: () => void;
  onExitInterior: () => void;
  onInteractPrompt: () => void;
  onOpenProperty?: () => void;
  onVirtualMove?: (dx: number, dy: number) => void;
  onDismissTutorial?: () => void;
}

export function HudOverlay({
  state,
  hint,
  onOpenModal,
  onPause,
  onToggleMute,
  onQuickSave,
  onRest,
  onHunt,
  onExitInterior,
  onInteractPrompt,
  onOpenProperty,
  onVirtualMove,
  onDismissTutorial,
}: HudOverlayProps) {
  const { player } = state;
  const region = getRegionData(player.region);
  const hourStr = `${String(Math.floor(state.hour)).padStart(2, '0')}:00`;
  const hpPct = Math.max(0, Math.min(100, Math.round((player.health / player.maxHealth) * 100)));

  const dpadBind = (dx: number, dy: number) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      onVirtualMove?.(dx, dy);
    },
    onPointerUp: () => onVirtualMove?.(0, 0),
    onPointerLeave: () => onVirtualMove?.(0, 0),
    onPointerCancel: () => onVirtualMove?.(0, 0),
  });

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-2 sm:p-3">
      {/* Top Perimeter Clusters — stacks cleanly on narrow mobile viewports */}
      <div className="flex items-start justify-between gap-2">
        {/* Top-Left: Character & Vitality Cluster */}
        <div
          className="pointer-events-auto flex items-center gap-2 rounded-md border border-[#d9a441]/35 px-2 py-1.5 sm:gap-2.5 sm:px-2.5 shadow-lg min-w-0 max-w-[58%] sm:max-w-none"
          style={{ backgroundColor: 'rgba(13, 21, 38, 0.88)' }}
        >
          <img
            src={getPlayerPortraitUrl(player.lifeStage, player.gender, player.race)}
            alt={`${player.name} portrait`}
            width={46}
            height={46}
            className="h-9 w-9 sm:h-[46px] sm:w-[46px] shrink-0 rounded border border-[#d9a441]/50 bg-[#1a2233] object-cover"
            style={{ imageRendering: 'pixelated' }}
          />
          <div className="min-w-0 flex-1 sm:min-w-[155px]">
            <div className="flex items-baseline justify-between gap-1.5 sm:gap-3">
              <span className="truncate font-display text-xs sm:text-sm font-semibold text-[#f7eedc]">{player.name}</span>
              <span className="shrink-0 font-mono-num text-[10px] sm:text-[11px] text-[#d9a441]">
                <span className="hidden sm:inline">{player.age} · {player.lifeStage}</span>
                <span className="sm:hidden">{player.age}y</span>
              </span>
            </div>
            {/* HP bar */}
            <div className="mt-0.5 sm:mt-1 flex items-center gap-1.5 text-[9px] sm:text-[10px] text-[#cdd5e3]">
              <span className="text-[#9ca8bd]">HP</span>
              <div className="h-1.5 sm:h-2 flex-1 overflow-hidden rounded-sm bg-[#232f48]">
                <div className="h-full bg-[#c9534b]" style={{ width: `${hpPct}%` }} />
              </div>
              <span className="font-mono-num text-right shrink-0">{Math.round(player.health)}</span>
            </div>
            {/* Needs summary */}
            <div className="mt-0.5 hidden sm:flex items-center gap-2 text-[10px] text-[#aeb7c9] font-mono-num">
              <span>Full {100 - Math.round(player.hunger)}%</span>
              <span aria-hidden="true">·</span>
              <span>Energy {100 - Math.round(player.fatigue)}%</span>
              <span aria-hidden="true">·</span>
              <span>Mood {Math.round(player.happiness)}%</span>
            </div>
          </div>
        </div>

        {/* Top-Right: Region, Calendar, Gold & Utility Buttons */}
        <div className="pointer-events-auto flex flex-col items-end gap-1.5 shrink-0">
          <div
            className="flex items-center gap-2 sm:gap-3 rounded-md border border-[#d9a441]/35 px-2 py-1.5 sm:px-3.5 sm:py-2 shadow-lg"
            style={{ backgroundColor: 'rgba(13, 21, 38, 0.88)' }}
          >
            <div className="text-right">
              <div className="font-display text-[11px] sm:text-xs font-semibold text-[#f7eedc] max-w-[110px] sm:max-w-none truncate">
                {state.interior
                  ? `${state.interior.buildingName}${state.interior.kind === 'ruin' ? ` · F${state.interior.floor}` : ''}`
                  : region.name}
              </div>
              <div className="font-mono-num text-[9px] sm:text-[10px] text-[#aeb7c9]">
                <span className="hidden sm:inline">Y{state.year} · {state.season} D{((state.day - 1) % 28) + 1} · {hourStr} · {state.interior ? region.name : state.weather}</span>
                <span className="sm:hidden">Y{state.year} D{((state.day - 1) % 28) + 1} · {hourStr}</span>
              </div>
            </div>
            <div className="h-5 sm:h-6 w-px bg-[#d9a441]/25" />
            <div className="flex items-center gap-1 font-mono-num text-xs sm:text-sm font-semibold text-[#f4cf76]">
              <Coins className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              <span>{Math.round(player.gold)}</span>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              tabIndex={-1}
              aria-label={state.muted ? 'Unmute audio' : 'Mute audio'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="flex h-7 w-7 sm:h-8 sm:w-8 cursor-pointer items-center justify-center rounded-md border border-[#d9a441]/30 bg-[#0d1526]/90 text-[#e6dac3] hover:border-[#d9a441]/70"
            >
              {state.muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Quick save"
              onClick={(e) => {
                e.currentTarget.blur();
                onQuickSave();
              }}
              className="flex h-7 w-7 sm:h-8 sm:w-8 cursor-pointer items-center justify-center rounded-md border border-[#d9a441]/30 bg-[#0d1526]/90 text-[#e6dac3] hover:border-[#d9a441]/70"
            >
              <Save className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Pause game"
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              className="flex h-7 w-7 sm:h-8 sm:w-8 cursor-pointer items-center justify-center rounded-md border border-[#d9a441]/30 bg-[#0d1526]/90 text-[#e6dac3] hover:border-[#d9a441]/70"
            >
              <Pause className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Center Tutorial & Warning Banner */}
      <div className="mb-auto mt-1 flex flex-col items-center gap-1.5">
        {onDismissTutorial && <TutorialBanner state={state} onDismiss={onDismissTutorial} />}
        {(player.deathWarning || player.wantedLevel > 0 || player.life?.courtSummons || state.war?.active) && (
          <div className="mx-auto rounded border border-[#c9534b]/60 bg-[#2d1215]/90 px-3 py-1 text-[11px] sm:text-xs font-medium text-[#ffd4d0] text-center">
            {player.deathWarning ??
              (player.life?.courtSummons
                ? `Court Summons: ${player.life.courtSummons.charge} — open Life → Society`
                : player.wantedLevel > 0
                  ? `Wanted Level ${player.wantedLevel} — Guards are watching`
                  : `War Active: ${state.war?.name} — prices & taxes elevated`)}
          </div>
        )}
      </div>

      {/* Bottom Dock, Mobile Touch Controls & Proximity Prompt */}
      <div className="flex flex-col items-center gap-1.5 sm:gap-2">
        {hint && (
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onInteractPrompt();
            }}
            className="pointer-events-auto cursor-pointer rounded-md border border-[#f4cf76]/60 px-3 py-1.5 text-[11px] sm:text-xs font-medium text-[#fff4d6] shadow-md transition-colors hover:border-[#ffe599] hover:bg-[#1a2844] max-w-[92vw] truncate"
            style={{ backgroundColor: 'rgba(13, 21, 38, 0.92)' }}
          >
            {hint}
          </button>
        )}

        {/* Mobile Touch D-Pad + Action Button (hidden on desktop md+) */}
        {onVirtualMove && (
          <div className="flex w-full items-end justify-between px-1 pb-0.5 md:hidden">
            <div className="pointer-events-auto grid grid-cols-3 gap-1 select-none touch-none">
              <div />
              <button
                type="button"
                aria-label="Move up"
                {...dpadBind(0, -1)}
                className="flex h-10 w-10 items-center justify-center rounded-md border border-[#d9a441]/35 bg-[#0d1526]/75 text-[#f7eedc] active:bg-[#233252]"
              >
                <ArrowUp className="h-4 w-4" />
              </button>
              <div />
              <button
                type="button"
                aria-label="Move left"
                {...dpadBind(-1, 0)}
                className="flex h-10 w-10 items-center justify-center rounded-md border border-[#d9a441]/35 bg-[#0d1526]/75 text-[#f7eedc] active:bg-[#233252]"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Move down"
                {...dpadBind(0, 1)}
                className="flex h-10 w-10 items-center justify-center rounded-md border border-[#d9a441]/35 bg-[#0d1526]/75 text-[#f7eedc] active:bg-[#233252]"
              >
                <ArrowDown className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Move right"
                {...dpadBind(1, 0)}
                className="flex h-10 w-10 items-center justify-center rounded-md border border-[#d9a441]/35 bg-[#0d1526]/75 text-[#f7eedc] active:bg-[#233252]"
              >
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              aria-label="Interact"
              onClick={onInteractPrompt}
              className="pointer-events-auto flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#f4cf76]/70 bg-[#1a2844]/85 font-display text-sm font-bold text-[#ffeeb8] shadow-lg active:bg-[#2c3f68]"
            >
              E
            </button>
          </div>
        )}

        {/* Bottom Dock — wraps/scrolls cleanly on mobile */}
        <div
          className="pointer-events-auto flex max-w-full items-center gap-0.5 sm:gap-1 overflow-x-auto rounded-md border border-[#d9a441]/35 p-1 shadow-xl"
          style={{ backgroundColor: 'rgba(13, 21, 38, 0.92)' }}
        >
          {[
            { label: 'Map', key: 'M', icon: MapIcon, action: () => onOpenModal('map') },
            { label: 'Bag', key: 'I', icon: Backpack, action: () => onOpenModal('inventory') },
            { label: 'Career', key: 'C', icon: Briefcase, action: () => onOpenModal('career') },
            { label: 'People', key: 'R', icon: Users, action: () => onOpenModal('social') },
            { label: 'Life', key: 'L', icon: Heart, action: () => onOpenModal('life') },
            { label: 'Realm', key: 'K', icon: Crown, action: () => onOpenModal('realm') },
            { label: 'Thread', key: 'T', icon: Sparkles, action: () => onOpenModal('thread') },
            { label: 'Journal', key: 'J', icon: BookOpen, action: () => onOpenModal('journal') },
          ].map((btn) => {
            const Icon = btn.icon;
            return (
              <button
                key={btn.label}
                type="button"
                tabIndex={-1}
                aria-label={btn.label}
                onClick={(e) => {
                  e.currentTarget.blur();
                  btn.action();
                }}
                className="inline-flex cursor-pointer items-center gap-1 sm:gap-1.5 rounded px-2 py-1.5 sm:px-2.5 text-[11px] sm:text-xs font-medium text-[#e8dfd0] transition-colors hover:bg-[#1e2c48] hover:text-[#f4cf76] whitespace-nowrap shrink-0"
              >
                <Icon className="h-3.5 w-3.5 text-[#d9a441]" />
                <span className="hidden sm:inline">{btn.label}</span>
                <span className="hidden font-mono-num text-[10px] text-[#8d98ad] md:inline">{btn.key}</span>
              </button>
            );
          })}
          <div className="mx-0.5 h-5 w-px shrink-0 bg-[#d9a441]/25" />
          {onOpenProperty && (
            <button
              type="button"
              tabIndex={-1}
              aria-label="Home & Property"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenProperty();
              }}
              className="inline-flex cursor-pointer items-center gap-1 rounded px-2 py-1.5 sm:px-2.5 text-[11px] sm:text-xs font-medium text-[#f4cf76] transition-colors hover:bg-[#2a2518] whitespace-nowrap shrink-0"
            >
              <Home className="h-3.5 w-3.5 text-[#f4cf76]" />
              <span className="hidden sm:inline">Home</span>
            </button>
          )}
          {state.interior && (
            <button
              type="button"
              tabIndex={-1}
              aria-label="Exit building"
              onClick={(e) => {
                e.currentTarget.blur();
                onExitInterior();
              }}
              className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#f4cf76]/50 bg-[#2e2414] px-2 py-1.5 text-[11px] sm:text-xs font-semibold text-[#ffeeb8] transition-colors hover:bg-[#3f311b] whitespace-nowrap shrink-0"
            >
              <DoorOpen className="h-3.5 w-3.5" />
              <span>Exit</span>
            </button>
          )}
          <button
            type="button"
            tabIndex={-1}
            aria-label="Explore Wilds"
            onClick={(e) => {
              e.currentTarget.blur();
              onHunt();
            }}
            className="inline-flex cursor-pointer items-center gap-1 rounded px-2 py-1.5 sm:px-2.5 text-[11px] sm:text-xs font-medium text-[#f5b5ad] transition-colors hover:bg-[#3a1f24] whitespace-nowrap shrink-0"
          >
            <Swords className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Explore Wilds</span>
            <span className="sm:hidden">Wilds</span>
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Rest"
            onClick={(e) => {
              e.currentTarget.blur();
              onRest();
            }}
            className="inline-flex cursor-pointer items-center gap-1 rounded px-2 py-1.5 sm:px-2.5 text-[11px] sm:text-xs font-medium text-[#bcd6f5] transition-colors hover:bg-[#1d2e4a] whitespace-nowrap shrink-0"
          >
            <Moon className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Rest</span>
          </button>
          {import.meta.env.DEV && (
            <button
              type="button"
              tabIndex={-1}
              aria-label="Open debug tools"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenModal('debug');
              }}
              className="inline-flex cursor-pointer items-center gap-1 rounded px-2 py-1.5 text-xs text-[#9ea9bf] transition-colors hover:bg-[#1e2c48] hover:text-[#f4cf76] whitespace-nowrap shrink-0"
            >
              <Bug className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
