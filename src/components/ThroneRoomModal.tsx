import { useEffect, useRef, useState } from 'react';
import { buildThronePetitions } from '../game/throneRoom';
import { ensureRealmState, NOBLE_RANK_LABELS } from '../game/realmSystems';
import { shortNpcName } from '../game/villageSim';
import type { GameState, ThronePetition } from '../types/game';
import { Crown, X } from 'lucide-react';

interface ThroneRoomModalProps {
  state: GameState;
  onClose: () => void;
  onDecree: (petition: ThronePetition, choice: 'mercy' | 'balance' | 'harsh') => { ok: boolean; message: string };
}

export function ThroneRoomModal({ state, onClose, onDecree }: ThroneRoomModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const realm = ensureRealmState(state);
  const [petitions, setPetitions] = useState<ThronePetition[]>(() => buildThronePetitions(state));
  const [idx, setIdx] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);

  const current = petitions[idx];

  useEffect(() => {
    let raf = 0;
    const draw = (now: number) => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          // Stone hall background
          ctx.fillStyle = '#181426';
          ctx.fillRect(0, 0, w, h);

          // Vaulted pillars
          ctx.fillStyle = '#25203a';
          for (const px of [52, 168, 412, 528]) {
            ctx.fillRect(px, 0, 26, h);
            ctx.fillStyle = '#362e52';
            ctx.fillRect(px + 4, 0, 6, h);
            ctx.fillStyle = '#25203a';
          }

          // Hanging royal banners
          for (const bx of [106, 466]) {
            ctx.fillStyle = '#8b2936';
            ctx.fillRect(bx, 18, 28, 72);
            ctx.fillStyle = '#d9a441';
            ctx.fillRect(bx + 10, 32, 8, 28);
            ctx.beginPath();
            ctx.moveTo(bx, 90);
            ctx.lineTo(bx + 14, 102);
            ctx.lineTo(bx + 28, 90);
            ctx.fillStyle = '#8b2936';
            ctx.fill();
          }

          // Light shafts from stained window
          const grad = ctx.createLinearGradient(w / 2, 0, w / 2, h);
          grad.addColorStop(0, 'rgba(244,207,118,0.22)');
          grad.addColorStop(1, 'rgba(244,207,118,0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(w / 2 - 40, 0);
          ctx.lineTo(w / 2 + 40, 0);
          ctx.lineTo(w / 2 + 120, h);
          ctx.lineTo(w / 2 - 120, h);
          ctx.fill();

          // Red carpet runner
          ctx.fillStyle = '#6f2330';
          ctx.fillRect(w / 2 - 34, 62, 68, h - 62);
          ctx.strokeStyle = '#d9a441';
          ctx.lineWidth = 2;
          ctx.strokeRect(w / 2 - 34, 62, 68, h - 62);

          // Dais & Golden Throne
          ctx.fillStyle = '#2d2942';
          ctx.fillRect(w / 2 - 64, 52, 128, 24);
          ctx.fillStyle = '#c8922f';
          ctx.fillRect(w / 2 - 20, 26, 40, 34);
          ctx.fillStyle = '#f4cf76';
          ctx.fillRect(w / 2 - 16, 22, 32, 6);

          // Flickering braziers
          const flick = Math.sin(now * 0.008) * 3;
          for (const fx of [w / 2 - 58, w / 2 + 58]) {
            ctx.fillStyle = '#3c3448';
            ctx.fillRect(fx - 7, 56, 14, 14);
            ctx.fillStyle = '#ff9838';
            ctx.beginPath();
            ctx.arc(fx, 52, 7 + flick * 0.25, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#ffe99d';
            ctx.beginPath();
            ctx.arc(fx, 50, 3.5, 0, Math.PI * 2);
            ctx.fill();
          }

          // Sovereign sprite on throne
          ctx.fillStyle = '#e7c6a8';
          ctx.fillRect(w / 2 - 6, 33, 12, 10);
          ctx.fillStyle = '#47243d';
          ctx.fillRect(w / 2 - 9, 43, 18, 16);
          ctx.fillStyle = '#f4cf76';
          ctx.fillRect(w / 2 - 6, 29, 12, 4);

          // Royal Guards flanking carpet
          for (const gx of [w / 2 - 90, w / 2 + 90]) {
            ctx.fillStyle = '#4f5d7a';
            ctx.fillRect(gx - 8, 86, 16, 22);
            ctx.fillStyle = '#d9a441';
            ctx.fillRect(gx - 6, 75, 12, 11);
            ctx.fillStyle = '#9aa8bd';
            ctx.fillRect(gx + 10, 62, 3, 46);
          }

          // Courtiers waiting along hall queue
          petitions.forEach((p, i) => {
            const cy = 118 + i * 16 - idx * 8;
            if (cy < 98 || cy > h - 10) return;
            const cx = w / 2;
            const bob = i === idx ? Math.sin(now * 0.005) * 2 : 0;
            ctx.fillStyle = i === idx ? '#3f7696' : '#353e52';
            ctx.fillRect(cx - 7, cy + bob, 14, 16);
            ctx.fillStyle = '#e4bfa1';
            ctx.fillRect(cx - 5, cy - 9 + bob, 10, 9);
            if (i === idx) {
              ctx.fillStyle = '#f4cf76';
              ctx.font = 'bold 11px sans-serif';
              ctx.textAlign = 'center';
              ctx.fillText(`${shortNpcName(p.courtierName)} (${p.courtierRole})`, cx, cy - 15 + bob);
            }
          });
        }
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [petitions, idx]);

  const handleChoice = (choice: 'mercy' | 'balance' | 'harsh') => {
    if (!current) return;
    const res = onDecree(current, choice);
    setFeedback(res.message);
    if (idx + 1 < petitions.length) {
      setIdx((i) => i + 1);
    } else {
      setIdx(petitions.length);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#060a14]/90 p-2 sm:p-5">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-lg border border-[#d9a441]/50 bg-[#131c30] shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#d9a441]/30 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <Crown className="h-5 w-5 text-[#f4cf76]" />
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-[#f7eedc]">
                Royal Throne Room · {NOBLE_RANK_LABELS[realm.nobleRank]}
              </h2>
              <p className="font-mono-num text-[11px] text-[#aeb7c9]">
                Legitimacy {realm.ruler.legitimacy}% · Unrest {realm.ruler.unrest}% · Food {realm.ruler.foodReserve}% · Army {realm.ruler.armyReadiness}% · Gold {Math.round(state.player.gold)}g
              </p>
            </div>
          </div>
          <button type="button" aria-label="Close throne room" onClick={onClose} className="cursor-pointer rounded p-1.5 text-[#aeb7c9] hover:bg-[#1e2c48]">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="aevum-scroll flex-1 overflow-y-auto p-4 space-y-4">
          <canvas ref={canvasRef} width={606} height={175} className="w-full rounded border border-[#d9a441]/30 bg-[#181426]" />

          {feedback && (
            <div className="rounded border border-[#72c997]/40 bg-[#142921] px-3 py-2 text-xs text-[#c7f5db]">
              {feedback}
            </div>
          )}

          {current ? (
            <div className="rounded border border-[#d9a441]/30 bg-[#0e1627] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold text-[#f4cf76]">Petitioner {idx + 1}/{petitions.length}: {current.title}</div>
                  <div className="text-[11px] text-[#8cc8e6]">{current.courtierName} · {current.courtierRole} ({current.courtierRace})</div>
                </div>
                <span className="rounded bg-[#1a2640] px-2 py-0.5 text-[10px] uppercase text-[#d9a441]">{current.category}</span>
              </div>
              <p className="italic text-xs text-[#e9e0d0]">“{current.speech}”</p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {current.options.map((op) => (
                  <button
                    key={op.id}
                    type="button"
                    onClick={() => handleChoice(op.id)}
                    className={`cursor-pointer rounded border p-2.5 text-left hover:border-[#f4cf76] ${
                      op.id === 'mercy'
                        ? 'border-[#72c997]/40 bg-[#152922]'
                        : op.id === 'balance'
                          ? 'border-[#d9a441]/40 bg-[#25221a]'
                          : 'border-[#c9534b]/45 bg-[#2d1a1d]'
                    }`}
                  >
                    <div className="text-xs font-semibold text-[#f7eedc]">{op.label}</div>
                    <div className="mt-0.5 text-[10px] text-[#cfd6e3]">{op.costHint}</div>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="rounded border border-[#d9a441]/25 bg-[#0e1627] p-5 text-center space-y-2">
              <div className="font-display text-base font-bold text-[#f4cf76]">All Petitions Heard Today</div>
              <p className="text-xs text-[#aeb7c9]">The hall empties as scribes carry your royal seals across Aevum.</p>
              <div className="flex justify-center gap-2 pt-1">
                <button type="button" onClick={() => { setPetitions(buildThronePetitions(state)); setIdx(0); setFeedback(null); }} className="cursor-pointer rounded bg-[#1d304f] px-3 py-1.5 text-xs text-[#d8e8ff]">
                  Call Fresh Courtiers
                </button>
                <button type="button" onClick={onClose} className="cursor-pointer rounded bg-[#d9a441] px-4 py-1.5 text-xs font-semibold text-[#131926]">
                  Return to Realm
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
