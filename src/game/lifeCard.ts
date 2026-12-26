import storyJson from '../data/story.json';
import { buildLegacyReport } from './humanLife';
import { NOBLE_RANK_LABELS } from './realmSystems';
import { sanitizeUserText } from './storage';
import { shortNpcName } from './villageSim';
import type { GameState } from '../types/game';

/**
 * Privacy-safe fictional chronicle card for sharing at death/ending.
 * Strictly contains zero real-world user data (no emails, URLs, save paths, device IDs, or timestamps).
 */
export interface PublicLifeStoryCard {
  name: string;
  raceLabel: string;
  generation: number;
  yearsLived: number;
  birthYear: number;
  endYear: number;
  titleOrRank: string;
  headline: string;
  regionsVisited: number;
  topDeeds: string[];
  lovedCount: number;
  spouseName: string | null;
  charityGold: number;
  estateGold: number;
  willEpitaph: string;
}

const RACE_LABELS: Record<string, string> = {
  human: 'Human',
  elf: 'Sylvan Elf',
  dwarf: 'Karn Dwarf',
  beastfolk: 'Beastfolk',
  tidefolk: 'Tidefolk',
  emberborn: 'Emberborn',
  mixed: 'Mixed Heritage',
};

export function buildPublicLifeStoryCard(state: GameState): PublicLifeStoryCard {
  const legacy = buildLegacyReport(state);
  const endingKey = state.story.ending;
  const ending = endingKey ? storyJson.endings[endingKey] : null;
  const rank = state.realm?.nobleRank ? NOBLE_RANK_LABELS[state.realm.nobleRank] : 'Citizen';
  const spouse = state.npcs.find((n) => n.alive && n.relationTag === 'Spouse');

  return {
    name: sanitizeUserText(legacy.playerName, 24, 'Traveler'),
    raceLabel: RACE_LABELS[legacy.race] ?? 'Citizen of Aevum',
    generation: Math.max(1, Math.floor(legacy.generation)),
    yearsLived: Math.max(0, Math.floor(legacy.age)),
    birthYear: state.player.birthYear,
    endYear: state.year,
    titleOrRank: rank,
    headline: ending ? ending.title : sanitizeUserText(legacy.deathCause, 96, 'Passed beneath the cracked sky.'),
    regionsVisited: Math.min(8, Math.max(1, legacy.regionsVisited)),
    topDeeds: legacy.deeds.slice(0, 3).map((d) => sanitizeUserText(d, 90, 'Walked the roads of Aevum.')),
    lovedCount: legacy.lovedOnes.length,
    spouseName: spouse ? shortNpcName(sanitizeUserText(spouse.name, 28, '')) : null,
    charityGold: Math.max(0, Math.round(legacy.charityTotal)),
    estateGold: Math.max(0, Math.round(legacy.goldLeft)),
    willEpitaph: sanitizeUserText(legacy.willSplit.message, 140, ''),
  };
}

export function formatLifeStoryShareText(card: PublicLifeStoryCard): string {
  const lines = [
    `THREADS OF AEVUM — LIFE CHRONICLE`,
    `${card.name} · ${card.raceLabel} · ${card.titleOrRank} (Gen ${card.generation})`,
    `Lived ${card.yearsLived} years (Year ${card.birthYear} to Year ${card.endYear}) across ${card.regionsVisited}/8 regions`,
    `Outcome: ${card.headline}`,
    card.spouseName
      ? `Beloved Partner: ${card.spouseName} (${card.lovedCount} close bonds)`
      : `Close Bonds: ${card.lovedCount}`,
    `Charity Given: ${card.charityGold}g · Estate Left: ${card.estateGold}g`,
  ];
  if (card.topDeeds.length > 0) {
    lines.push('Deeds:');
    for (const d of card.topDeeds) lines.push(`- ${d}`);
  }
  if (card.willEpitaph) {
    lines.push(`Last Words: "${card.willEpitaph}"`);
  }
  return lines.join('\n');
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (ctx.measureText(next).width <= maxWidth) {
      line = next;
    } else {
      if (line) lines.push(line);
      line = w;
      if (lines.length >= maxLines) break;
    }
  }
  if (line && lines.length < maxLines) lines.push(line);
  return lines;
}

