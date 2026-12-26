import { useState } from 'react';
import racesJson from '../data/races.json';
import threadsJson from '../data/threads.json';
import { getPlayerPortraitUrl, RACE_VISUAL_TAGS } from '../game/lpcSprites';
import { getLifeStage } from '../game/rules';
import { BACKGROUNDS, type CharacterCreationOptions } from '../game/state';
import type { RaceData, RaceId, ThreadElement } from '../types/game';
import { ArrowLeft, Play } from 'lucide-react';

interface CharacterCreatorProps {
  onBack: () => void;
  onConfirm: (opts: CharacterCreationOptions) => void;
}

export function CharacterCreator({ onBack, onConfirm }: CharacterCreatorProps) {
  const races = racesJson as RaceData[];
  const [name, setName] = useState('Aevan');
  const [gender, setGender] = useState<'Female' | 'Male' | 'Nonbinary'>('Female');
  const [raceId, setRaceId] = useState<RaceId>('human');
  const [secondaryRace, setSecondaryRace] = useState<RaceId>('elf');
  const [background, setBackground] = useState(BACKGROUNDS[1].id);
  const [startingElement, setStartingElement] = useState<ThreadElement>('Null');
  const [startingAge, setStartingAge] = useState(18);
  const [previewStage, setPreviewStage] = useState<'auto' | 'child' | 'teen' | 'adult' | 'elder'>('auto');

  const selectedRace = races.find((r) => r.id === raceId) ?? races[0];
  const selectedBg = BACKGROUNDS.find((b) => b.id === background) ?? BACKGROUNDS[0];
  const elemData = threadsJson.elements.find((e) => e.id === startingElement) ?? threadsJson.elements[7];
  const actualLifeStage = getLifeStage(startingAge, raceId);
  const shownStage = previewStage === 'auto' ? actualLifeStage : previewStage;
  const stageLabel = shownStage.charAt(0).toUpperCase() + shownStage.slice(1);
  const actualStageLabel = actualLifeStage.charAt(0).toUpperCase() + actualLifeStage.slice(1);

  return (
    <div className="flex h-full w-full items-center justify-center overflow-y-auto bg-[#0d1526] p-4 md:p-8">
      <div className="w-full max-w-4xl rounded-lg border border-[#d9a441]/30 bg-[#131c30] p-6 shadow-2xl md:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#d9a441]/20 pb-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#f7eedc] md:text-3xl">Begin Your Life</h1>
            <p className="mt-1 text-sm text-[#aeb7c9]">Born the night the sky cracked over Millbrook, Heartland.</p>
          </div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#d9a441]/30 px-3.5 py-2 text-xs font-medium text-[#e4dac5] hover:bg-[#1c2842]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </button>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-12">
          {/* Preview Column */}
          <div className="flex flex-col items-center gap-3.5 rounded-md border border-[#d9a441]/15 bg-[#0f1728] p-5 md:col-span-4">
            <img
              src={getPlayerPortraitUrl(shownStage, gender, raceId)}
              alt={`${name || 'Traveler'} ${shownStage} portrait preview`}
              width={112}
              height={112}
              className="h-28 w-28 rounded-md border-2 bg-[#1a2233] object-cover shadow-lg"
              style={{ imageRendering: 'pixelated', borderColor: elemData.color }}
            />
            {/* Stage preview strip so players can see how ANY race ages across their whole life */}
            <div className="flex items-center gap-1 rounded border border-[#d9a441]/20 bg-[#0b1220] p-0.5 text-[10px]">
              {(['child', 'teen', 'adult', 'elder'] as const).map((st) => {
                const isActive = shownStage === st;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setPreviewStage(st === actualLifeStage ? 'auto' : st)}
                    className={`cursor-pointer rounded px-2 py-0.5 capitalize transition-colors ${
                      isActive
                        ? 'bg-[#d9a441] font-semibold text-[#131926]'
                        : 'text-[#aeb7c9] hover:text-[#f7eedc]'
                    }`}
                  >
                    {st}
                  </button>
                );
              })}
            </div>
            <div className="text-center">
              <div className="font-display text-lg font-semibold text-[#f7eedc]">{name.trim() || 'Traveler'}</div>
              <div className="mt-0.5 text-xs text-[#aeb7c9]">
                {selectedRace.name} · {gender} · {previewStage === 'auto' ? `Age ${startingAge} (${actualStageLabel})` : `${stageLabel} preview`}
              </div>
              <div className="mt-1 text-[10px] font-medium text-[#8cc8e6]">{RACE_VISUAL_TAGS[raceId]}</div>
              <div className="mt-1.5 text-xs text-[#d9a441]">{selectedBg.name}</div>
            </div>

            <div className="w-full space-y-1.5 border-t border-[#d9a441]/15 pt-3 text-xs text-[#c7d0e0]">
              <div className="flex justify-between">
                <span>Lifespan</span>
                <span className="font-mono-num text-[#f2e8d4]">{selectedRace.lifespan[0]}–{selectedRace.lifespan[1]} yrs</span>
              </div>
              <div className="flex justify-between">
                <span>Language</span>
                <span className="text-[#f2e8d4]">{selectedRace.language}</span>
              </div>
              <div className="flex justify-between">
                <span>Thread</span>
                <span style={{ color: elemData.color }}>{startingElement}</span>
              </div>
              <div className="pt-1 text-[11px] leading-relaxed text-[#9ca7bd]">
                {selectedRace.customs}
              </div>
              {startingAge < 18 && (
                <div className="rounded border border-[#8cc8e6]/25 bg-[#122238] px-2 py-1 text-[10px] text-[#b9ddf5]">
                  Starts as a {actualStageLabel.toLowerCase()} — visibly grows up as years pass. Romance unlocks at 18.
                </div>
              )}
            </div>

            <button
              type="button"
              data-start="true"
              onClick={() =>
                onConfirm({
                  name: name.trim() || 'Aevan',
                  gender,
                  race: raceId,
                  secondaryRace: raceId === 'mixed' ? secondaryRace : undefined,
                  background,
                  startingElement,
                  startingAge,
                })
              }
              className="mt-auto inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-md border border-[#f4cf76]/70 bg-[#d9a441] px-5 py-2.5 text-sm font-semibold text-[#131926] transition-colors hover:bg-[#e8b959]"
            >
              <Play className="h-4 w-4 fill-current" />
              Enter Heartland
            </button>
          </div>

          {/* Options Column */}
          <div className="space-y-5 md:col-span-8">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label htmlFor="char-name" className="block text-xs font-medium text-[#c7d0e0]">Name</label>
                <input
                  id="char-name"
                  type="text"
                  maxLength={24}
                  value={name}
                  onChange={(e) => setName(e.target.value.replace(/[\u0000-\u001F\u007F-\u009F]/g, '').slice(0, 24))}
                  className="mt-1.5 w-full rounded-md border border-[#d9a441]/30 bg-[#0d1526] px-3 py-2 text-sm text-[#f7eedc] focus:border-[#d9a441] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="char-gender" className="block text-xs font-medium text-[#c7d0e0]">Identity</label>
                <select
                  id="char-gender"
                  value={gender}
                  onChange={(e) => setGender(e.target.value as 'Female' | 'Male' | 'Nonbinary')}
                  className="mt-1.5 w-full rounded-md border border-[#d9a441]/30 bg-[#0d1526] px-3 py-2 text-sm text-[#f7eedc] focus:border-[#d9a441] focus:outline-none"
                >
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                  <option value="Nonbinary">Nonbinary</option>
                </select>
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-[#c7d0e0]">
                <span>Heritage</span>
                <span className="text-[11px] text-[#98a3ba]">Affects lifespan, language & social standing</span>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {races.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setRaceId(r.id)}
                    className={`cursor-pointer rounded-md border px-2.5 py-2 text-left text-xs transition-colors ${
                      raceId === r.id
                        ? 'border-[#d9a441] bg-[#d9a441]/20 text-[#fff4d6]'
                        : 'border-[#d9a441]/15 bg-[#0f1728] text-[#c7d0e0] hover:border-[#d9a441]/45'
                    }`}
                  >
                    <div className="font-medium">{r.name}</div>
                    <div className="text-[10px] text-[#9ca7bd]">{r.strengths[0].split(' ').slice(0, 2).join(' ')}</div>
                  </button>
                ))}
              </div>
              {raceId === 'mixed' && (
                <div className="mt-2">
                  <label htmlFor="sec-race" className="text-xs text-[#aeb7c9]">Second lineage: </label>
                  <select
                    id="sec-race"
                    value={secondaryRace}
                    onChange={(e) => setSecondaryRace(e.target.value as RaceId)}
                    className="ml-2 rounded border border-[#d9a441]/30 bg-[#0d1526] px-2 py-1 text-xs text-[#f7eedc]"
                  >
                    {races.filter((r) => r.id !== 'mixed').map((r) => (
                      <option key={r.id} value={r.id}>{r.name}</option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div>
              <div className="mb-1.5 text-xs font-medium text-[#c7d0e0]">Family Background</div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {BACKGROUNDS.map((bg) => (
                  <button
                    key={bg.id}
                    type="button"
                    onClick={() => setBackground(bg.id)}
                    className={`cursor-pointer rounded-md border px-3 py-2 text-left text-xs transition-colors ${
                      background === bg.id
                        ? 'border-[#d9a441] bg-[#d9a441]/20 text-[#fff4d6]'
                        : 'border-[#d9a441]/15 bg-[#0f1728] text-[#c7d0e0] hover:border-[#d9a441]/45'
                    }`}
                  >
                    <div className="font-medium">{bg.name}</div>
                    <div className="mt-0.5 text-[11px] text-[#9ca7bd]">{bg.bonus}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <div className="mb-1.5 text-xs font-medium text-[#c7d0e0]">Hidden Thread Resonance</div>
                <div className="flex flex-wrap gap-1.5">
                  {threadsJson.elements.map((el) => (
                    <button
                      key={el.id}
                      type="button"
                      onClick={() => setStartingElement(el.id as ThreadElement)}
                      className={`cursor-pointer rounded border px-2.5 py-1.5 text-xs transition-colors ${
                        startingElement === el.id
                          ? 'border-[#f4cf76] bg-[#212c47] text-[#fff6e0]'
                          : 'border-[#d9a441]/15 bg-[#0f1728] text-[#aeb7c9] hover:border-[#d9a441]/40'
                      }`}
                    >
                      <span style={{ color: el.color }}>{el.id}</span>
                    </button>
                  ))}
                </div>
                <div className="mt-1.5 text-[11px] text-[#9ca7bd]">{elemData.effect}</div>
              </div>
              <div>
                <label htmlFor="start-age" className="block text-xs font-medium text-[#c7d0e0]">
                  Starting Age: <span className="font-mono-num text-[#f7eedc]">{startingAge}</span>
                </label>
                <input
                  id="start-age"
                  type="range"
                  min={8}
                  max={28}
                  value={startingAge}
                  onChange={(e) => setStartingAge(Number(e.target.value))}
                  className="mt-3 w-full accent-[#d9a441]"
                />
                <div className="flex justify-between text-[10px] text-[#8f9ab0]">
                  <span>Child (8)</span>
                  <span>Adult (18+)</span>
                  <span>28</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
