/**
 * Fantasy Fire Siege as a card-pipeline game (packages/card-pipeline; this file
 * is the one `card-pipeline` finds by its default name) — the ONE
 * place the pipeline learns our rules: the card set, how a text reads (the
 * card script), what a legal proposal is (the gate) and what a designer
 * has to know (the brief). The pipeline itself — the model conversation,
 * the card face, the renderer, the stale-print manifest — knows nothing
 * about this game (docs/feat/card-design.md, docs/feat/card-print.md).
 *
 *   pnpm --filter @mp/server card:render
 *   pnpm --filter @mp/server card:design --card "Wolf Rider" --dry-run
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineGame, type Card, type FaceParts, type Proposal, type Review } from 'card-pipeline';
import { CARD_SETS, DESIGNED_FACTIONS, SIEGE_CARDS, TOKEN_CARD, cardSetOf, isOwnCard, isTokenCard, setOfCard, type ArcmageSnapshotCard } from './data/index.js';
import {
  SIEGE_CITY_TEMPLATES,
  SIEGE_ABILITY_TEMPLATES,
  SIEGE_EFFECT_TEMPLATES,
  SIEGE_LASTING_TEMPLATES,
  SIEGE_KEYWORD_RULES,
  isSiegePlayable,
  siegeScriptOf,
  siegeLegendaryIssue,
  siegePactIssue,
  siegeTextLines,
  type Faction,
  type SiegeCard,
} from 'ffs-rules';

const root = resolve(dirname(fileURLToPath(import.meta.url)));
const assets = root;
const textsFile = resolve(root, 'data/card-texts.ts');

export const CARD_TYPES = ['Creature', 'Spell', 'Event', 'Enchantment', 'Relic', 'City'];

/** A relic is the one card that may be free — its lowest cost. */
const RELIC_MIN_COST = 0;

/** The most a day gives without ramp — the attacker's Sunday. */
const RICHEST_DAY = 6;

const FACTIONS = [
  { id: 'gaian', name: 'Gaian', ink: '#4CAF50', deep: '#14351A' },
  { id: 'darkLegion', name: 'Dark Legion', ink: '#9C5BD6', deep: '#231038' },
  { id: 'redBanner', name: 'Red Banner', ink: '#E0483F', deep: '#3A1210' },
  { id: 'houseOfNobles', name: 'House of Nobles', ink: '#3F8BE0', deep: '#0F2540' },
  { id: 'empire', name: 'The Empire', ink: '#DCCFAF', deep: '#3A342A' },
  // factionless — a relic belongs to no one
  { id: 'none', name: 'Neutral', ink: '#98A2B8', deep: '#1C2230' },
  // most artworks are cut-outs: they stand on the faction's map parchment,
  // as on Arcmage's own cards (arcmage-mirror.mjs crops it from its frames)
].map((f) => ({ ...f, backdrop: resolve(assets, 'backdrops', `${f.id}.webp`) }));

const numeric = (v: string | null): number | null => (/^\d+$/.test(v ?? '') ? Number(v) : null);
const isToken = isTokenCard;
/** The token cards — printed with the word TOKEN where a card has its cost:
 *  a token is never cast, an effect puts it on the board. */
const TOKEN_IDS = new Set(SIEGE_CARDS.filter(isTokenCard).map((c) => c.guid));

/** A set card as the pipeline sees it — its print is `<guid>.webp`. */
export function toPipelineCard(c: ArcmageSnapshotCard): Card {
  return {
    id: c.guid,
    // the pill says TOKEN — "Swordsman Soldier Token" prints as "Swordsman Soldier"
    name: isToken(c) ? c.name.replace(/\s+token$/i, '') : c.name,
    faction: c.faction,
    type: c.type,
    subTypes: c.subTypes,
    // a city is never cast
    cost: c.type === 'City' ? null : c.cost,
    attack: numeric(c.attack),
    defense: numeric(c.defense),
    text: c.ruleText,
    art: resolve(assets, c.imageArt),
    set: setOfCard(c.guid),
    // the artwork's licence asks for the artist, the source and the licence
    // on every copy; one of our own cards prints only what its record says
    credit: isOwnCard(c.guid)
      ? [c.artist ? `Art: ${c.artist}` : null, c.artworkLicensor || null].filter((line): line is string => !!line)
      : [c.artist ? `Art: ${c.artist}` : 'Art: unknown', [c.artworkLicensor || null, 'CC BY-SA 4.0'].filter(Boolean).join(' · ')],
  };
}