export function renderLifeStoryCardToCanvas(canvas: HTMLCanvasElement, card: PublicLifeStoryCard): void {
  canvas.width = 1200;
  canvas.height = 630;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Deep midnight gradient background
  const grad = ctx.createLinearGradient(0, 0, 1200, 630);
  grad.addColorStop(0, '#0b1324');
  grad.addColorStop(0.55, '#131d34');
  grad.addColorStop(1, '#191a2e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1200, 630);

  // Subtle decorative gold borders
  ctx.strokeStyle = 'rgba(217, 164, 65, 0.55)';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, 1152, 582);
  ctx.strokeStyle = 'rgba(217, 164, 65, 0.22)';
  ctx.lineWidth = 1;
  ctx.strokeRect(36, 36, 1128, 558);

  // Header
  ctx.fillStyle = '#d9a441';
  ctx.font = '600 18px sans-serif';
  ctx.fillText('THREADS OF AEVUM · PUBLIC LIFE CHRONICLE', 64, 82);

  ctx.fillStyle = '#f7eedc';
  ctx.font = '700 46px Georgia, serif';
  ctx.fillText(card.name, 64, 138);

  ctx.fillStyle = '#b9c5db';
  ctx.font = '500 22px sans-serif';
  ctx.fillText(`${card.raceLabel}  ·  ${card.titleOrRank}  ·  Generation ${card.generation}`, 64, 174);

  // Headline box
  ctx.fillStyle = 'rgba(13, 21, 38, 0.85)';
  ctx.fillRect(64, 200, 1072, 74);
  ctx.strokeStyle = 'rgba(217, 164, 65, 0.32)';
  ctx.strokeRect(64, 200, 1072, 74);
  ctx.fillStyle = '#f4cf76';
  ctx.font = '600 22px sans-serif';
  const headLines = wrapLines(ctx, card.headline, 1020, 2);
  headLines.forEach((hl, i) => {
    ctx.fillText(hl, 86, 232 + i * 26);
  });

  // 4 Stat Pills (boxes)
  const metrics = [
    { label: 'YEARS LIVED', value: `${card.yearsLived}` },
    { label: 'REGIONS VISITED', value: `${card.regionsVisited} / 8` },
    { label: 'CHARITY GIVEN', value: `${card.charityGold}g` },
    { label: 'ESTATE LEFT', value: `${card.estateGold}g` },
  ];
  metrics.forEach((m, i) => {
    const x = 64 + i * 272;
    ctx.fillStyle = '#0e172a';
    ctx.fillRect(x, 296, 256, 86);
    ctx.strokeStyle = 'rgba(217, 164, 65, 0.25)';
    ctx.strokeRect(x, 296, 256, 86);
    ctx.fillStyle = '#8fa0b8';
    ctx.font = '600 14px sans-serif';
    ctx.fillText(m.label, x + 20, 326);
    ctx.fillStyle = '#f7eedc';
    ctx.font = '700 30px monospace';
    ctx.fillText(m.value, x + 20, 366);
  });

  // Deeds & Bonds
  ctx.fillStyle = '#f4cf76';
  ctx.font = '600 18px sans-serif';
  ctx.fillText('MEMORABLE DEEDS & BONDS', 64, 424);

  ctx.fillStyle = '#dce3f0';
  ctx.font = '400 18px sans-serif';
  const deeds = card.topDeeds.length > 0 ? card.topDeeds : ['Lived quietly beneath the cracked sky.'];
  deeds.slice(0, 3).forEach((d, i) => {
    const line = wrapLines(ctx, `• ${d}`, 1060, 1)[0] ?? '';
    ctx.fillText(line, 64, 456 + i * 28);
  });

  const bondLine = card.spouseName
    ? `Beloved Partner: ${card.spouseName}  ·  ${card.lovedCount} cherished bonds`
    : `${card.lovedCount} cherished bonds across Aevum`;
  ctx.fillStyle = '#8ee0ad';
  ctx.font = '500 18px sans-serif';
  ctx.fillText(bondLine, 64, 548);

  if (card.willEpitaph) {
    ctx.fillStyle = '#cbd4e6';
    ctx.font = 'italic 17px Georgia, serif';
    const ep = wrapLines(ctx, `"${card.willEpitaph}"`, 1060, 1)[0] ?? '';
    ctx.fillText(ep, 64, 578);
  }
}
