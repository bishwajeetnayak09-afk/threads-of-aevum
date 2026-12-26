import { useState } from 'react';
import {
  Baby,
  Briefcase,
  Gift,
  Handshake,
  Heart,
  Home,
  MessageCircle,
  ScrollText,
  ShieldAlert,
  Users,
  X,
} from 'lucide-react';
import threadsJson from '../data/threads.json';
import { getNpcPortraitUrl } from '../game/lpcSprites';
import { canRomanceNpc, getLifeStage, HOUSE_PRICE } from '../game/rules';
import { buildDynamicNpcDialogue } from '../game/villageSim';
import type { GameState, NPCData } from '../types/game';
import { PortraitSvg } from './PortraitSvg';

interface DialogueModalProps {
  state: GameState;
  npc: NPCData;
  onClose: () => void;
  onInteract: (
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
  ) => string;
}

export function DialogueModal({ state, npc, onClose, onInteract }: DialogueModalProps) {
  const [reply, setReply] = useState(() => buildDynamicNpcDialogue(npc, state, 0));
  const threadColor = threadsJson.elements.find((e) => e.id === npc.threadElement)?.color ?? '#d9a441';
  const lpcPortrait = getNpcPortraitUrl(npc, state.npcs);
  const romanceAllowed = canRomanceNpc(state.player.age, npc.age);
  const isSpouse = npc.relationTag === 'Spouse';
  const isTaken = Boolean(npc.familyIds.partnerId && npc.familyIds.partnerId !== 'player');
  const playerMarried = state.npcs.some((n) => n.alive && n.relationTag === 'Spouse' && n.id !== npc.id);
  const hasHouse = state.player.properties.length > 0;
  const expecting = state.player.expectingChild;
  const isCompanion = state.player.companionId === npc.id;
  const hasAcceptedQuest = npc.questOffer && state.quests.some((q) => q.id === npc.questOffer!.id);

  const genderColor =
    npc.gender === 'Female'
      ? 'border-[#e887a3]/45 bg-[#331c27] text-[#ffd6e2]'
      : npc.gender === 'Male'
        ? 'border-[#8cc8e6]/45 bg-[#182a3d] text-[#c7e6ff]'
        : 'border-[#c394f5]/45 bg-[#251d3a] text-[#e6d6ff]';

  const act = (kind: Parameters<DialogueModalProps['onInteract']>[1]) => {
    setReply(onInteract(npc.id, kind));
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#060a14]/80 p-2.5 sm:p-4">
      <div className="aevum-scroll max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-lg border border-[#d9a441]/40 bg-[#131c30] p-4 sm:p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-[#d9a441]/20 pb-3 sm:pb-4">
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            {lpcPortrait ? (
              <img
                src={lpcPortrait}
                alt={npc.name}
                width={72}
                height={72}
                className="h-14 w-14 sm:h-[72px] sm:w-[72px] shrink-0 rounded-md border-2 bg-[#1b2436] object-cover shadow-md"
                style={{ imageRendering: 'pixelated', borderColor: threadColor }}
              />
            ) : (
              <PortraitSvg
                skinTone={npc.skinTone}
                hairColor={npc.hairColor}
                outfitColor={npc.outfitColor}
                race={npc.race}
                stage={npc.age < 13 ? 'child' : npc.age < 18 ? 'teen' : npc.age > 65 ? 'elder' : 'adult'}
                threadColor={threadColor}
                size={64}
                label={npc.name}
              />
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-lg sm:text-xl font-bold text-[#f7eedc] truncate">{npc.name}</h2>
                <span className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-semibold ${genderColor}`}>
                  {npc.gender}
                </span>
                {isTaken && (
                  <span className="inline-flex items-center rounded border border-[#d9a441]/40 bg-[#2a2319] px-1.5 py-0.5 text-[10px] font-medium text-[#f2cf8d]">
                    Married
                  </span>
                )}
              </div>
              <div className="text-xs text-[#d9a441]">
                {npc.title ?? npc.job} · {npc.race} · Age {npc.age} ({getLifeStage(npc.age, npc.race)})
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 font-mono-num text-[10px] sm:text-[11px] text-[#aeb7c9]">
                <span>{npc.relationTag}</span>
                <span>Bond {npc.relationship}</span>
                <span>Mood {npc.mood}</span>
                <span style={{ color: threadColor }}>
                  {npc.threadElement} {npc.threadStyle}
                </span>
              </div>
              {npc.sim && (
                <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10px] text-[#8cc8e6]">
                  <span>Now: {npc.sim.currentTask}</span>
                  <span className="font-mono-num text-[#f4cf76]">{npc.sim.gold}g</span>
                  {npc.sim.illness && <span className="text-[#f09b95] font-semibold">Sick: {npc.sim.illness}</span>}
                  {npc.sim.grievingDays > 0 && <span className="text-[#c9b3f5]">Grieving</span>}
                </div>
              )}
            </div>
          </div>
          <button
            type="button"
            aria-label="Close dialogue"
            onClick={onClose}
            className="shrink-0 cursor-pointer rounded p-1.5 text-[#aeb7c9] hover:bg-[#1e2c48] hover:text-[#f7eedc]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Speech Box */}
        <div className="mt-3 sm:mt-4 rounded-md border border-[#d9a441]/20 bg-[#0d1526] p-3 sm:p-4">
          <p className="text-xs sm:text-sm leading-relaxed text-[#f2eadb]">“{reply}”</p>
          <div className="mt-2 flex flex-col gap-0.5 sm:flex-row sm:flex-wrap sm:gap-x-4 text-[10px] sm:text-[11px] text-[#9aa5bb]">
            <span>Values: {npc.values}</span>
            <span>Traits: {npc.personality.join(', ')}</span>
          </div>
        </div>

        {/* Family / Expecting Child Notice */}
        {isSpouse && expecting && expecting.daysRemaining > 0 && (
          <div className="mt-3 rounded-md border border-[#72c997]/40 bg-[#142921] px-3 py-2 text-xs text-[#d6f7e4]">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold">Expecting a child with {expecting.spouseName}</span>
              <span className="font-mono-num text-[11px] text-[#9be3b1]">{expecting.daysRemaining}d left</span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded bg-[#0c1a15]">
              <div
                className="h-full bg-[#72c997] transition-all"
                style={{
                  width: `${Math.max(4, Math.min(100, ((expecting.daysTotal - expecting.daysRemaining) / expecting.daysTotal) * 100))}%`,
                }}
              />
            </div>
          </div>
        )}

        {/* Marriage home requirement note */}
        {romanceAllowed && npc.relationship >= 55 && !isSpouse && !hasHouse && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#d9a441]/35 bg-[#2a2216] px-3 py-2 text-[11px] text-[#f5dfb3]">
            <span>Buy a cottage ({HOUSE_PRICE}g) before proposing marriage.</span>
            {state.player.gold >= HOUSE_PRICE && (
              <button
                type="button"
                onClick={() => act('buy_house')}
                className="inline-flex cursor-pointer items-center gap-1 rounded bg-[#d9a441] px-2.5 py-1 font-semibold text-[#131926] hover:bg-[#ebb956]"
              >
                <Home className="h-3 w-3" /> Buy Home ({HOUSE_PRICE}g)
              </button>
            )}
          </div>
        )}

        {/* Actions */}
        <div className="mt-3 sm:mt-4 grid grid-cols-2 gap-1.5 sm:gap-2 sm:grid-cols-3">
          <button type="button" onClick={() => act('chat')} className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#d9a441]/25 bg-[#19253f] px-2.5 py-2 text-xs text-[#f2e8d4] hover:bg-[#243456]">
            <MessageCircle className="h-3.5 w-3.5 shrink-0 text-[#d9a441]" /> Talk
          </button>
          <button type="button" onClick={() => act('gossip')} className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#d9a441]/25 bg-[#19253f] px-2.5 py-2 text-xs text-[#f2e8d4] hover:bg-[#243456]">
            <ScrollText className="h-3.5 w-3.5 shrink-0 text-[#9bc9f5]" /> Gossip
          </button>
          <button type="button" onClick={() => act('gift')} className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#d9a441]/25 bg-[#19253f] px-2.5 py-2 text-xs text-[#f2e8d4] hover:bg-[#243456]">
            <Gift className="h-3.5 w-3.5 shrink-0 text-[#f4cf76]" /> Gift (15g)
          </button>
          <button type="button" onClick={() => act('befriend')} className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#d9a441]/25 bg-[#19253f] px-2.5 py-2 text-xs text-[#f2e8d4] hover:bg-[#243456]">
            <Handshake className="h-3.5 w-3.5 shrink-0 text-[#72c997]" /> Befriend
          </button>
          <button type="button" onClick={() => act('mentor')} className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#d9a441]/25 bg-[#19253f] px-2.5 py-2 text-xs text-[#f2e8d4] hover:bg-[#243456]">
            <Briefcase className="h-3.5 w-3.5 shrink-0 text-[#d9a441]" /> Training
          </button>
          <button type="button" onClick={() => act('probe_secret')} className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#c394f5]/30 bg-[#231d38] px-2.5 py-2 text-xs text-[#e8d9ff] hover:bg-[#31284e]">
            <Users className="h-3.5 w-3.5 shrink-0 text-[#c394f5]" /> Read Secret
          </button>
          <button type="button" onClick={() => act('recruit')} className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#d9a441]/25 bg-[#19253f] px-2.5 py-2 text-xs text-[#f2e8d4] hover:bg-[#243456]">
            <Users className="h-3.5 w-3.5 shrink-0 text-[#8cc8e6]" /> {isCompanion ? 'Dismiss Ally' : 'Recruit Ally'}
          </button>
          {npc.questOffer && !hasAcceptedQuest && (
            <button type="button" onClick={() => act('accept_quest')} className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#f4cf76]/50 bg-[#3a2f18] px-2.5 py-2 text-xs font-semibold text-[#fff1c2] hover:bg-[#4c3e20]">
              <ScrollText className="h-3.5 w-3.5 shrink-0 text-[#f4cf76]" /> Accept Quest
            </button>
          )}
          {romanceAllowed && !isSpouse && !isTaken && !playerMarried && (
            <button type="button" onClick={() => act('flirt')} className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#e0829d]/40 bg-[#331c27] px-2.5 py-2 text-xs text-[#ffd6e2] hover:bg-[#472636]">
              <Heart className="h-3.5 w-3.5 shrink-0 text-[#e887a3]" /> Court
            </button>
          )}
          {romanceAllowed && npc.relationship >= 55 && !isSpouse && !isTaken && !playerMarried && (
            <button
              type="button"
              onClick={() => act('marry')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded border px-2.5 py-2 text-xs font-semibold ${
                hasHouse
                  ? 'border-[#f4cf76]/60 bg-[#3d2d1d] text-[#ffeeb8] hover:bg-[#4f3a25]'
                  : 'border-[#d9a441]/25 bg-[#201d18] text-[#bfb295]'
              }`}
            >
              <Heart className="h-3.5 w-3.5 shrink-0 fill-current text-[#f4cf76]" /> {hasHouse ? 'Propose Marriage' : 'Marry (Need Home)'}
            </button>
          )}
          {isSpouse && (
            <>
              <button
                type="button"
                disabled={Boolean(expecting && expecting.daysRemaining > 0)}
                onClick={() => act('child')}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#72c997]/50 bg-[#1a3326] px-2.5 py-2 text-xs text-[#d6f7e4] hover:bg-[#234534] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Baby className="h-3.5 w-3.5 shrink-0 text-[#72c997]" />
                {expecting && expecting.daysRemaining > 0 ? `Waiting (${expecting.daysRemaining}d)` : 'Try for Child'}
              </button>
              <button type="button" onClick={() => act('separate')} className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#c9534b]/40 bg-[#2e1a1e] px-2.5 py-2 text-xs text-[#f5b5ad] hover:bg-[#402329]">
                Separate
              </button>
            </>
          )}
          <button type="button" onClick={() => act('rival')} className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#d9a441]/20 bg-[#1d202e] px-2.5 py-2 text-xs text-[#d9d0c0] hover:bg-[#2b2e42]">
            Challenge Rival
          </button>
          <button type="button" onClick={() => act('steal')} className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#c9534b]/35 bg-[#29171a] px-2.5 py-2 text-xs text-[#f0a59c] hover:bg-[#3b2025]">
            <ShieldAlert className="h-3.5 w-3.5 shrink-0" /> Pickpocket
          </button>
        </div>

        {/* Recent Memories */}
        {npc.memories.length > 0 && (
          <div className="mt-3 sm:mt-4 border-t border-[#d9a441]/15 pt-3">
            <div className="text-[11px] font-medium text-[#9ea9bf]">Shared Memories</div>
            <div className="mt-1 space-y-0.5 text-[11px] text-[#c7d0e0]">
              {npc.memories.slice(0, 3).map((m, i) => (
                <div key={i}>
                  Day {m.day}: {m.text}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
