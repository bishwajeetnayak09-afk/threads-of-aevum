import { useEffect, useRef, useState } from 'react';
import type { CareerId } from '../types/game';
import { Hammer, Fish, Scale } from 'lucide-react';

interface CareerMinigameProps {
  careerId: CareerId;
  onComplete: (quality: number, summary: string) => void;
}

export function ForgeAnvilCanvasGame({ onComplete }: { onComplete: (q: number, msg: string) => void }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const posRef = useRef(0.15);
  const dirRef = useRef(1);
  const zoneCenterRef = useRef(0.55);
  const sparksRef = useRef<Array<{ x: number; y: number; vx: number; vy: number; life: number }>>([]);
  const [round, setRound] = useState(1);
  const [scores, setScores] = useState<number[]>([]);
  const [lastHit, setLastHit] = useState<string>('Watch the glowing heat bar and strike in the gold zone!');

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const render = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      const speed = 0.72 + round * 0.16;
      posRef.current += dirRef.current * speed * dt;
      if (posRef.current >= 0.96) {
        posRef.current = 0.96;
        dirRef.current = -1;
      } else if (posRef.current <= 0.04) {
        posRef.current = 0.04;
        dirRef.current = 1;
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          ctx.fillStyle = '#120e14';
          ctx.fillRect(0, 0, w, h);

          // Forge glow background
          const grad = ctx.createRadialGradient(w * 0.5, h * 0.8, 10, w * 0.5, h * 0.8, 170);
          grad.addColorStop(0, 'rgba(255,120,40,0.45)');
          grad.addColorStop(1, 'rgba(18,14,20,0)');
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, w, h);

          // Anvil silhouette
          ctx.fillStyle = '#2d3240';
          ctx.fillRect(w * 0.34, h * 0.65, w * 0.32, 16);
          ctx.fillRect(w * 0.43, h * 0.65 + 16, w * 0.14, 18);
          // Heated ingot
          ctx.fillStyle = '#ff923b';
          ctx.fillRect(w * 0.41, h * 0.65 - 10, w * 0.18, 10);

          // Track bar
          const bx = 28;
          const bw = w - 56;
          const by = 28;
          ctx.fillStyle = '#222b3d';
          ctx.fillRect(bx, by, bw, 22);

          // Sweet spot zone
          const zW = Math.max(0.11, 0.2 - round * 0.025);
          const zx = bx + (zoneCenterRef.current - zW / 2) * bw;
          ctx.fillStyle = 'rgba(217,164,65,0.45)';
          ctx.fillRect(zx, by, zW * bw, 22);
          ctx.strokeStyle = '#f4cf76';
          ctx.lineWidth = 2;
          ctx.strokeRect(zx, by, zW * bw, 22);

          // Moving striker needle
          const nx = bx + posRef.current * bw;
          ctx.fillStyle = '#fff5d6';
          ctx.fillRect(nx - 3, by - 5, 6, 32);

          // Update & draw spark bursts
          sparksRef.current = sparksRef.current
            .map((s) => ({ ...s, x: s.x + s.vx * dt, y: s.y + s.vy * dt, vy: s.vy + 220 * dt, life: s.life - dt }))
            .filter((s) => s.life > 0);
          for (const s of sparksRef.current) {
            ctx.fillStyle = `rgba(255,210,110,${Math.max(0, s.life * 2)})`;
            ctx.fillRect(s.x, s.y, 4, 4);
          }
        }
      }
      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [round]);

  const strike = () => {
    const diff = Math.abs(posRef.current - zoneCenterRef.current);
    const pts = diff <= 0.065 ? 1.55 : diff <= 0.13 ? 1.15 : 0.7;
    const msg = pts > 1.4 ? 'Perfect ring! White-hot strike!' : pts > 1 ? 'Clean temper strike!' : 'Glancing blow — off center.';
    setLastHit(msg);
    // Burst sparks
    for (let i = 0; i < 16; i++) {
      sparksRef.current.push({
        x: 210,
        y: 88,
        vx: (Math.random() - 0.5) * 200,
        vy: -50 - Math.random() * 140,
        life: 0.45 + Math.random() * 0.25,
      });
    }
    const nextScores = [...scores, pts];
    setScores(nextScores);
    if (nextScores.length >= 3) {
      const avg = nextScores.reduce((a, b) => a + b, 0) / nextScores.length;
      setTimeout(() => {
        onComplete(avg, avg > 1.3 ? 'Masterwork forged! Bonus pay & guild acclaim!' : avg >= 1 ? 'Solid ironwork delivered.' : 'Rough forge shift — modest pay earned.');
      }, 280);
    } else {
      setRound((r) => r + 1);
      zoneCenterRef.current = 0.26 + Math.random() * 0.48;
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs text-[#f4cf76]">
        <span className="inline-flex items-center gap-1.5 font-semibold"><Hammer className="h-3.5 w-3.5" /> Anvil Strike · Round {round}/3</span>
        <span className="font-mono-num text-[#aeb7c9]">Hits: {scores.map((s) => (s > 1.4 ? '★' : s > 1 ? '◆' : '•')).join(' ')}</span>
      </div>
      <canvas ref={canvasRef} width={420} height={135} className="w-full rounded border border-[#d9a441]/30 bg-[#120e14]" />
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] text-[#cfd6e3]">{lastHit}</span>
        <button type="button" onClick={strike} className="cursor-pointer rounded bg-[#d9a441] px-4 py-1.5 text-xs font-bold text-[#131926] hover:bg-[#e8b959]">
          Strike Anvil!
        </button>
      </div>
    </div>
  );
}

export function LineTensionCanvasGame({ onComplete }: { onComplete: (q: number, msg: string) => void }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const reelingRef = useRef(false);
  const tensionRef = useRef(0.35);
  const fishRef = useRef(0.5);
  const fishVelRef = useRef(0.28);
  const progressRef = useRef(0);
  const [pct, setPct] = useState(0);
  const [status, setStatus] = useState('Hold "Reel Line" to keep the bobber inside the moving green band.');
  const doneRef = useRef(false);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const render = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      if (!doneRef.current) {
        fishRef.current += fishVelRef.current * dt;
        if (fishRef.current > 0.8 || fishRef.current < 0.2 || Math.random() < 0.015) {
          fishVelRef.current = (Math.random() - 0.5) * 0.65;
          fishRef.current = Math.max(0.18, Math.min(0.82, fishRef.current));
        }
        tensionRef.current += (reelingRef.current ? 0.58 : -0.44) * dt;
        tensionRef.current = Math.max(0.04, Math.min(0.96, tensionRef.current));

        const inZone = Math.abs(tensionRef.current - fishRef.current) <= 0.16;
        progressRef.current += (inZone ? 0.26 : -0.09) * dt;
        progressRef.current = Math.max(0, Math.min(1, progressRef.current));
        setPct(Math.round(progressRef.current * 100));

        if (progressRef.current >= 1) {
          doneRef.current = true;
          setStatus('Landed a silver trout! Clean catch!');
          setTimeout(() => onComplete(1.45, 'Prized catch reeled in cleanly! Earned bonus coin & reputation.'), 240);
        }
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          ctx.fillStyle = '#0c1f33';
          ctx.fillRect(0, 0, w, h);

          // Water ripples
          ctx.strokeStyle = 'rgba(130,200,235,0.22)';
          for (let i = 0; i < 4; i++) {
            ctx.beginPath();
            const ry = 22 + i * 28;
            ctx.moveTo(0, ry + Math.sin(now * 0.004 + i) * 4);
            ctx.lineTo(w, ry - Math.sin(now * 0.003 + i) * 4);
            ctx.stroke();
          }

          // Tension bar
          const bx = 28;
          const bw = w - 56;
          const by = 40;
          ctx.fillStyle = '#152940';
          ctx.fillRect(bx, by, bw, 24);

          // Green moving catch band around fish
          const bandW = 0.3;
          ctx.fillStyle = 'rgba(114,201,151,0.45)';
          ctx.fillRect(bx + Math.max(0, fishRef.current - bandW / 2) * bw, by, bandW * bw, 24);
          ctx.strokeStyle = '#72c997';
          ctx.lineWidth = 2;
          ctx.strokeRect(bx + Math.max(0, fishRef.current - bandW / 2) * bw, by, bandW * bw, 24);

          // Bobber marker
          const px = bx + tensionRef.current * bw;
          ctx.fillStyle = '#ffd166';
          ctx.beginPath();
          ctx.arc(px, by + 12, 9, 0, Math.PI * 2);
          ctx.fill();

          // Catch progress bar
          ctx.fillStyle = '#1c2b40';
          ctx.fillRect(bx, 90, bw, 12);
          ctx.fillStyle = '#72c997';
          ctx.fillRect(bx, 90, bw * progressRef.current, 12);
        }
      }
      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [onComplete]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs text-[#8cc8e6]">
        <span className="inline-flex items-center gap-1.5 font-semibold"><Fish className="h-3.5 w-3.5" /> Live Line Tension</span>
        <span className="font-mono-num">Catch Progress: {pct}%</span>
      </div>
      <canvas ref={canvasRef} width={420} height={125} className="w-full rounded border border-[#8cc8e6]/30 bg-[#0c1f33]" />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] text-[#cfd6e3]">{status}</span>
        <div className="flex gap-2">
          <button
            type="button"
            onMouseDown={() => (reelingRef.current = true)}
            onMouseUp={() => (reelingRef.current = false)}
            onMouseLeave={() => (reelingRef.current = false)}
            onTouchStart={() => (reelingRef.current = true)}
            onTouchEnd={() => (reelingRef.current = false)}
            className="cursor-pointer rounded bg-[#72c997] px-4 py-1.5 text-xs font-bold text-[#0e1a16] select-none"
          >
            Hold: Reel Line
          </button>
          <button
            type="button"
            onClick={() => {
              if (!doneRef.current) {
                doneRef.current = true;
                const q = Math.max(0.7, 0.7 + progressRef.current * 0.7);
                onComplete(q, q > 1.1 ? 'Landed a decent catch!' : 'Line eased — small catch brought home.');
              }
            }}
            className="cursor-pointer rounded border border-[#8cc8e6]/40 bg-[#152840] px-3 py-1.5 text-[11px] text-[#cfe7f5]"
          >
            Pull In Early
          </button>
        </div>
      </div>
    </div>
  );
}