function asSiegeCard(p: Pick<Proposal, 'name' | 'faction' | 'type' | 'subTypes' | 'cost' | 'attack' | 'defense' | 'text'>): SiegeCard {
  return {
    id: 'proposal',
    name: p.name,
    cost: p.type === 'City' ? 0 : p.cost,
    factions: [p.faction as Faction],
    types: [p.type],
    subTypes: p.subTypes,
    rarity: 'common',
    attack: p.attack,
    defense: p.defense,
    ruleText: p.text,
  };
}

/** The designed creatures' stat totals by cost — the size a body may have. */
function bodyBudget(): Map<number, number> {
  const max = new Map<number, number>();
  for (const c of SIEGE_CARDS) {
    if (c.type !== 'Creature' || isToken(c) || !DESIGNED_FACTIONS.includes(c.faction) || c.cost == null) continue;
    const total = (numeric(c.attack) ?? 0) + (numeric(c.defense) ?? 0);
    max.set(c.cost, Math.max(max.get(c.cost) ?? 0, total));
  }
  return max;
}

/** The gate — review one proposal: the card script first, then shape and size. */
export function reviewProposal(p: Proposal): Review {
  const errors: string[] = [];
  const warnings: string[] = [];
  const card = asSiegeCard(p);

  for (const issue of siegeScriptOf(card).issues) errors.push(`card script — ${issue}`);
  if (!p.name.trim()) errors.push('a card needs a name');

  if (p.type === 'City') {
    if (p.defense == null || p.defense < 5 || p.defense > 15) errors.push('a city needs a wall (defense) of 5–15');
    if (p.attack != null) errors.push('a city has no attack');
  } else {
    const minCost = p.type === 'Relic' ? RELIC_MIN_COST : 1;
    if (p.cost < minCost) errors.push(`cost must be at least ${minCost}`);
    // no cap — ramp pays past the day's mana — but such a card is a rare bomb
    if (p.cost > RICHEST_DAY) warnings.push(`cost ${p.cost} is past the richest day's mana (${RICHEST_DAY}) — it needs ramp; make it worth it`);
    // a relic belongs to no faction (any mana pays for it) — and nothing else is Neutral
    if (p.faction === 'none' && p.type !== 'Relic') errors.push('only a relic is Neutral — give the card a faction');
    const legendary = siegeLegendaryIssue(card);
    if (legendary) errors.push(legendary);
    const pact = siegePactIssue(card);
    if (pact) errors.push(pact);
    if (p.faction !== 'none' && p.type === 'Relic') errors.push('a relic is Neutral (faction none) — any mana pays for it');
    if (p.type === 'Creature') {
      if (p.attack == null || p.defense == null) errors.push('a creature needs attack and defense');
      else {
        if (p.attack < 0 || p.attack > 9) errors.push('attack must be 0–9');
        if (p.defense < 1 || p.defense > 9) errors.push('defense must be 1–9');
        const budget = bodyBudget().get(p.cost);
        if (budget != null && p.attack + p.defense > budget) {
          warnings.push(`body ${p.attack}/${p.defense} is bigger than any designed ${p.cost}-cost creature (max total ${budget})`);
        }
        if (p.attack === 0) warnings.push('0 attack — it never hits the wall');
      }
    } else {
      if (p.attack != null || p.defense != null) errors.push('a spell has no attack or defense');
      if (errors.length === 0 && !isSiegePlayable(card)) {
        errors.push(
          p.type === 'Relic'
            ? 'a relic needs its ability — a "Use:", "Sacrifice:" or "Equip:" line'
            : p.type === 'Enchantment'
              ? 'an enchantment stays on a creature — it needs an "Enchanted creature …" line'
              : 'a spell needs at least one effect line',
        );
      }
    }
  }
  if (errors.length === 0 && p.text.trim() === '' && p.type === 'Creature') warnings.push('no abilities — a plain body');
  return { errors, warnings };
}

