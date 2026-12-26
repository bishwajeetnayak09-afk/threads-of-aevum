import { useRef, useState } from 'react';
import storyJson from '../data/story.json';
import { buildLegacyReport } from '../game/humanLife';
import {
  buildPublicLifeStoryCard,
  formatLifeStoryShareText,
  renderLifeStoryCardToCanvas,
} from '../game/lifeCard';
import type { GameState } from '../types/game';
import { Check, Copy, Crown, Download, RotateCcw, Share2, Users } from 'lucide-react';

interface OutcomeModalProps {
  state: GameState;
  onContinueAsHeir: () => void;
  onNewGame: () => void;
}

export function OutcomeModal({ state, onContinueAsHeir, onNewGame }: OutcomeModalProps) {
  const endingKey = state.story.ending;
  const ending = endingKey ? storyJson.endings[endingKey] : null;
  const livingHeir = state.familyTree.find((m) => m.relation === 'Child' && m.alive);
  const legacy = buildLegacyReport(state);
  const shareCard = buildPublicLifeStoryCard(state);
  const shareText = formatLifeStoryShareText(shareCard);

  const [shareOpen, setShareOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const handleDownloadPng = () => {
    const canvas = canvasRef.current ?? document.createElement('canvas');
    renderLifeStoryCardToCanvas(canvas, shareCard);
    const dataUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    const safeSlug = shareCard.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'traveler';
    a.href = dataUrl;
    a.download = `aevum-life-${safeSlug}-gen${shareCard.generation}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setShareOpen(true);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#060a14]/90 p-3 sm:p-5">
      <div className="aevum-scroll max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-lg border border-[#d9a441]/50 bg-[#131c30] p-5 sm:p-7 text-center shadow-2xl">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-[#d9a441]/50 bg-[#1c2740]">
          <Crown className="h-6 w-6 text-[#f4cf76]" />
        </div>
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#f7eedc]">
          {ending ? ending.title : `${legacy.playerName} — Life Story`}
        </h2>
        <p className="mt-1 text-sm text-[#d9a441]">
          {ending ? ending.subtitle : legacy.deathCause}
        </p>

        <p className="mx-auto mt-3 max-w-lg text-xs sm:text-sm leading-relaxed text-[#cfd6e3]">
          {ending
            ? ending.epilogue
            : `${legacy.playerName} (${legacy.race}) lived ${legacy.age} years across ${legacy.regionsVisited}/8 regions, reaching Act ${legacy.actReached}.`}
        </p>

        <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-2.5 rounded-md border border-[#d9a441]/20 bg-[#0e1627] p-3 font-mono-num text-xs">
          <div>
            <div className="text-[10px] text-[#98a3ba]">Years Lived</div>
            <div className="text-base font-semibold text-[#f7eedc]">{legacy.age}</div>
          </div>
          <div>
            <div className="text-[10px] text-[#98a3ba]">Generation</div>
            <div className="text-base font-semibold text-[#f4cf76]">{legacy.generation}</div>
          </div>
          <div>
            <div className="text-[10px] text-[#98a3ba]">Estate Left</div>
            <div className="text-base font-semibold text-[#8ee0ad]">{legacy.goldLeft}g</div>
          </div>
          <div>
            <div className="text-[10px] text-[#98a3ba]">Charity Given</div>
            <div className="text-base font-semibold text-[#cde7ff]">{legacy.charityTotal}g</div>
          </div>
        </div>

        {/* Life Story Details */}
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-left text-xs">
          <div className="rounded-md border border-[#d9a441]/15 bg-[#0e1627] p-3 space-y-1">
            <div className="font-semibold text-[#f4cf76]">What They Did</div>
            {legacy.deeds.slice(0, 5).map((d, i) => (
              <div key={i} className="text-[11px] text-[#cfd6e3]">• {d}</div>
            ))}
            <div className="pt-1 text-[10px] text-[#aeb7c9] italic">{legacy.warSummary}</div>
          </div>

          <div className="rounded-md border border-[#d9a441]/15 bg-[#0e1627] p-3 space-y-1.5">
            <div className="font-semibold text-[#f4cf76]">Who Loved Them</div>
            <div className="text-[11px] text-[#cfd6e3]">
              {legacy.lovedOnes.length > 0 ? legacy.lovedOnes.join(', ') : 'Walked a solitary road beneath the cracked sky.'}
            </div>
            {legacy.childrenOutcomes.length > 0 && (
              <div className="pt-1 border-t border-[#d9a441]/10 space-y-1">
                <div className="font-semibold text-[#8ee0ad]">Children & Heirs</div>
                {legacy.childrenOutcomes.map((c) => (
                  <div key={c.name} className="text-[10px] text-[#c7f5db]">
                    {c.name} ({c.age}) → {c.path} · {c.upbringing}
                  </div>
                ))}
              </div>
            )}
            <div className="pt-1 border-t border-[#d9a441]/10 text-[10px] text-[#d8be82]">
              Will: Heir {legacy.willSplit.heirGold}g · Spouse {legacy.willSplit.spouseGold}g · Charity {legacy.willSplit.charityGold}g
            </div>
          </div>
        </div>

        {/* Privacy-Safe Shareable Life Story Card */}
        <div className="mt-4 rounded-md border border-[#89d6c0]/30 bg-[#0d1828] p-3 text-left">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#89d6c0]">
                <Share2 className="h-3.5 w-3.5" /> Shareable Life Story Card
              </div>
              <div className="text-[10px] text-[#9ea9bf]">
                Includes only fictional chronicle highlights — zero personal, account, or device data.
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={handleDownloadPng}
                className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#89d6c0]/40 bg-[#152936] px-2.5 py-1 text-[11px] font-medium text-[#d6f7e4] hover:bg-[#1c384a]"
              >
                <Download className="h-3 w-3" /> Save PNG Card
              </button>
              <button
                type="button"
                onClick={handleCopyText}
                className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#d9a441]/40 bg-[#1a2640] px-2.5 py-1 text-[11px] font-medium text-[#f7eedc] hover:bg-[#243456]"
              >
                {copied ? <Check className="h-3 w-3 text-[#8ee0ad]" /> : <Copy className="h-3 w-3 text-[#d9a441]" />}
                {copied ? 'Copied!' : 'Copy Chronicle'}
              </button>
              <button
                type="button"
                onClick={() => setShareOpen((v) => !v)}
                className="cursor-pointer rounded border border-[#d9a441]/25 px-2 py-1 text-[10px] text-[#aeb7c9] hover:text-[#f7eedc]"
              >
                {shareOpen ? 'Hide Preview' : 'Preview'}
              </button>
            </div>
          </div>

          {shareOpen && (
            <pre className="mt-2.5 whitespace-pre-wrap rounded border border-[#d9a441]/20 bg-[#080f1c] p-2.5 font-mono-num text-[10px] leading-relaxed text-[#dcd4c4]">
              {shareText}
            </pre>
          )}
          <canvas ref={canvasRef} className="hidden" aria-hidden="true" />
        </div>

        <div className="mt-5 flex flex-wrap justify-center gap-3">
          {!ending && (
            <button
              type="button"
              onClick={onContinueAsHeir}
              className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-[#d9a441] px-5 py-2.5 text-sm font-semibold text-[#131926] hover:bg-[#e8b959]"
            >
              <Users className="h-4 w-4" />
              {livingHeir ? `Continue as ${livingHeir.name}` : 'Continue as Heir'}
            </button>
          )}
          <button
            type="button"
            data-start="true"
            onClick={onNewGame}
            className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-[#d9a441]/50 bg-[#1c2842] px-5 py-2.5 text-sm font-medium text-[#f7eedc] hover:bg-[#253659]"
          >
            <RotateCcw className="h-4 w-4" />
            Begin New Life
          </button>
        </div>
      </div>
    </div>
  );
}
