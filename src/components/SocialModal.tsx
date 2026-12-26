import { useMemo, useState } from 'react';
import regionsJson from '../data/regions.json';
import {
  computeCompatibility,
  ensureNpcBonding,
  HELP_LABELS,
  REACTION_STYLE_LABELS,
  type GratitudeActionResult,
} from '../game/gratitudeBonding';
import { getNpcPortraitUrl } from '../game/lpcSprites';
import { canRomanceNpc, getLifeStage, HOUSE_PRICE } from '../game/rules';
import { getRegionData } from '../game/state';
import { shortNpcName } from '../game/villageSim';
import type { GameState, HelpKind, NPCData, RegionData } from '../types/game';
import { PortraitSvg } from './PortraitSvg';
import {
  Coins,
  Heart,
  HeartHandshake,
  Home,
  MessageSquare,
  Search,
  Shield,
  Sparkles,
  Stethoscope,
  Users,
  Utensils,
  Wrench,
  X,
} from 'lucide-react';

interface SocialModalProps {
  state: GameState;
  onClose: () => void;
  onTalkNpc: (npc: NPCData) => void;
  onBuyProperty?: () => void;
  onHelpNpc?: (
    npcId: string,
    kind: HelpKind,
    level: 'modest' | 'sacrifice',
    ulteriorMotive: boolean,
  ) => GratitudeActionResult;
  onClaimFavor?: (npcId: string, favor: 'return_favor' | 'defend_name' | 'share_info') => GratitudeActionResult;
  onRespondRomance?: (npcId: string, choice: 'accept' | 'decline' | 'stay_friends') => GratitudeActionResult;
}

const HELP_BUTTONS: Array<{ kind: HelpKind; label: string; costHint: string; sacHint: string }> = [
  { kind: 'money', label: 'Money', costHint: '15g', sacHint: '45g+' },
  { kind: 'food', label: 'Food', costHint: 'Food/8g', sacHint: '3 Food/24g' },
  { kind: 'healing', label: 'Healing', costHint: 'Salve/14g', sacHint: '-12 HP' },
  { kind: 'work', label: 'Work', costHint: '+14 Fat', sacHint: '+28 Fat/+2h' },
  { kind: 'rescue', label: 'Rescue', costHint: '-12 HP', sacHint: '-22 HP' },
  { kind: 'listening', label: 'Listen', costHint: '+6 Fat', sacHint: '+14 Fat/+1h' },
];

function renderHelpIcon(kind: HelpKind) {
  switch (kind) {
    case 'money':
      return <Coins className="h-3 w-3 shrink-0" />;
    case 'food':
      return <Utensils className="h-3 w-3 shrink-0" />;
    case 'healing':
      return <Stethoscope className="h-3 w-3 shrink-0" />;
    case 'work':
      return <Wrench className="h-3 w-3 shrink-0" />;
    case 'rescue':
      return <Shield className="h-3 w-3 shrink-0" />;
    case 'listening':
      return <MessageSquare className="h-3 w-3 shrink-0" />;
  }
}