const referenceLine = (c: ArcmageSnapshotCard): string => {
  const stats = c.type === 'Creature' ? ` ${c.attack}/${c.defense}` : c.type === 'City' ? ` wall ${c.defense}` : '';
  const cost = c.type === 'City' ? '' : ` · cost ${c.cost}`;
  return `- ${c.name} — ${c.type}${c.subTypes.length ? ` (${c.subTypes.join(' ')})` : ''}${cost}${stats}\n${c.ruleText
    .split('\n')
    .map((t) => `    ${t}`)
    .join('\n')}`;
};

/**
 * The designer's brief — stable for a given card set, so it caches: the
 * game in a paragraph, the whole vocabulary (from the engine's own tables)
 * and every designed card as a reference for power level and tone.
 */
export function cardDesignBrief(): string {
  const keywords = Object.entries(SIEGE_KEYWORD_RULES)
    .map(([keyword, rule]) => `- ${keyword.charAt(0).toUpperCase()}${keyword.slice(1)} — ${rule}`)
    .join('\n');
  const cityBonuses = SIEGE_CITY_TEMPLATES.map((t) => `- ${t.text}${t.note ? `   ${t.note}` : ''}`).join('\n');
  const effects = SIEGE_EFFECT_TEMPLATES.map((t) => `- ${t.text}   [target: ${t.target}] ${t.note}`).join('\n');
  const abilities = SIEGE_ABILITY_TEMPLATES.map((t) => `- ${t.text}   ${t.note}`).join('\n');
  const lasting = SIEGE_LASTING_TEMPLATES.map((t) => `- ${t.text}   [target: ${t.target}] ${t.note}`).join('\n');
  const reference = SIEGE_CARDS.filter((c) => DESIGNED_FACTIONS.includes(c.faction) && !isToken(c) && c.ruleText !== '')
    .map(referenceLine)
    .join('\n');
  return `You design cards for Fantasy Fire Siege, a weekly fantasy card game played by small friend groups.

THE GAME. Two players a week: one ATTACKS, one DEFENDS a castle. Five battle days. Each player has a hand of 7 cards for the whole week. Each player fields ONE city for the week, and that city gives their mana, all of it in the city's faction: the defender 1 on day one rising to 5 on day five, the attacker one more every day (2 rising to 6) — the head start for moving first. A card needs at least one mana of its own faction, so a hand is built around the faction of the city it is played with, and mana a card GIVES is how a card of another faction is played: in a faction the card NAMES, or in the BATTLEFIELD's faction — the faction of the city under siege, the same for both players (so for the defender it is their own colour, and for the attacker it is whatever colour the opponent's city has). A relic is paid with any mana. Unspent mana is lost at dusk. A card may cost more than a day gives — then it needs ramp to be cast, and it is a rare, game-changing card. The defender's city is also the wall: its defence is what the attacker must bring to 0 — and a city may carry one bonus for its defender (a richer city, a wall that mends, a moat). The attacker's city stays home and cannot be attacked. ONLY THE ATTACKER HAS CREATURES ON THE BOARD: the defender fields none and answers the attacker's host with spells — damage, destroy, weaken, freeze (a frozen creature does not attack that day) — and by raising the wall. A day is one turn each, the attacker first: the attacker casts creatures and spells (a creature attacks from the day it is cast); then the defender sees the whole host and casts their answers; at dusk every standing, unfrozen creature deals its attack to the wall. A creature dies when damage reaches its defence; wounds, freezes and one-day effects end at dusk, deaths are permanent. The attacker wins when the wall reaches 0, the defender wins by holding through day five. A creature on the board has no abilities to use — it attacks; everything else a card does happens when it is cast. A card the role cannot use (a creature in the defender's hand, removal in the attacker's) stays in hand, dead for the week. RAMP is on cards: a one-day burst of mana, or a cheap spell that makes the city give more mana every day. The player does not know in advance whether they attack or defend: a faction needs both creatures and buffs for the attack and answers for the defence, and a single card is good when it is clearly strong in one role.

THE CARD SCRIPT. A card's rules text is written in a strict vocabulary and is executed literally by the game engine. One ability per line. Use ONLY the forms below, with their exact wording — change only the numbers, the keyword, the subtype, the faction and the token's stats and name. Any other sentence makes the card invalid. Do not add reminder text.

Line forms by card type:
- Creature: a keyword line ("Flying, Focussed strike."), "Arrival: <effect>." (untargeted effects only, when it is cast), "Wounded: <effect>." (when it is dealt damage and lives), "Cannot be cast on <Day>." (a drawback — only worth naming a day the card could be paid on). Rarely an ABILITY line, "Once: <ability>." — used from the board, free, one time (the abilities are listed below). Only when the request asks for a card of TWO COLOURS: a first line "Pact: <Faction>." naming ANOTHER faction than the card's own — one mana of its cost must be that faction's, which a city never gives, so the card is hard to cast and may be well past the curve for its cost (cost 2 or more).
- Spell, Event: "<effect>." — one line per effect. All targeted effects of one card share a single target, so never mix enemy-target and own-target effects on one card. An effect marked [target: fallen] points at one of the attacker's own DEAD creatures on the board (never a token) — only those effects can; never put one beside an effect that targets a standing creature. An effect marked [target: either] points at one of the attacker's creatures whoever casts it; no other line of that card may target. A spell may be bound to ONE battle day by a last line "Cast only on <Day>." (Wednesday to Sunday) — a real drawback on any day but Sunday, when every answer is worth most; it pays for an effect a mana or two above the card's cost. A spell whose effect LASTS ("Your city gives N more mana each day.", "Creatures you cast arrive with a +1/+1 counter.") is a LEGENDARY EFFECT: type Spell with the sub-type "Legendary Effect", carrying only such lines. It stays in force for the week and a player has ONE at a time — a new one replaces it — so never count on two adding up.
- Enchantment: a card that STAYS on the creature it is cast at, for as long as that creature stands (it is gone when the creature dies or leaves). Every line is a lasting effect from the list below, written "Enchanted creature <…>." — either boons for one of the attacker's own creatures, or curses the defender puts on an enemy creature; never both on one card. An enchantment has no one-day effects.
- Relic: an object that STAYS on its owner's board once cast (casting does nothing else) and is used from there, on the owner's turn, for free. It has exactly ONE ability, untargeted effects only (but for one: it may give one of my creatures a keyword, "Target creature … gains <keyword> today."): "Use: <effect>." (usable once a day, every day) or "Sacrifice: <effect>." (usable once — the relic is gone). Further effects of the same ability follow as plain "<effect>." lines. A relic is always Neutral (faction none — any mana pays for it), has no attack or defense, cannot be attacked or targeted, and is the only card that may cost 0. An EQUIPMENT is a relic whose one ability is "Equip: Bearer <…>." with further "Bearer <…>." lines — boons only, from the lasting effects below: it is cast AT one of the attacker's creatures and stays on it; when its bearer dies it stays on the board and its owner moves it onto another creature for free, once a day. It cannot be removed, so it gives a little less than an enchantment of its cost; it costs at least 1.
- City: a wall (defense 5–15), no cost, and at most ONE line — a city bonus from the list below, in force all week for the player who DEFENDS with it. A city with a high wall (9 or more) has no line: the wall is its strength. The lower the wall, the stronger the bonus.

City bonuses (canonical wording — change only the number):
${cityBonuses}

Keywords:
${keywords}

Effects (canonical wording):
${effects}

Creature abilities — a creature's "Once:" line only:
${abilities}

Lasting effects — for an Enchantment ("Enchanted creature …") and an Equipment ("Bearer …") only:
${lasting}

DESIGN RULES.
- Fit the artwork: what the picture shows decides what the card is and does.
- Keep it short: most cards have one or two lines. A keyword or a single clean ability beats a paragraph.
- Size by cost. A creature's attack + defence is roughly cost + 2; keywords and arrivals cost body. Removal is expensive.
- Each faction has a character, attacking and defending: The Empire — disciplined soldiers, focussed strike, tokens; defends with precise damage and walls. Dark Legion — undead, deadly; defends by destroying and weakening. Gaian — nature, big bodies, overrun, growth counters, flying beasts; defends with snares (freeze) and thorn walls. House of Nobles — knights, mana; defends by parley (freeze), walls and weakening every attacker at once. Red Banner — orcs and raiders, aggression, castle damage, tokens; defends with fire (damage) and sweepers.
- Every faction needs ANSWERS for its defending weeks: a spell that damages, destroys, weakens or freezes an attacker, raises the wall or shrinks every attacker. A freeze is cheap (it holds for one day); a kill costs more (it stops every later hit).
- Names are short and evocative; flavour is one line.

REFERENCE — every card designed so far (${DESIGNED_FACTIONS.map((f) => FACTIONS.find((x) => x.id === f)?.name ?? f).join(', ')}). Match this power level and tone:
${reference}
`;
}

