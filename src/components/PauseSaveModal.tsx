import { useRef, useState } from 'react';
import {
  deleteSaveSlot,
  exportSaveToJson,
  importSaveFromJson,
  listSaveSlots,
  loadGameFromSlot,
  MAX_SAVE_BYTES,
  saveGameToSlot,
} from '../game/storage';
import { getRegionData } from '../game/state';
import type { GameState } from '../types/game';
import { Download, FolderOpen, Home, Play, RotateCcw, Save, Trash2, Upload, X } from 'lucide-react';

interface PauseSaveModalProps {
  mode: 'pause' | 'load_only';
  state: GameState | null;
  onClose: () => void;
  onSaveSlot: (slot: number) => void;
  onLoadSlot: (slot: number) => void;
  onRestart?: () => void;
  onTitle?: () => void;
}

function downloadJsonFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function PauseSaveModal({
  mode,
  state,
  onClose,
  onSaveSlot,
  onLoadSlot,
  onRestart,
  onTitle,
}: PauseSaveModalProps) {
  const [refresh, setRefresh] = useState(0);
  const [importTargetSlot, setImportTargetSlot] = useState<number>(1);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const slots = listSaveSlots();
  void refresh;

  const handleExportSlot = (slot: number) => {
    const loaded = loadGameFromSlot(slot);
    if (!loaded) {
      setFeedback({ ok: false, text: `Slot ${slot} is empty or corrupted.` });
      return;
    }
    const safeName = loaded.player.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'traveler';
    downloadJsonFile(`aevum-slot${slot}-${safeName}.json`, exportSaveToJson(loaded));
    setFeedback({ ok: true, text: `Exported Slot ${slot} (${loaded.player.name}) safely.` });
  };

  const handleExportActive = () => {
    if (!state) return;
    const safeName = state.player.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'traveler';
    downloadJsonFile(`aevum-active-${safeName}.json`, exportSaveToJson(state));
    setFeedback({ ok: true, text: `Exported current session (${state.player.name}) as JSON.` });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.size > MAX_SAVE_BYTES) {
      setFeedback({
        ok: false,
        text: `File too large (${Math.round(file.size / 1024)} KB). Maximum safe save size is ${Math.round(MAX_SAVE_BYTES / 1024)} KB.`,
      });
      return;
    }
    try {
      const text = await file.text();
      const parsed = importSaveFromJson(text);
      if (!parsed.ok || !parsed.state) {
        setFeedback({ ok: false, text: parsed.error ?? 'Save validation failed.' });
        return;
      }
      const saved = saveGameToSlot(parsed.state, importTargetSlot);
      if (!saved.ok) {
        setFeedback({ ok: false, text: saved.error ?? 'Failed to store imported save.' });
        return;
      }
      setRefresh((r) => r + 1);
      setFeedback({
        ok: true,
        text: `Imported "${parsed.state.player.name}" (Y${parsed.state.year}, Age ${parsed.state.player.age}) into Slot ${importTargetSlot}. Click Load to play.`,
      });
    } catch {
      setFeedback({ ok: false, text: 'Could not read selected file.' });
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#060a14]/80 p-3 sm:p-4">
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-lg border border-[#d9a441]/35 bg-[#131c30] p-5 sm:p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#d9a441]/20 pb-3">
          <h2 className="font-display text-xl font-bold text-[#f7eedc]">
            {mode === 'pause' ? 'Paused & Save Files' : 'Save Slots & File Import'}
          </h2>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="cursor-pointer rounded p-1 text-[#aeb7c9] hover:bg-[#1e2c48] hover:text-[#f7eedc]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {mode === 'pause' && state && (
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-md bg-[#d9a441] px-4 py-2 text-xs font-semibold text-[#131926] hover:bg-[#e8b959]"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              Resume
            </button>
            <button
              type="button"
              onClick={handleExportActive}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#89d6c0]/35 bg-[#132536] px-3 py-2 text-xs font-medium text-[#d6f7e4] hover:bg-[#1c354c]"
            >
              <Download className="h-3.5 w-3.5" />
              Export Active
            </button>
            {onRestart && (
              <button
                type="button"
                onClick={onRestart}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#d9a441]/30 px-3 py-2 text-xs font-medium text-[#e6dac3] hover:bg-[#1c2944]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                New Life
              </button>
            )}
            {onTitle && (
              <button
                type="button"
                onClick={onTitle}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#d9a441]/30 px-3 py-2 text-xs font-medium text-[#e6dac3] hover:bg-[#1c2944]"
              >
                <Home className="h-3.5 w-3.5" />
                Title
              </button>
            )}
          </div>
        )}

        {feedback && (
          <div
            className={`mt-3 rounded border px-3 py-2 text-xs ${
              feedback.ok
                ? 'border-[#72c997]/40 bg-[#142921] text-[#d6f7e4]'
                : 'border-[#e07b7b]/40 bg-[#2d171c] text-[#f9d2d2]'
            }`}
          >
            {feedback.text}
          </div>
        )}

        <div className="mt-4 space-y-2.5">
          {slots.map((slot) => (
            <div
              key={slot.slot}
              className="flex flex-wrap items-center justify-between gap-2.5 rounded-md border border-[#d9a441]/20 bg-[#0e1627] px-3.5 py-3"
            >
              <div>
                <div className="text-xs font-semibold text-[#f4cf76]">
                  Slot {slot.slot} {slot.empty ? '· Empty' : `· ${slot.playerName}`}
                </div>
                {!slot.empty && (
                  <div className="mt-0.5 font-mono-num text-[11px] text-[#aeb7c9]">
                    Act {slot.act} · Gen {slot.generation} · Age {slot.age} · {getRegionData(slot.region ?? 'heartland').name} · {slot.gold}g
                  </div>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {state && mode === 'pause' && (
                  <button
                    type="button"
                    onClick={() => {
                      onSaveSlot(slot.slot);
                      setRefresh((r) => r + 1);
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#d9a441]/40 bg-[#1a2640] px-2.5 py-1.5 text-[11px] font-medium text-[#f2e8d4] hover:bg-[#243456]"
                  >
                    <Save className="h-3 w-3" />
                    Save
                  </button>
                )}
                {!slot.empty && (
                  <>
                    <button
                      type="button"
                      onClick={() => onLoadSlot(slot.slot)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded bg-[#d9a441] px-2.5 py-1.5 text-[11px] font-semibold text-[#131926] hover:bg-[#e8b959]"
                    >
                      <FolderOpen className="h-3 w-3" />
                      Load
                    </button>
                    <button
                      type="button"
                      aria-label={`Export slot ${slot.slot}`}
                      onClick={() => handleExportSlot(slot.slot)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#89d6c0]/35 bg-[#132536] px-2 py-1.5 text-[11px] text-[#d6f7e4] hover:bg-[#1c354c]"
                    >
                      <Download className="h-3 w-3" />
                      Export
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete slot ${slot.slot}`}
                      onClick={() => {
                        deleteSaveSlot(slot.slot);
                        setRefresh((r) => r + 1);
                      }}
                      className="cursor-pointer rounded border border-[#c9534b]/40 p-1.5 text-[#f09b95] hover:bg-[#3a1c20]"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Safe JSON Import */}
        <div className="mt-4 rounded-md border border-[#d9a441]/25 bg-[#0e1627] p-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-semibold text-[#f7eedc]">Import Save File (.json)</div>
              <div className="text-[10px] text-[#9ea9bf]">
                Validates schema, size limit (2 MB), and strips unsafe keys before storing.
              </div>
            </div>
            <div className="flex items-center gap-2">
              <select
                aria-label="Target import slot"
                value={importTargetSlot}
                onChange={(e) => setImportTargetSlot(Number(e.target.value))}
                className="rounded border border-[#d9a441]/30 bg-[#131c30] px-2 py-1 text-[11px] text-[#f7eedc]"
              >
                <option value={1}>Into Slot 1</option>
                <option value={2}>Into Slot 2</option>
                <option value={3}>Into Slot 3</option>
              </select>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded bg-[#1a2845] border border-[#d9a441]/40 px-3 py-1.5 text-[11px] font-medium text-[#f4cf76] hover:bg-[#233559]"
              >
                <Upload className="h-3 w-3" />
                Choose File
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