export function SocialModal({
  state,
  onClose,
  onTalkNpc,
  onBuyProperty,
  onHelpNpc,
  onClaimFavor,
  onRespondRomance,
}: SocialModalProps) {
  const [tab, setTab] = useState<'people' | 'family' | 'gossip'>('people');
  const [regionFilter, setRegionFilter] = useState<string>(state.player.region);
  const [query, setQuery] = useState('');
  const [selectedNpcId, setSelectedNpcId] = useState<string | null>(null);
  const [helpLevel, setHelpLevel] = useState<'modest' | 'sacrifice'>('modest');
  const [ulteriorIntent, setUlteriorIntent] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const regions = regionsJson as RegionData[];

  const sorted = useMemo(() => {
    const filtered = state.npcs.filter((n) => {
      if (!n.alive) return false;
      if (regionFilter !== 'all' && n.region !== regionFilter) return false;
      if (query.trim() && !`${n.name} ${n.job} ${n.race} ${n.gender}`.toLowerCase().includes(query.toLowerCase())) return false;
      return true;
    });
    return [...filtered].sort((a, b) => Number(b.isMajor) - Number(a.isMajor) || b.relationship - a.relationship);
  }, [state.npcs, regionFilter, query]);

  const activeNpc = useMemo(() => {
    if (selectedNpcId) {
      const found = state.npcs.find((n) => n.id === selectedNpcId && n.alive);
      if (found) return found;
    }
    return sorted[0] ?? null;
  }, [selectedNpcId, sorted, state.npcs]);

  const activeBonding = activeNpc ? ensureNpcBonding(activeNpc, state.seed, state.day, state.year) : null;
  const activeCompat = activeNpc ? computeCompatibility(state, activeNpc) : 0;
  const expecting = state.player.expectingChild;

  const triggerAction = (res: GratitudeActionResult | undefined) => {
    if (!res) return;
    setFeedback({ ok: res.ok, text: res.message });
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#060a14]/85 p-2 sm:p-5">
      <div className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-lg border border-[#d9a441]/40 bg-[#131c30] shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#d9a441]/25 px-3.5 py-2.5 sm:px-5 sm:py-3">
          <div className="flex items-center gap-2.5">
            <Users className="h-5 w-5 text-[#d9a441]" />
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-[#f7eedc]">People, Gratitude & Lineage</h2>
              <p className="font-mono-num text-[10px] sm:text-[11px] text-[#aeb7c9]">
                {state.npcs.filter((n) => n.alive).length} living · {state.npcs.filter((n) => n.isMajor).length} major · Gold {Math.round(state.player.gold)}g
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-0.5 rounded border border-[#d9a441]/25 bg-[#0e1627] p-0.5 text-[11px] sm:text-xs">
              <button type="button" onClick={() => setTab('people')} className={`cursor-pointer rounded px-2 py-1 ${tab === 'people' ? 'bg-[#d9a441] font-semibold text-[#131926]' : 'text-[#dcd4c4]'}`}>
                Directory
              </button>
              <button type="button" onClick={() => setTab('family')} className={`cursor-pointer rounded px-2 py-1 ${tab === 'family' ? 'bg-[#d9a441] font-semibold text-[#131926]' : 'text-[#dcd4c4]'}`}>
                Family
              </button>
              <button type="button" onClick={() => setTab('gossip')} className={`cursor-pointer rounded px-2 py-1 ${tab === 'gossip' ? 'bg-[#d9a441] font-semibold text-[#131926]' : 'text-[#dcd4c4]'}`}>
                Gossip
              </button>
            </div>
            <button type="button" aria-label="Close people" onClick={onClose} className="cursor-pointer rounded p-1.5 text-[#aeb7c9] hover:bg-[#1e2c48]">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="aevum-scroll flex-1 overflow-y-auto p-3 sm:p-5">
          {tab === 'people' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[160px]">
                  <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#8fa0b8]" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search name, gender, job, or race..."
                    className="w-full rounded border border-[#d9a441]/25 bg-[#0d1526] py-1.5 pl-8 pr-3 text-xs text-[#f7eedc] focus:border-[#d9a441] focus:outline-none"
                  />
                </div>
                <select
                  aria-label="Filter by region"
                  value={regionFilter}
                  onChange={(e) => setRegionFilter(e.target.value)}
                  className="rounded border border-[#d9a441]/25 bg-[#0d1526] px-2.5 py-1.5 text-xs text-[#f7eedc]"
                >
                  <option value="all">All 8 Regions ({state.npcs.filter((n) => n.alive).length})</option>
                  {regions.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} ({state.npcs.filter((n) => n.alive && n.region === r.id).length})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                {/* Resident List */}
                <div className="space-y-2 lg:col-span-5 lg:max-h-[66vh] lg:overflow-y-auto aevum-scroll pr-1">
                  {sorted.slice(0, 60).map((npc) => {
                    const lpc = getNpcPortraitUrl(npc, state.npcs);
                    const b = npc.bonding;
                    const isSelected = activeNpc?.id === npc.id;
                    const genderCls =
                      npc.gender === 'Female'
                        ? 'text-[#f2a7be]'
                        : npc.gender === 'Male'
                          ? 'text-[#9bc9f5]'
                          : 'text-[#c9b3f5]';
                    return (
                      <button
                        key={npc.id}
                        type="button"
                        onClick={() => {
                          setSelectedNpcId(npc.id);
                          setFeedback(null);
                        }}
                        className={`flex w-full cursor-pointer items-center gap-3 rounded-md border p-2.5 text-left transition-colors ${
                          isSelected
                            ? 'border-[#f4cf76] bg-[#213052]'
                            : npc.isMajor
                              ? 'border-[#d9a441]/40 bg-[#19233a] hover:bg-[#22304f]'
                              : 'border-[#d9a441]/15 bg-[#0e1627] hover:border-[#d9a441]/40'
                        }`}
                      >
                        {lpc ? (
                          <img
                            src={lpc}
                            alt={npc.name}
                            width={42}
                            height={42}
                            className="h-10 w-10 shrink-0 rounded border border-[#d9a441]/40 bg-[#1a2233] object-cover"
                            style={{ imageRendering: 'pixelated' }}
                          />
                        ) : (
                          <PortraitSvg
                            skinTone={npc.skinTone}
                            hairColor={npc.hairColor}
                            outfitColor={npc.outfitColor}
                            race={npc.race}
                            stage={npc.age > 65 ? 'elder' : npc.age < 18 ? 'teen' : 'adult'}
                            size={40}
                            label={npc.name}
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-xs font-semibold text-[#f7eedc]">{npc.name}</span>
                            <span className={`shrink-0 text-[10px] font-medium ${genderCls}`}>{npc.gender}</span>
                          </div>
                          <div className="truncate text-[10px] text-[#d9a441]">
                            {npc.job} · {npc.race} · {getRegionData(npc.region).name}
                          </div>
                          <div className="font-mono-num text-[10px] text-[#9ea9bf]">
                            {npc.relationTag} · Bond {npc.relationship} · Trust {npc.trust}
                            {b && b.gratitude > 0 ? ` · Grat ${b.gratitude}` : ''}
                            {b && (b.romanceStage === 'hint' || b.romanceStage === 'letter' || b.romanceStage === 'confessed') ? ' · ♥' : ''}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                  {sorted.length > 60 && (
                    <p className="text-center text-[11px] text-[#8fa0b8]">
                      Showing first 60 of {sorted.length} residents. Narrow search to inspect others.
                    </p>
                  )}
                </div>

                {/* Selected Resident Gratitude, Bonding & Full History Inspector */}
                <div className="lg:col-span-7">
                  {activeNpc && activeBonding ? (
                    <div className="space-y-3.5 rounded-lg border border-[#d9a441]/30 bg-[#0e1627] p-3.5 sm:p-4">
                      {/* Header */}
                      <div className="flex flex-wrap sm:flex-nowrap items-start justify-between gap-3 border-b border-[#d9a441]/20 pb-3">
                        <div className="flex min-w-0 items-center gap-3">
                          {getNpcPortraitUrl(activeNpc, state.npcs) ? (
                            <img
                              src={getNpcPortraitUrl(activeNpc, state.npcs)!}
                              alt={activeNpc.name}
                              width={52}
                              height={52}
                              className="h-13 w-13 rounded border border-[#d9a441]/50 bg-[#1a2233] object-cover"
                              style={{ imageRendering: 'pixelated' }}
                            />
                          ) : (
                            <PortraitSvg
                              skinTone={activeNpc.skinTone}
                              hairColor={activeNpc.hairColor}
                              outfitColor={activeNpc.outfitColor}
                              race={activeNpc.race}
                              stage={activeNpc.age > 65 ? 'elder' : activeNpc.age < 18 ? 'teen' : 'adult'}
                              size={52}
                              label={activeNpc.name}
                            />
                          )}
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="font-display text-base font-bold text-[#f7eedc]">{activeNpc.name}</h3>
                              <span className="rounded bg-[#1a2640] px-1.5 py-0.5 text-[10px] text-[#9bc9f5]">{activeNpc.gender}</span>
                              <span className="rounded bg-[#222f4b] px-1.5 py-0.5 text-[10px] text-[#f4cf76]">
                                {REACTION_STYLE_LABELS[activeBonding.reactionStyle]}
                              </span>
                            </div>
                            <p className="text-[11px] text-[#d9a441]">
                              {activeNpc.job} · {activeNpc.race} · Age {activeNpc.age} ({getLifeStage(activeNpc.age, activeNpc.race)})
                            </p>
                            <p className="text-[10px] text-[#9ea9bf]">
                              Values: {activeNpc.values} · Traits: {activeNpc.personality.join(', ')}
                              {activeNpc.age >= 18
                                ? ` · Attracted to: ${activeBonding.orientation === 'any' ? 'Anyone' : activeBonding.orientation === 'women' ? 'Women' : 'Men'} · Compat ${activeCompat}%`
                                : ''}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onTalkNpc(activeNpc)}
                          className="shrink-0 cursor-pointer rounded bg-[#d9a441] px-3 py-1.5 text-xs font-semibold text-[#131926] hover:bg-[#ebb956]"
                        >
                          Open Dialogue
                        </button>
                      </div>

                      {/* Meters */}
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 font-mono-num text-[11px]">
                        <div className="rounded border border-[#d9a441]/20 bg-[#131d33] p-2">
                          <div className="text-[#8fa0b8]">Bond</div>
                          <div className="text-sm font-bold text-[#f4cf76]">{activeNpc.relationship}</div>
                        </div>
                        <div className="rounded border border-[#d9a441]/20 bg-[#131d33] p-2">
                          <div className="text-[#8fa0b8]">Trust</div>
                          <div className="text-sm font-bold text-[#89d6c0]">{activeNpc.trust}</div>
                        </div>
                        <div className="rounded border border-[#d9a441]/20 bg-[#131d33] p-2">
                          <div className="text-[#8fa0b8]">Gratitude</div>
                          <div className="text-sm font-bold text-[#86c5f4]">{activeBonding.gratitude}</div>
                        </div>
                        <div className="rounded border border-[#d9a441]/20 bg-[#131d33] p-2">
                          <div className="text-[#8fa0b8]">Spark</div>
                          <div className="text-sm font-bold text-[#f29eb9]">
                            {canRomanceNpc(state.player.age, activeNpc.age) ? activeBonding.romanticSpark : 'Adult only'}
                          </div>
                        </div>
                      </div>

                      {feedback && (
                        <div
                          className={`rounded border px-3 py-2 text-xs ${
                            feedback.ok
                              ? 'border-[#72c997]/40 bg-[#142921] text-[#d6f7e4]'
                              : 'border-[#e07b7b]/40 bg-[#2d171c] text-[#f9d2d2]'
                          }`}
                        >
                          {feedback.text}
                        </div>
                      )}

                      {/* Gratitude to Love Prompt Card */}
                      {canRomanceNpc(state.player.age, activeNpc.age) &&
                        (activeBonding.romanceStage === 'hint' ||
                          activeBonding.romanceStage === 'letter' ||
                          activeBonding.romanceStage === 'confessed') && (
                          <div className="rounded-md border border-[#f29eb9]/45 bg-[#291928] p-3 text-xs">
                            <div className="mb-1 flex items-center gap-1.5 font-semibold text-[#f7b8cc]">
                              <Heart className="h-3.5 w-3.5" />
                              {activeBonding.romanceStage === 'hint'
                                ? `${activeNpc.name} has been lingering closer and dropping warm hints...`
                                : activeBonding.romanceStage === 'letter'
                                  ? `${activeNpc.name} sent a heartfelt letter confessing affection.`
                                  : `${activeNpc.name} gathered courage and confessed deep feelings for you!`}
                            </div>
                            <div className="mt-2 flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => triggerAction(onRespondRomance?.(activeNpc.id, 'accept'))}
                                className="cursor-pointer rounded bg-[#d96c8f] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#e57d9f]"
                              >
                                Accept Feelings
                              </button>
                              <button
                                type="button"
                                onClick={() => triggerAction(onRespondRomance?.(activeNpc.id, 'stay_friends'))}
                                className="cursor-pointer rounded border border-[#f4cf76]/40 bg-[#1a243b] px-2.5 py-1 text-[11px] text-[#f4cf76] hover:bg-[#233150]"
                              >
                                Stay Friends
                              </button>
                              <button
                                type="button"
                                onClick={() => triggerAction(onRespondRomance?.(activeNpc.id, 'decline'))}
                                className="cursor-pointer rounded border border-[#9ea9bf]/30 bg-[#141c2e] px-2.5 py-1 text-[11px] text-[#c7d0e0] hover:bg-[#1d2740]"
                              >
                                Decline Kindly
                              </button>
                            </div>
                          </div>
                        )}

                      {/* Offer Help Section */}
                      <div className="rounded-md border border-[#d9a441]/25 bg-[#131c30] p-3">
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                          <span className="flex items-center gap-1.5 text-xs font-semibold text-[#f4cf76]">
                            <HeartHandshake className="h-3.5 w-3.5" /> Help {shortNpcName(activeNpc.name)}
                          </span>
                          <div className="flex flex-wrap items-center gap-2 text-[10px]">
                            <div className="flex rounded border border-[#d9a441]/30 bg-[#0d1526] p-0.5">
                              <button
                                type="button"
                                onClick={() => setHelpLevel('modest')}
                                className={`cursor-pointer rounded px-2 py-0.5 ${helpLevel === 'modest' ? 'bg-[#d9a441] font-semibold text-[#131926]' : 'text-[#aeb7c9]'}`}
                              >
                                Standard
                              </button>
                              <button
                                type="button"
                                onClick={() => setHelpLevel('sacrifice')}
                                className={`cursor-pointer rounded px-2 py-0.5 ${helpLevel === 'sacrifice' ? 'bg-[#d9a441] font-semibold text-[#131926]' : 'text-[#aeb7c9]'}`}
                              >
                                Big Sacrifice
                              </button>
                            </div>
                            <label className="flex cursor-pointer items-center gap-1 text-[#cbd4e6]">
                              <input
                                type="checkbox"
                                checked={ulteriorIntent}
                                onChange={(e) => setUlteriorIntent(e.target.checked)}
                                className="accent-[#d9a441]"
                              />
                              Flatter to win affection
                            </label>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                          {HELP_BUTTONS.map((btn) => (
                            <button
                              key={btn.kind}
                              type="button"
                              title={HELP_LABELS[btn.kind]}
                              onClick={() => triggerAction(onHelpNpc?.(activeNpc.id, btn.kind, helpLevel, ulteriorIntent))}
                              className="flex cursor-pointer items-center justify-between gap-1.5 rounded border border-[#d9a441]/25 bg-[#0e1627] px-2.5 py-1.5 text-[11px] text-[#f7eedc] hover:border-[#d9a441] hover:bg-[#1a2845]"
                            >
                              <span className="flex items-center gap-1.5 font-medium">
                                {renderHelpIcon(btn.kind)}
                                {btn.label}
                              </span>
                              <span className="font-mono-num text-[9px] text-[#aeb7c9]">
                                {helpLevel === 'sacrifice' ? btn.sacHint : btn.costHint}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Grateful Favors & Discounts */}
                      <div className="rounded-md border border-[#89d6c0]/25 bg-[#111c2d] p-3">
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="flex items-center gap-1.5 font-semibold text-[#89d6c0]">
                            <Sparkles className="h-3.5 w-3.5" /> Grateful Favors & Perks
                          </span>
                          <span className="font-mono-num text-[10px] text-[#aeb7c9]">
                            {activeBonding.discountPercent > 0
                              ? `Active Discount: -${activeBonding.discountPercent}% in ${getRegionData(activeNpc.region).name} · `
                              : ''}
                            {activeBonding.favorReady && activeBonding.gratitude >= 30
                              ? 'Favor Ready'
                              : 'Favors at 30 · Rescue at 40'}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            disabled={!activeBonding.favorReady || activeBonding.gratitude < 30}
                            onClick={() => triggerAction(onClaimFavor?.(activeNpc.id, 'return_favor'))}
                            className="cursor-pointer rounded border border-[#89d6c0]/35 bg-[#142538] px-2.5 py-1 text-[11px] text-[#d6f7e4] hover:bg-[#1c324a] disabled:cursor-not-allowed disabled:opacity-45"
                          >
                            Return Favor (+Gold)
                          </button>
                          <button
                            type="button"
                            disabled={!activeBonding.favorReady || activeBonding.gratitude < 30}
                            onClick={() => triggerAction(onClaimFavor?.(activeNpc.id, 'defend_name'))}
                            className="cursor-pointer rounded border border-[#89d6c0]/35 bg-[#142538] px-2.5 py-1 text-[11px] text-[#d6f7e4] hover:bg-[#1c324a] disabled:cursor-not-allowed disabled:opacity-45"
                          >
                            Defend My Name (+Rep)
                          </button>
                          <button
                            type="button"
                            disabled={!activeBonding.favorReady || activeBonding.gratitude < 30}
                            onClick={() => triggerAction(onClaimFavor?.(activeNpc.id, 'share_info'))}
                            className="cursor-pointer rounded border border-[#89d6c0]/35 bg-[#142538] px-2.5 py-1 text-[11px] text-[#d6f7e4] hover:bg-[#1c324a] disabled:cursor-not-allowed disabled:opacity-45"
                          >
                            Share Info (Intel)
                          </button>
                        </div>
                      </div>

                      {/* Relationship History Timeline */}
                      <div>
                        <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-[#f7eedc]">
                          <span>Relationship History ({activeBonding.history.length})</span>
                          {activeBonding.familyInformed && (
                            <span className="text-[10px] font-normal text-[#89d6c0]">Family informed of your deeds</span>
                          )}
                        </div>
                        <div className="aevum-scroll max-h-48 space-y-1.5 overflow-y-auto pr-1">
                          {activeBonding.history.map((h, idx) => (
                            <div key={idx} className="rounded border border-[#d9a441]/15 bg-[#131c30] px-2.5 py-2 text-[11px]">
                              <div className="flex flex-wrap items-center justify-between gap-1">
                                <span className="font-semibold text-[#f4cf76]">{h.action}</span>
                                <div className="flex flex-wrap items-center gap-1.5 font-mono-num text-[10px]">
                                  {h.bondDelta !== 0 && (
                                    <span className={h.bondDelta > 0 ? 'text-[#89d6c0]' : 'text-[#e88b8b]'}>
                                      Bond {h.bondDelta > 0 ? `+${h.bondDelta}` : h.bondDelta}
                                    </span>
                                  )}
                                  {h.trustDelta !== 0 && (
                                    <span className={h.trustDelta > 0 ? 'text-[#86c5f4]' : 'text-[#e88b8b]'}>
                                      Trust {h.trustDelta > 0 ? `+${h.trustDelta}` : h.trustDelta}
                                    </span>
                                  )}
                                  {h.gratitudeDelta !== 0 && (
                                    <span className={h.gratitudeDelta > 0 ? 'text-[#f4cf76]' : 'text-[#aeb7c9]'}>
                                      Grat {h.gratitudeDelta > 0 ? `+${h.gratitudeDelta}` : h.gratitudeDelta}
                                    </span>
                                  )}
                                  {h.romanceDelta !== 0 && (
                                    <span className={h.romanceDelta > 0 ? 'text-[#f29eb9]' : 'text-[#e88b8b]'}>
                                      Spark {h.romanceDelta > 0 ? `+${h.romanceDelta}` : h.romanceDelta}
                                    </span>
                                  )}
                                  <span className="text-[#7c8aa3]">
                                    Y{h.year} D{h.day}
                                  </span>
                                </div>
                              </div>
                              <p className="mt-0.5 text-[#dcd4c4]">{h.reaction}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-lg border border-[#d9a441]/25 bg-[#0e1627] p-6 text-center text-xs text-[#9ea9bf]">
                      Select any resident from the directory to view your shared history and offer help.
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {tab === 'family' && (
            <div className="space-y-4">
              <div className="rounded-md border border-[#d9a441]/25 bg-[#0e1627] p-4 sm:p-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[#aeb7c9]">
                  <span>Generation {state.player.generation} Lineage · {state.familyTree.length} recorded members</span>
                  <div className="flex items-center gap-2">
                    <span>Homes owned: {state.player.properties.length}</span>
                    {onBuyProperty && (
                      <button
                        type="button"
                        disabled={state.player.gold < HOUSE_PRICE}
                        onClick={onBuyProperty}
                        className="inline-flex cursor-pointer items-center gap-1 rounded bg-[#d9a441] px-2.5 py-1 text-[11px] font-semibold text-[#131926] hover:bg-[#ebb956] disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        <Home className="h-3 w-3" /> Buy Cottage ({HOUSE_PRICE}g)
                      </button>
                    )}
                  </div>
                </div>

                {expecting && expecting.daysRemaining > 0 && (
                  <div className="mb-4 rounded-md border border-[#72c997]/40 bg-[#142921] px-3 py-2.5 text-xs text-[#d6f7e4]">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">Expecting a child with {expecting.spouseName}</span>
                      <span className="font-mono-num">{expecting.daysRemaining} days remaining</span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded bg-[#0c1a15]">
                      <div
                        className="h-full bg-[#72c997]"
                        style={{
                          width: `${Math.max(4, Math.min(100, ((expecting.daysTotal - expecting.daysRemaining) / expecting.daysTotal) * 100))}%`,
                        }}
                      />
                    </div>
                  </div>
                )}

                {/* Tiered Visual Family Tree */}
                <div className="flex flex-col items-center gap-6">
                  {/* Parents */}
                  <div className="flex flex-wrap justify-center gap-4">
                    {state.familyTree.filter((m) => m.relation === 'Parent').map((m) => (
                      <div key={m.id} className="w-40 sm:w-44 rounded border border-[#d9a441]/30 bg-[#162038] p-3 text-center text-xs">
                        <div className="text-[10px] text-[#9ea9bf]">Parent</div>
                        <div className="font-semibold text-[#f7eedc]">{m.name}</div>
                        <div className="text-[10px] text-[#d9a441]">{m.thread}</div>
                        <div className="font-mono-num text-[10px] text-[#8fa0b8]">Age {m.age} · {m.alive ? 'Living' : 'Passed'}</div>
                      </div>
                    ))}
                  </div>

                  <div className="h-6 w-px bg-[#d9a441]/40" />

                  {/* Player & Spouse */}
                  <div className="flex flex-wrap justify-center gap-4">
                    {state.familyTree.filter((m) => m.relation === 'Player' || m.relation === 'Spouse').map((m) => (
                      <div
                        key={m.id}
                        className={`w-44 sm:w-48 rounded border p-3 text-center text-xs ${
                          m.relation === 'Player' ? 'border-[#f4cf76] bg-[#212e4d]' : 'border-[#e887a3]/50 bg-[#2b1d2e]'
                        }`}
                      >
                        <div className="text-[10px] text-[#f4cf76]">{m.relation}</div>
                        <div className="font-display text-sm font-semibold text-[#f7eedc]">{m.name}</div>
                        <div className="text-[10px] text-[#c394f5]">{m.thread}</div>
                        <div className="font-mono-num text-[10px] text-[#aeb7c9]">Age {m.age} · {m.career}</div>
                      </div>
                    ))}
                  </div>

                  <div className="h-6 w-px bg-[#d9a441]/40" />

                  {/* Children / Heirs */}
                  <div className="flex flex-wrap justify-center gap-4">
                    {state.familyTree.filter((m) => m.relation === 'Child' || m.relation === 'Heir').length === 0 ? (
                      <div className="rounded border border-dashed border-[#d9a441]/25 px-5 py-3 text-xs text-[#9ea9bf] text-center">
                        No children yet. Buy a home, marry an adult resident, and wait 84 days (3 seasons) after trying for a child.
                      </div>
                    ) : (
                      state.familyTree.filter((m) => m.relation === 'Child' || m.relation === 'Heir').map((m) => (
                        <div key={m.id} className="w-40 sm:w-44 rounded border border-[#72c997]/40 bg-[#182e25] p-3 text-center text-xs">
                          <div className="text-[10px] text-[#8ee0ad]">Child / Heir</div>
                          <div className="font-semibold text-[#f7eedc]">{m.name}</div>
                          <div className="text-[10px] text-[#c394f5]">{m.thread}</div>
                          <div className="font-mono-num text-[10px] text-[#aeb7c9]">Age {m.age} · {m.traits.join(', ')}</div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'gossip' && (
            <div className="space-y-2.5">
              {state.gossipFeed.map((line, i) => (
                <div key={i} className="rounded-md border border-[#d9a441]/20 bg-[#0e1627] px-4 py-3 text-xs text-[#dcd4c4]">
                  “{line}”
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