/** `card:design --apply`: the approved variant becomes the card's entry in
 *  card-texts.ts (a changed creature body is written as a stat override). */
function applyProposal(card: Card, proposal: Proposal): string {
  const source = readFileSync(textsFile, 'utf8');
  const entry = new RegExp(`^  \\{ guid: '${card.id}',.*\\},$`, 'm');
  if (!entry.test(source)) throw new Error(`no entry for ${card.id} in card-texts.ts`);
  const printed = SIEGE_CARDS.find((c) => c.guid === card.id)!;
  const stats =
    card.type === 'Creature'
      ? (['attack', 'defense'] as const)
          .filter((k) => proposal[k] != null && proposal[k] !== numeric(printed[k]))
          .map((k) => `, ${k}: ${proposal[k]}`)
          .join('')
      : '';
  // a cost or a type of our own stays with the entry (card-texts.ts)
  const kept = (source.match(entry)![0].match(/, (?:cost: \d+|type: '[A-Za-z]+')/g) ?? []).join('');
  const next = `  { guid: '${card.id}', name: ${JSON.stringify(card.name)}, text: ${JSON.stringify(proposal.text)}${stats}${kept} },`;
  writeFileSync(textsFile, source.replace(entry, () => next));
  return 'run `npm run render` to print the new face.';
}

