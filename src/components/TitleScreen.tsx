import { useEffect, useState } from 'react';
import { BookOpen, Play, FolderOpen, ScrollText, X } from 'lucide-react';

interface TitleScreenProps {
  hasSaves: boolean;
  onStartNew: () => void;
  onOpenLoad: () => void;
}

export function TitleScreen({ hasSaves, onStartNew, onOpenLoad }: TitleScreenProps) {
  const [creditsOpen, setCreditsOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (creditsOpen) {
        if (e.key === 'Escape') setCreditsOpen(false);
        return;
      }
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onStartNew();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onStartNew, creditsOpen]);

  return (
    <div className="relative flex h-full w-full items-center overflow-hidden bg-[#0d1526]">
      {/* Illustrated Key-Art Backdrop */}
      <img
        src="/src/assets/images/title_bg_1798192797091.jpg"
        alt="Twilight village beneath a fractured sky dripping golden threads"
        referrerPolicy="no-referrer"
        className="absolute inset-0 h-full w-full object-cover object-right select-none"
      />
      {/* Seamless blend across the left negative-space seam */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(90deg, #0d1526 0%, #0d1526 26%, rgba(13,21,38,0.92) 34%, rgba(13,21,38,0.42) 48%, rgba(13,21,38,0.08) 72%, rgba(13,21,38,0.38) 100%)',
        }}
      />
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-32"
        style={{ background: 'linear-gradient(0deg, rgba(13,21,38,0.88) 0%, rgba(13,21,38,0) 100%)' }}
      />

      {/* Title Lockup anchored inside left calm negative space */}
      <div className="relative z-10 flex w-full max-w-[520px] flex-col items-start px-8 sm:px-10 md:px-14">
        {/* Bespoke inline SVG Title Crest & Lockup */}
        <div className="mb-4 flex items-center gap-3">
          <svg width="46" height="46" viewBox="0 0 48 48" aria-hidden="true">
            <circle cx="24" cy="24" r="21" fill="none" stroke="#d9a441" strokeWidth="1.5" strokeOpacity="0.65" />
            <path d="M24 5 L27 18 L24 26 L21 18 Z" fill="#f4cf76" />
            <path d="M24 43 L27 30 L24 22 L21 30 Z" fill="#d9a441" />
            <path d="M10 22 C18 14, 30 34, 38 24" fill="none" stroke="#fff3cf" strokeWidth="2" strokeLinecap="round" />
            <path d="M12 28 C20 34, 28 14, 36 22" fill="none" stroke="#d9a441" strokeWidth="1.4" strokeOpacity="0.8" strokeLinecap="round" />
            <circle cx="24" cy="24" r="3" fill="#0d1526" stroke="#fff3cf" strokeWidth="1.5" />
          </svg>
        </div>

        <h1 className="font-display text-5xl font-bold leading-[1.05] tracking-tight text-[#f7eedc] md:text-6xl" style={{ textWrap: 'balance' }}>
          Threads of Aevum
        </h1>
        <p className="mt-4 max-w-sm text-base leading-relaxed text-[#cfd6e3]/90">
          Every being is born tied to a Thread—except you. Live a full life across eight regions beneath a cracked sky.
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <button
            type="button"
            data-start="true"
            onClick={onStartNew}
            className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-[#f4cf76]/70 bg-[#d9a441] px-6 py-3 text-sm font-semibold text-[#131926] shadow-lg transition-transform duration-150 hover:scale-[1.02] hover:bg-[#e8b959] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f4cf76] whitespace-nowrap shrink-0"
          >
            <Play className="h-4 w-4 fill-current" />
            Begin Life
          </button>

          <button
            type="button"
            onClick={onOpenLoad}
            className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-[#d9a441]/40 bg-[#141e33]/90 px-5 py-3 text-sm font-medium text-[#f2e8d4] transition-colors duration-150 hover:border-[#d9a441]/75 hover:bg-[#1c2944] whitespace-nowrap shrink-0"
          >
            <FolderOpen className="h-4 w-4 text-[#d9a441]" />
            {hasSaves ? 'Load Save' : 'Save Slots'}
          </button>

          <button
            type="button"
            onClick={() => setCreditsOpen(true)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#d9a441]/25 bg-[#0f1728]/85 px-3.5 py-3 text-xs font-medium text-[#c7d0e0] transition-colors hover:border-[#d9a441]/60 hover:text-[#f7eedc]"
          >
            <ScrollText className="h-3.5 w-3.5 text-[#d9a441]" />
            Credits & Licenses
          </button>
        </div>

        <div className="mt-6 flex items-center gap-2 text-xs text-[#b7c0d1]/80">
          <BookOpen className="h-3.5 w-3.5 text-[#d9a441]/80" />
          <span>8 regions</span>
          <span aria-hidden="true">·</span>
          <span>340+ residents</span>
          <span aria-hidden="true">·</span>
          <span>25 careers</span>
          <span aria-hidden="true">·</span>
          <span>5 story acts</span>
        </div>
      </div>

      {/* Flat bottom control hint line */}
      <div className="pointer-events-none absolute inset-x-0 bottom-5 z-10 flex justify-center px-6">
        <p className="text-xs tracking-wide text-[#c8d0df]/75">
          WASD Move · E Interact · M Map · I Bag · C Career · J Journal · Esc Pause
        </p>
      </div>

      {creditsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#060a14]/85 p-4">
          <div className="max-h-[88vh] w-full max-w-xl overflow-y-auto rounded-lg border border-[#d9a441]/40 bg-[#131c30] p-5 text-xs text-[#dcd4c4] shadow-2xl">
            <div className="mb-3 flex items-center justify-between border-b border-[#d9a441]/20 pb-2.5">
              <h2 className="font-display text-lg font-bold text-[#f7eedc]">Credits & Asset Licenses</h2>
              <button
                type="button"
                aria-label="Close credits"
                onClick={() => setCreditsOpen(false)}
                className="cursor-pointer rounded p-1 text-[#aeb7c9] hover:bg-[#1e2c48]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 leading-relaxed">
              <p>
                <span className="font-semibold text-[#f4cf76]">Liberated Pixel Cup (LPC / LPC Revised / ULPC):</span>{' '}
                Terrain tiles, village buildings, props, and character spritesheets are built upon works by{' '}
                <strong>Lanea Zimmerman (Sharm), Daniel Armstrong (HughSpectrum), Zachariah Husiar (Zabin), Stephen Challener (Redshrike), Eliza Wyatt (DeathsDarling), Johannes Sjölund (Wulax), BlueCarrot16, BenCreating, JaidynReiman, Matthew Krohn, Durrani, YuriNikolai</strong> and community contributors.
              </p>
              <p>
                <span className="font-semibold text-[#f4cf76]">Licenses:</span> Distributed under{' '}
                <strong>OGA-BY 3.0</strong>, <strong>CC-BY-SA 3.0</strong>, and <strong>GNU GPL 3.0</strong>. Modified sprite sheets retain matching share-alike/attribution terms. Full license texts and contributor lists are shipped in <code className="text-[#f4cf76]">CREDITS.md</code> and <code className="text-[#f4cf76]">src/assets/lpc/credits/</code>.
              </p>
              <p>
                <span className="font-semibold text-[#f4cf76]">Custom Artwork & Audio:</span> Key-art backdrops (Title, Map, Combat), UI, game simulation, and Web Audio synthesizer authored for <em>Threads of Aevum</em>. All gameplay runs 100% locally offline.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