const COURT_CASES = [
  {
    title: 'Case of the Missing Grain Cart',
    rounds: [
      {
        witness: 'Bailiff Corren',
        testimony: '"I locked the granary gate at dusk and heard wagon wheels turning south toward the bridge."',
        options: [
          { label: 'Cross-Examine Timing', note: 'Best: spot the dusk curfew log', score: 0.52 },
          { label: 'Accept Statement', note: 'Safe but misses contradiction', score: 0.25 },
        ],
      },
      {
        witness: 'Miller Apprentice Pip',
        testimony: '"The north axle was cracked all morning — no cart could reach the south bridge without snapping!"',
        options: [
          { label: 'Present Ledger Evidence', note: 'Expose the contradiction!', score: 0.55 },
          { label: 'Dismiss Apprentice', note: 'Risks wrongful ruling', score: 0.1 },
        ],
      },
      {
        witness: 'Merchant Hobb',
        testimony: '"Forgive me, Magistrate — I borrowed the cart to shelter wet sacks before the storm."',
        options: [
          { label: 'Order Fair Restitution', note: 'Restores village trust', score: 0.48 },
          { label: 'Heavy Fine & Stocks', note: 'Harsh deterrent', score: 0.34 },
        ],
      },
    ],
  },
];

export function CourtroomTrialGame({ onComplete }: { onComplete: (q: number, msg: string) => void }) {
  const caseData = COURT_CASES[0];
  const [roundIdx, setRoundIdx] = useState(0);
  const [cred, setCred] = useState(0);
  const cur = caseData.rounds[roundIdx];

  const pickOption = (score: number) => {
    const nextCred = cred + score;
    setCred(nextCred);
    if (roundIdx + 1 >= caseData.rounds.length) {
      const quality = Math.max(0.7, Math.min(1.55, nextCred));
      onComplete(quality, quality > 1.25 ? 'Verdict praised across the hall! Contradiction exposed.' : 'Fair trial adjourned.');
    } else {
      setRoundIdx((r) => r + 1);
    }
  };

  return (
    <div className="space-y-3 rounded border border-[#d9a441]/30 bg-[#121a2d] p-3.5">
      <div className="flex items-center justify-between text-xs">
        <span className="inline-flex items-center gap-1.5 font-semibold text-[#f4cf76]"><Scale className="h-3.5 w-3.5" /> {caseData.title}</span>
        <span className="font-mono-num text-[#aeb7c9]">Round {roundIdx + 1}/3 · Clarity {Math.round(Math.min(100, (cred / 1.55) * 100))}%</span>
      </div>
      <div className="rounded bg-[#0d1424] p-3 text-xs space-y-1">
        <div className="font-semibold text-[#8cc8e6]">Witness: {cur.witness}</div>
        <p className="italic text-[#e8e0cf]">{cur.testimony}</p>
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {cur.options.map((op) => (
          <button
            key={op.label}
            type="button"
            onClick={() => pickOption(op.score)}
            className="cursor-pointer rounded border border-[#d9a441]/30 bg-[#1b2742] px-3 py-2 text-left hover:border-[#d9a441]"
          >
            <div className="text-xs font-semibold text-[#f7eedc]">{op.label}</div>
            <div className="text-[10px] text-[#9ea9bf]">{op.note}</div>
          </button>
        ))}
      </div>
    </div>
  );
}

export function CareerMinigameHost({ careerId, onComplete }: CareerMinigameProps) {
  if (careerId === 'blacksmith' || careerId === 'miner') {
    return <ForgeAnvilCanvasGame onComplete={onComplete} />;
  }
  if (careerId === 'fisher' || careerId === 'sailor') {
    return <LineTensionCanvasGame onComplete={onComplete} />;
  }
  if (careerId === 'judge' || careerId === 'ruler' || careerId === 'scholar') {
    return <CourtroomTrialGame onComplete={onComplete} />;
  }
  return null;
}