export default defineGame({
  name: 'Fantasy Fire Siege',
  factions: FACTIONS,
  types: CARD_TYPES,
  cards: () => SIEGE_CARDS.map(toPipelineCard),
  out: { prints: resolve(assets, 'print'), proposals: resolve(assets, 'proposals'), press: resolve(assets, 'press') },
  // the back of a card from the print shop: the app's mark on its wine red
  back: { picture: resolve(root, 'card-back.png'), color: '#5A1020' },

  // the face: every keyword with its one-line rule, then the other lines
  textLines: (card) => siegeTextLines({ types: [card.type], subTypes: card.subTypes, ruleText: card.text }),
  face(card): FaceParts {
    // every card names its set beside its faction — a proposal the set its file names (`set`),
    // and Vanilla's when it names none
    const { name } = CARD_SETS.find((set) => set.code === card.set) ?? cardSetOf(card.id);
    const mark = { name };
    if (card.type === 'City') return { mark, tag: 'CITY', badges: [{ label: 'WALL', value: String(card.defense ?? '–') }] };
    // a SHIFTING creature arrives as a rolled X/X — its print says X
    const shifting = /\bshifting\b/i.test(card.text);
    return {
      mark,
      // a token has no cost — the word takes its place
      ...(TOKEN_IDS.has(card.id) ? { tag: 'TOKEN' } : { gem: card.cost == null ? '' : String(card.cost) }),
      // the general token card stands for a token of any body — it prints none
      badges:
        card.type === 'Creature' && card.id !== TOKEN_CARD.guid
          ? [
              { label: 'ATTACK', value: shifting ? 'X' : String(card.attack ?? '–') },
              { label: 'DEFENCE', value: shifting ? 'X' : String(card.defense ?? '–') },
            ]
          : [],
    };
  },

  brief: cardDesignBrief,
  review: reviewProposal,
  // a token is made by an effect, never designed or cast — the gate is not for it
  checkable: (card) => !TOKEN_IDS.has(card.id),
  fixedNotes(card) {
    if (card.type === 'Creature') return [`Its printed body is ${card.attack}/${card.defense}. Keep it unless the design truly needs a different body.`];
    if (card.type === 'City') return [`Its wall is ${card.defense}; attack is null. The text is one city bonus, or empty for a wall of 9 or more.`];
    return ['attack and defense are null.'];
  },
  // a faction batch picks up the cards the siege could play once they have
  // a text: no tokens, no cities (a city has none)
  designable: (card) =>
    card.text === '' && card.type !== 'City' && !TOKEN_IDS.has(card.id) && card.cost != null && card.cost >= 1,
  apply: applyProposal,
});
