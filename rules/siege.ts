/**
 * The siege — the weekly game mode's engine: one attacks, one defends a
 * city, five battle days (Wed–Sun). Rules of record: docs/feat/siege.md.
 *
 * The setup: every player DRAFTS cities onto their roster (season-long)
 * and fields exactly ONE each week. A fielded city does two things:
 *   - it GIVES ITS OWNER'S MANA, in its own faction's colour — for the
 *     attacker and the defender alike;
 *   - the DEFENDER's city is also the WALL: its printed defence is what
 *     the attacker has to bring to 0 before Sunday ends. The attacker's
 *     city stays home — it is their supply base and cannot be attacked.
 *
 * MANA: every day each player gets mana from their own city, in that
 * city's colour — Wednesday 1, Thursday 2 … Sunday 5, the same for both
 * roles. The attacker's edge for moving first is the relics.
 * Loyalty is strict: every cast needs one mana of its own faction, so the
 * city you field decides which of your cards you can cast that week.
 * Mana from cards (the gem chests, spells) comes on top, in the colour the
 * card names — that is how a second colour is played — or in the
 * BATTLEFIELD's: the faction of the city under siege, for both sides. Neutral
 * cards (relics) are paid with any mana; RELIC mana (the Moonshine Ring)
 * pays for relics and nothing else. Unspent mana evaporates at
 * dusk. A player WITHOUT a city (it should not happen in a league week)
 * gets the same amount as OPEN mana: their first faction card of the day
 * gives all of it that card's colour.
 *
 * CARDS are read through the card script (siege-script.ts) — Fantasy Fire Siege's
 * own rules vocabulary. The text on a card is its definition; nothing is
 * guessed from prose.
 *
 * The host persists all week — but DAMAGE IS TEMPORARY: a bolt either kills
 * (permanent) or the creature is back to its printed stats next dawn,
 * and buffs wear off at dusk. Only DEATHS, +X/+Y counters, tokens and the
 * wall carry forward.
 *
 * ONLY THE ATTACKER HAS A BOARD. The defender fields no creatures: they
 * answer the attacker's host with spells — damage, destroy, weaken,
 * FREEZE (it does not attack today) — and raise the wall.
 *
 * BOTH SIDES PLAY ALL DAY, UNSEEN BY EACH OTHER. At midnight:
 *   1. the attacker's plays resolve, then the defender's — whoever played
 *      earlier. A defender's effect reaches only creatures that stood on
 *      the board the day BEFORE: one cast today hits once, unanswered.
 *   2. dusk — every standing, unfrozen creature hits the wall with its
 *      attack (also one cast today); survivors heal.
 *
 * RAMP is on cards: a spell's one-day burst ("Gain N … mana today"), a
 * spell that makes the city give more every day, a gem chest. A card
 * your role cannot cast (a creature in the defender's hand, removal in
 * the attacker's) stays in hand — it has no other use.
 *
 * PURE TypeScript. No DB, no clock, no platform imports.
 */

import { type Faction, FACTIONS, payCards } from './core.js';
import {
  SIEGE_BATTLEFIELD,
  SIEGE_EVERY_FACTION,
  SIEGE_FACTION_LABEL,
  SIEGE_LEGENDARY,
  isSiegeLasting,
  isSiegeLegendary,
  siegeDayRefusal,
  siegeEffectSummary,
  siegeEffectTarget,
  siegeEffectIsIt,
  siegeScriptOf,
  type SiegeAbilityHead,
  type SiegeCityBonus,
  type SiegeEffect,
  type SiegeKeyword,
  type SiegeLastingEffect,
  type SiegeNeutralised,
} from './siege-script.js';

/** Every castle starts the week at this defence when its card carries no
 *  printed one (the pool's cities all do — 5–15). */
export const CITY_DEFENCE = 10;

// ── cards ─────────────────────────────────────────────────────────────────────

/** One card as the siege sees it: the payment shape plus the printed
 *  stats and the rules text (card script) that defines it. */
export interface SiegeCard {
  id: string;
  name?: string;
  /** Printed resource cost (cities cost no resources — they stand). */
  cost: number;
  factions: Faction[];
  types: string[];
  subTypes: string[];
  rarity: 'common' | 'uncommon' | 'rare';
  /** Printed stats — numeric only ('X' creatures classify inert). */
  attack: number | null;
  defense: number | null;
  ruleText: string;
}

const factionOf = (card: SiegeCard): Faction => card.factions.find((f) => f !== 'none') ?? 'none';

// ── roles (what a card does in a siege) ───────────────────────────────────────

/** Unconditional removal reads as this much damage to the auto-pilots. */
const LETHAL = 99;

/** A card's part in the siege. For spells the kind is the TARGETING class —
 *  `bolt` points at an enemy creature, `buff` at one of mine, `rite` at one
 *  of my FALLEN creatures, `ward` raises the defended wall, `order` needs
 *  no target — and `effects` is what actually resolves. */
export type SiegeRole =
  | { kind: 'creature'; attack: number; defence: number }
  | { kind: 'bolt'; damage: number; effects: SiegeEffect[] }
  | { kind: 'buff'; attack: number; defence: number; effects: SiegeEffect[] }
  | { kind: 'rite'; effects: SiegeEffect[] }
  | { kind: 'ward'; defence: number; effects: SiegeEffect[] }
  | { kind: 'order'; effects: SiegeEffect[] }
  /** Stays on the board; `use` resolves when it is used — once a day, or
   *  once for good when it is sacrificed. */
  | { kind: 'relic'; use: SiegeEffect[]; sacrifice: boolean }
  /** EQUIPMENT — a relic cast AT one of my creatures: it stays on it
   *  (`boons`), lies loose when the bearer leaves and is moved by a use. */
  | { kind: 'equipment'; boons: SiegeLastingEffect[] }
  | { kind: 'city'; defence: number; faction: Faction; bonuses: SiegeCityBonus[] }
  | { kind: 'inert' };

type SpellRole = Extract<SiegeRole, { effects: SiegeEffect[] }>;

/** The targeting class of a list of effects (one spell, one ability). */
function spellRoleOf(effects: SiegeEffect[]): SpellRole {
  const targets = effects.map(siegeEffectTarget);
  if (targets.includes('foe') || targets.includes('any')) {
    let damage = 0;
    for (const e of effects) {
      if (e.kind === 'damage') damage += e.amount;
      if (e.kind === 'weaken' || e.kind === 'curse') damage += e.defence;
      if (e.kind === 'destroy') damage += LETHAL;
    }
    return { kind: 'bolt', damage, effects };
  }
  // a BREAK reads as a buff until a side casts it (`siegeRoleFor`)
  if (targets.includes('own') || targets.includes('either')) {
    let attack = 0;
    let defence = 0;
    for (const e of effects) {
      if (e.kind === 'pump' || e.kind === 'counter' || e.kind === 'attach') {
        attack += e.attack;
        defence += e.defence;
      }
    }
    return { kind: 'buff', attack, defence, effects };
  }
  if (targets.includes('fallen')) return { kind: 'rite', effects };
  if (effects.every((e) => e.kind === 'wall')) {
    return { kind: 'ward', defence: effects.reduce((sum, e) => sum + (e.kind === 'wall' ? e.defence : 0), 0), effects };
  }
  return { kind: 'order', effects };
}

/** Card → siege role, read from its script (siege-script.ts). A city is
 *  the wall (when defended); a spell without an effect takes no part. */
export function siegeRoleOf(card: SiegeCard): SiegeRole {
  if (card.types.includes('City')) {
    if (card.defense == null) return { kind: 'inert' };
    return { kind: 'city', defence: card.defense, faction: factionOf(card), bonuses: siegeScriptOf(card).city };
  }
  if (card.types.includes('Creature')) {
    if (card.attack == null || card.defense == null) return { kind: 'inert' };
    return { kind: 'creature', attack: card.attack, defence: card.defense };
  }
  if (card.types.includes('Relic')) {
    const { use, sacrifice, equip } = siegeScriptOf(card);
    if (equip.length > 0) return { kind: 'equipment', boons: equip };
    return use.length === 0 ? { kind: 'inert' } : { kind: 'relic', use, sacrifice };
  }
  const { effects } = siegeScriptOf(card);
  if (effects.length === 0) return { kind: 'inert' };
  return spellRoleOf(effects);
}

/**
 * A card's role AS THIS SIDE CASTS IT. A spell may hold a line for each
 * role ("Deal 1 damage to target creature." / "Deal 1 damage to the enemy
 * castle."): the defender aims it at a creature, the attacker has nothing
 * to aim at — for them it is an untargeted `order`. The engine, the
 * pilots and the client's Cast all read this, so nobody is asked for a
 * target the cast would not use.
 */
export function siegeRoleFor(card: SiegeCard, defending: boolean): SiegeRole {
  const role = siegeRoleOf(card);
  if (!isSiegeAimed(role)) return role;
  // a BREAK points at an enemy creature when the defender casts it
  if (defending && role.effects.some((e) => siegeEffectTarget(e) === 'either')) return { kind: 'bolt', damage: 0, effects: role.effects };
  const mine = role.effects.filter((e) => siegeEffectForRole(e, defending) == null);
  // … nor for damage to ANY target, which is the castle's unless they point
  // at a creature of theirs (the play's target is then read all the same)
  if (mine.length === 0 || mine.some((e) => siegeEffectTarget(e) !== 'none' && (defending || siegeEffectTarget(e) !== 'any'))) return role;
  return { kind: 'order', effects: role.effects };
}

/** Does this role's cast carry a creature — a standing one (`bolt`,
 *  `buff`) or a fallen one (`rite`)? */
export function isSiegeAimed(role: SiegeRole): role is Extract<SiegeRole, { kind: 'bolt' | 'buff' | 'rite' }> {
  return role.kind === 'bolt' || role.kind === 'buff' || role.kind === 'rite';
}

/** Can `creature` be pointed at as a FALLEN target by `actorId` — one of
 *  their own, dead, and a card (a token is gone with its death)? */
export function isSiegeFallenTarget(creature: Pick<SiegeCreature, 'cardId' | 'userId' | 'dead'>, actorId: string): boolean {
  return creature.dead && creature.userId === actorId && !isSiegeTokenId(creature.cardId);
}

/** Does this card take part in a siege at all? */
export function isSiegePlayable(card: SiegeCard): boolean {
  return siegeRoleOf(card).kind !== 'inert';
}

/** The pool filter — every card the siege can actually play: cities (the
 *  roster you field weekly), creatures with printed stats and spells with
 *  an effect, each with a cost. There is no cost cap: a card past the
 *  day's mana is paid with ramp (and is rare). The card catalogue, the
 *  draft pool and the practice deal all hold these only. */
export function isSiegeDraftable(card: SiegeCard): boolean {
  const role = siegeRoleOf(card);
  if (role.kind === 'inert') return false;
  if (role.kind === 'city') return true;
  return card.cost != null;
}

// ── keywords ──────────────────────────────────────────────────────────────────

/** A creature's printed keywords. */
export function keywordsOf(card: SiegeCard): SiegeKeyword[] {
  if (!card.types.includes('Creature')) return [];
  return [...siegeScriptOf(card).keywords];
}

// ── the day (when a side may act) ─────────────────────────────────────────────

/** A battle day: `open` — BOTH sides play, unseen by each other, until
 *  midnight; `done` — the day is fought (the practice room's reveal, and
 *  the end of the week). */
export type SiegeWindow = 'open' | 'done';

/** Sunday — the week's last battle day (0 = Wednesday). */
export const SIEGE_LAST_DAY = 4;

// ── boards ────────────────────────────────────────────────────────────────────

/** A creature standing (or fallen) on the attacker's board. `attack`/`defence` are the
 *  PRINTED stats (+ permanent counters) — damage and buffs are day-local
 *  and never stored; only death is permanent. */
export interface SiegeCreature {
  cardId: string;
  name?: string;
  userId: string;
  /** When it hit the board. */
  day: number;
  attack: number;
  defence: number;
  dead: boolean;
  /** It holds a +X/+Y COUNTER — what "target creature with a +1/+1
   *  counter" asks for. Lost with the body when it is bounced. */
  countered?: boolean;
  keywords: SiegeKeyword[];
  subTypes: string[];
  /** A COPY (a token) — the card it is a copy of: whose face it shows. */
  copyOf?: string;
  /** Its card's faction — what a HATE spell reads ("Destroy all Gaian
   *  creatures."). A token has its maker's; a relic's token has none. */
  faction?: Faction;
  /** Put onto the board by an effect — no card of the hand behind it. */
  token?: boolean;
  /** A token's kind — its label and the body it was made with
   *  (`siegeTokenKind`: "Soldier 1/1"). A counter changes the body, never
   *  the kind: it names the token's printed card, where the set has one. */
  tokenKind?: string;
  /** Its `Fallen:` line — what resolves when it dies. */
  fallen?: SiegeEffect[];
  /** Its `Wounded:` line — what resolves when it is dealt damage and lives. */
  wounded?: SiegeEffect[];
  /** Its `Breach:` line — what resolves each dusk it hits the castle. */
  breach?: SiegeEffect[];
  /** A CURSE holds it ("Enchanted creature cannot attack.") — it attacks
   *  at no dusk while it stands. */
  bound?: boolean;
  /** AFTERLIFE — its once-a-week return is spent. A fresh week starts
   *  with a fresh state, so the flag needs no reset. */
  afterlifeUsed?: boolean;
  /** SERVANT — the day it last answered for another creature. */
  servantDay?: number;
  /** Its ABILITY — used from the board (`head`: one time, once a day, or
   *  by dying for it). `used` — a `Once:` that was used; `usedDay` — the
   *  last day a `Use:` was used: that day the creature does not attack. A
   *  bounced creature that is cast again has its ability anew. */
  ability?: SiegeEffect[];
  head?: SiegeAbilityHead;
  used?: boolean;
  usedDay?: number;
}

/**
 * A card ATTACHED to a creature of the host — an ENCHANTMENT (a boon of
 * the attacker's, a curse of the defender's) or an EQUIPMENT (the
 * attacker's relic). While it is on a creature its effects are part of
 * that creature's printed stats and keywords, like a counter. An
 * enchantment leaves with its creature; an equipment lies LOOSE
 * (`bearerId` null) until its owner moves it onto another.
 */
export interface SiegeAttachment {
  cardId: string;
  name?: string;
  /** Who cast it — a curse's owner is the defender. */
  userId: string;
  /** When it hit the board. */
  day: number;
  /** The creature it is on — null: an equipment lying loose. */
  bearerId: string | null;
  equipment: boolean;
  effects: SiegeLastingEffect[];
  /** The last day it was cast or moved (an equipment moves once a day). */
  usedDay: number | null;
  /** Off the board for good — an enchantment whose creature left. */
  gone: boolean;
  /** What the card gave its bearer — taken back exactly when an equipment
   *  moves or an enchantment is broken. A curse's is what it TOOK: below 0. */
  gave: { attack: number; defence: number; keywords: SiegeKeyword[] };
}

/** A relic on the ATTACKER's board, beside the host — not a creature:
 *  it does not fight and cannot be targeted. It stays until it is
 *  sacrificed. The defender plays none. */
export interface SiegeRelic {
  cardId: string;
  name?: string;
  userId: string;
  /** When it hit the board. */
  day: number;
  /** The last day it was used (null = never) — once a day. */
  usedDay: number | null;
  /** Sacrificed — off the board for good. */
  gone: boolean;
}

/**
 * A COUNTERSPELL that was cast ("Neutralise the next … your opponent
 * casts.") — it waits for the opponent's NEXT cards: the attacker's for
 * what the defender plays the same day, the defender's for the attacker's
 * next day. The first card of its kind cast there is paid, spent and does
 * nothing. It is `spent` once it sprang or the day it covered
 * ended (`siegeWaiting`).
 */
export interface SiegeCounterspell {
  cardId: string;
  name?: string;
  userId: string;
  /** The day it was cast, and the slot of the play that cast it. */
  day: number;
  slot: number;
  what: SiegeNeutralised;
  /** Cast as a SPELL — while it waits the opponent is not told (the read
   *  models hide its play). An `Arrival:` counterspell is printed on a
   *  creature that stands on the board for all to read. */
  hidden: boolean;
  spent: boolean;
}

/** The week's mutable state: the wall's remaining strength, the
 *  attacker's host (the fallen kept for the graveyard view) and both
 *  sides' relics. */
export interface SiegeState {
  cityId: string;
  cityName?: string;
  cityFaction: Faction;
  /** Wall remaining — 0 or less means the city has FALLEN. */
  wall: number;
  /** The defended city's bonus for its defender — in force all week. */
  bonuses: SiegeCityBonus[];
  /** THE CASTLE'S BONUS IS OFF — a suppress (card-script.md): the city's
   *  one line does nothing. `bonusOffUntil` is the LAST battle day it does
   *  nothing (a cast or an ability during the day: that day; a `Breach:`: it
   *  resolves at dusk, so the NEXT one — that night's thorns and rebuild
   *  included); `bonusOffForGood`: the whole week. */
  bonusOffUntil?: number;
  bonusOffForGood?: boolean;
  creatures: SiegeCreature[];
  relics: SiegeRelic[];
  /** The cards attached to the host's creatures, and loose equipment. */
  attachments: SiegeAttachment[];
  /** RAMP — the extra mana each side's city gives every day (user id →
   *  amount), raised by "Your city gives N more mana each day". It counts
   *  from the dawn after it was cast. */
  income: Record<string, number>;
  /** IN FORCE — every gain of that ramp with the card it came from, in
   *  the order it landed: what the board shows for each player. A player
   *  holds at most ONE Legendary Effect (`via: 'legendary'`): a new one
   *  replaces it, and its ramp goes with it. */
  inForce: SiegeInForce[];
  /** The counterspells cast this week — waiting, sprung and lapsed. */
  counterspells: SiegeCounterspell[];
  /** Every hand card that was CAST this week (user id → card ids) — the
   *  exchange leaves these where they are. */
  cast: Record<string, string[]>;
  /** The week's hand moves (a fetch, the exchange), over the roster the
   *  week was locked with (`SiegeDayInput.rosters`): `fetched` — sideboard
   *  cards that are in hand; `benched` — hand cards that are in the
   *  sideboard. User id → card ids. `siegeHandNow` reads them. */
  fetched: Record<string, string[]>;
  benched: Record<string, string[]>;
  /** The last spell or event each side CAST this week (user id → the
   *  card) — what a repeat casts again. Never a creature, a relic or
   *  an attached card. */
  lastSpell: Record<string, SiegeCard>;
  fell: boolean;
}

/** One lasting gain of a city's ramp and where it came from. */
export interface SiegeInForce {
  /** Whose city gives more. */
  userId: string;
  /** The card it came from. */
  cardId: string;
  name?: string;
  /** The battle day it was gained — it counts from the next dawn. */
  day: number;
  amount: number;
  /** WHAT lasts: absent — the city gives `amount` more mana each day (the
   *  ramp); `forge` — its owner's relics cost `amount` less; `blessing` —
   *  every creature its owner casts arrives with a +amount/+amount counter. */
  what?: 'forge' | 'blessing' | 'masons' | 'hostBuff';
  /** How: a `legendary` effect (a spell that stays in force — one per
   *  player), a plain `spell` (none in our set: a spell whose effect
   *  lasts is a Legendary Effect), a creature's `arrival`, `fallen` or `breach` line, its
   *  `ability`, or an `relic`'s use. */
  via: 'legendary' | 'spell' | 'arrival' | 'fallen' | 'breach' | 'ability' | 'relic';
}

/** What `userId`'s relics (and equipment) cost LESS to cast right now —
 *  the forges in force for them (a Legendary Effect: one at a time). The
 *  engine, the pilot and the read models all price a relic with it. */
export function siegeRelicDiscount(state: Pick<SiegeState, 'inForce'>, userId: string): number {
  return state.inForce.reduce((sum, f) => sum + (f.userId === userId && f.what === 'forge' ? f.amount : 0), 0);
}

/** The counter a creature `userId` casts right now arrives with — the
 *  blessing in force for them (a Legendary Effect: one at a time). */
export function siegeBlessing(state: Pick<SiegeState, 'inForce'>, userId: string): SiegeInForce | undefined {
  return state.inForce.find((f) => f.userId === userId && f.what === 'blessing');
}

export interface SiegeCityInput {
  id: string;
  name?: string;
  faction: Faction;
  /** The printed defence — the wall the week starts with. */
  defence: number;
  /** What the city gives its DEFENDER all week (its one line; none for a
   *  plain high wall). */
  bonuses?: SiegeCityBonus[];
}

/** A city card as the week's objective — wall, colour and bonus. */
export function siegeCityOf(card: SiegeCard, fallbackDefence = CITY_DEFENCE): SiegeCityInput {
  return {
    id: card.id,
    name: card.name,
    faction: factionOf(card),
    defence: card.defense ?? fallbackDefence,
    bonuses: card.types.includes('City') ? siegeScriptOf(card).city : [],
  };
}

export function siegeInitialCity(city: SiegeCityInput): SiegeState {
  return {
    bonuses: city.bonuses ?? [],
    cityId: city.id,
    cityName: city.name,
    cityFaction: city.faction,
    wall: city.defence,
    bonusOffUntil: undefined,
    bonusOffForGood: false,
    creatures: [],
    relics: [],
    attachments: [],
    income: {},
    inForce: [],
    counterspells: [],
    cast: {},
    fetched: {},
    benched: {},
    lastSpell: {},
    fell: false,
  };
}

/** A token's id — deterministic, so replays rebuild the same board:
 *  (source card, day, the play's slot, nth). */
export function siegeTokenId(sourceId: string, day: number, key: number, nth: number): string {
  return `token:${sourceId}:${day}:${key}:${nth}`;
}

export const isSiegeTokenId = (id: string): boolean => id.startsWith('token:');

/** What a token IS — the label and the body its effect names. */
export const siegeTokenKind = (label: string, attack: number, defence: number): string => `${label} ${attack}/${defence}`;

// ── plays ────────────────────────────────────────────────────────────────────

/** `cast` — a card from the hand; `use` — a relic on the board. */
export type SiegePlayAction = 'cast' | 'use';

/** One play. `slot` is its position within the day across BOTH sides —
 *  the order it was made in; a side's plays resolve in it. Bolts carry the
 *  enemy targets, buffs their own, everything else none. A spell with
 *  several targeted lines carries ONE target PER LINE, in printed order —
 *  an `It …` line shares the line before it and asks for no pick of its
 *  own (`siegePickCount`). */
export interface SiegePlayInput {
  userId: string;
  slot: number;
  card: SiegeCard;
  /** Default: a cast. */
  action?: SiegePlayAction;
  /** Board ids (card or token ids), one per targeted line, in printed order. */
  targetCardIds?: string[];
}

export interface SiegeDayInput {
  /** Which battle day this is (0 = Wednesday … 4 = Sunday). */
  day: number;
  /** The day's plays — each side's in slot order. The engine resolves the
   *  attacker's first, then the defender's, whoever played earlier. */
  plays: SiegePlayInput[];
  /** False while the day is still open: the plays resolve, dusk does not.
   *  Default: the day is fought. */
  fought?: boolean;
  /** The colour of the city each player fielded (user id → faction) — it
   *  gives that player's mana. A player without an entry has open mana. */
  mana?: Record<string, Faction>;
  /** What SHIFTING rolls are seeded with — the same seed, card and day
   *  roll the same X on every replay (a league week passes its week and
   *  attacker, the solo siege its deal). Default ''. */
  seed?: string;
  /** Each side's ROSTER for the week — the hand and the sideboard as they
   *  were fielded (user id → card ids, in their order). A fetch and the
   *  exchange move cards between the two, for the week
   *  (`SiegeState.fetched` / `benched`); without a roster a side has no
   *  sideboard. */
  rosters?: Record<string, SiegeRoster>;
}

/** A side's fielded hand and sideboard — card ids, in order. */
export interface SiegeRoster {
  hand: string[];
  sideboard: string[];
}

/**
 * A side's hand and sideboard AS THE WEEK STANDS: the roster with the
 * week's fetches and exchanges laid over it. The hand lists the roster's
 * cards first, then what came from the sideboard; cast cards stay in the
 * hand list (the services drop them by what was played).
 */
export function siegeHandNow(state: Pick<SiegeState, 'fetched' | 'benched'>, userId: string, roster: SiegeRoster | undefined): SiegeRoster {
  const fetched = state.fetched[userId] ?? [];
  const benched = state.benched[userId] ?? [];
  const hand = roster?.hand ?? [];
  const sideboard = roster?.sideboard ?? [];
  return {
    hand: [...hand.filter((id) => !benched.includes(id)), ...sideboard.filter((id) => fetched.includes(id))],
    sideboard: [...sideboard.filter((id) => !fetched.includes(id)), ...hand.filter((id) => benched.includes(id))],
  };
}

/** SHIFTING — the X a creature arrives as, 1 to 4: a hash of the seed,
 *  the card and the day, so a replay rolls the same. */
export function siegeShiftRoll(seed: string, cardId: string, day: number): number {
  let h = 0x811c9dc5;
  for (const ch of `${seed}:${cardId}:${day}`) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193) >>> 0;
  return (h % 4) + 1;
}

/** One day's settled story — what the boards show. */
export interface SiegeDayEvent {
  slot: number;
  /** The subject — the target for bolts/buffs, the creature for joins. */
  cardId?: string;
  /** A DUSK outcome's creature, by name (a play names its card in
   *  `playedName`). */
  cardName?: string;
  /** The card the play came FROM — the hand marks it cast. Undefined for
   *  dusk outcomes, which are not plays. */
  playedCardId?: string;
  /** That card's name — WHY a creature was hit: the spell that did it. */
  playedName?: string;
  /** That card's type ("Creature", "Enchantment", … — "Legendary Effect"
   *  for a spell that is one). */
  playedType?: string;
  userId: string;
  kind:
    | 'fizzled'
    | 'joined'
    /** A relic on the board was used. */
    | 'used'
    | 'wounded'
    | 'killed'
    | 'strengthened'
    | 'walled'
    /** A creature is held for the day — it does not attack. */
    | 'frozen'
    /** A creature went back to its owner's hand (a token: gone). */
    | 'returned'
    /** The defended CITY kept a creature's hit off the wall at dusk. */
    | 'repelled'
    | 'breakthrough'
    /** A counterspell was cast — it waits for the opponent's next card. */
    | 'set'
    /** A cast was NEUTRALISED by a counterspell: paid, spent, nothing happened. */
    | 'neutralised'
    /** A counterspell's turn passed without a card to catch. */
    | 'lapsed';
  text: string;
}

export interface SiegeDayResult {
  day: number;
  /** Attack that reached the city this day. */
  damage: number;
  /** Attack the defender's spells stopped this day (their credit): the
   *  attack of creatures killed or frozen, and what reductions took off. */
  stopped: number;
  /** Wall AFTER this day (≤ 0 = fallen). */
  wall: number;
  /** Wall raised today. */
  wallGain: number;
  fell: boolean;
  events: SiegeDayEvent[];
  /** The creatures frozen today (board ids) — they thaw at dusk. */
  frozen: string[];
  /** The cards sent back to their owner's hand today (a bounce). */
  returned: string[];
  /** PEACE — creatures deal no damage to the castle for the rest of this day. */
  peace: SiegePeace | null;
  /** TOLLS — what each side's spells cost MORE for the rest of this day
   *  (user id → mana; absent: nothing). */
  toll: Record<string, number>;
  /** What stands over the WHOLE HOST today — the effects that point at
   *  nobody (a sweeper's −1/−0, peace, a host-wide buff or keyword), each
   *  with the card it came from. The board shows them until the next dawn. */
  inEffect: SiegeInEffect[];
  /** Every standing creature as the day's plays left it — today's stats
   *  (buffs, wounds, weakenings) and keywords (grants included), before
   *  dusk heals them back to the print. Keyed by board id. */
  live: Record<string, SiegeLiveStats>;
  /** What the day GAVE each side: the day's mana plus their city's ramp. */
  dayMana: Record<string, number>;
  /** Each side's mana left after today's plays (dusk evaporates it) —
   *  keyed by faction, `relic` and `open` (the day's own mana while it
   *  has no colour yet). */
  pools: Record<string, Record<string, number>>;
  /** The colour of each side's day mana: their city's — or, for a player
   *  without a city, the one their first faction card gave it (absent
   *  while that mana is still open). */
  colours: Record<string, Faction>;
}

/** An effect over the whole host today, and the card it came from. */
export interface SiegeInEffect {
  cardId: string;
  name?: string;
  /** Who cast it. */
  userId: string;
  /** The effect in script words ("attackers −1/−0"). */
  text: string;
}

/** A card that changed a creature today, and what it did to it. */
export interface SiegeCause {
  cardId: string;
  name?: string;
  did: 'weakened' | 'wounded' | 'strengthened' | 'frozen';
}

/** A creature's stats and keywords TODAY — day effects included. */
export interface SiegeLiveStats {
  attack: number;
  defence: number;
  keywords: SiegeKeyword[];
  /** SHIELD — still up: the next spell that would kill or freeze it today
   *  does nothing. */
  shield: boolean;
  /** FRENZY — it dies at this dusk. */
  doomed: boolean;
  /** The cards that changed it today — WHY its stats are not the print's,
   *  or why it is held. */
  by: SiegeCause[];
}

export interface SiegeWeekResult {
  /** The attacker's side: total attack that reached the city. */
  damage: number;
  /** The defender's side: total attack their spells stopped. */
  stopped: number;
  /** The wall as the week ended (0 once fallen). */
  wall: number;
  /** Whether the city fell — the attacker wins; else the defender holds. */
  fell: boolean;
  /** The day the city fell (null = held all week). */
  fellOnDay: number | null;
  days: SiegeDayResult[];
}

// ── the castle (fantasy football: draft cities, start ONE weekly) ────────────


// ── mana ──────────────────────────────────────────────────────────────────────

/** Mana without a colour yet — what a player WITHOUT a city gets; a pool
 *  key beside the factions. */
export const SIEGE_OPEN_MANA = 'open';
/** Mana that pays for casting a RELIC and nothing else — a pool key of
 *  its own, so no faction card and no loyalty ever draws on it. */
export const SIEGE_RELIC_MANA = 'relic';
export type SiegeMana = Faction | typeof SIEGE_OPEN_MANA | typeof SIEGE_RELIC_MANA;
/** A player's mana for the day: named colours (the city's first of all),
 *  OPEN mana for a player without a city, and RELIC mana. */
export type SiegePool = Map<SiegeMana, number>;

/** A player's mana on `day` (0 = Wednesday): 1 … 5, the same for both
 *  roles. The attacker's edge for moving first is not mana — it is the
 *  relics, which only they play. */
export function siegeDayMana(day: number): number {
  return day + 1;
}

/** A player's pool at dawn: the day's mana in the colour of the city they
 *  fielded (`city`) — or, without a city, as OPEN mana. Evaporates at
 *  dusk. */
export function siegePoolAtStart(day: number, city?: Faction | null, income = 0): SiegePool {
  const colour: SiegeMana = city && city !== 'none' ? city : SIEGE_OPEN_MANA;
  return new Map([[colour, siegeDayMana(day) + income]]);
}

/**
 * Pay `card`'s printed cost from `pool` — mutating it on success, leaving
 * it untouched on failure. The ONE payment rule of the siege:
 *   - a faction card needs one mana of its own faction (loyalty), the rest
 *     from anything. OPEN mana (a player without a city) takes the colour
 *     of the first faction card cast with it — all of it at once;
 *   - a Neutral card (a relic) is paid with any mana: named colours go
 *     first, then open mana — the most flexible mana is kept longest;
 *   - RELIC mana pays for a relic only, and goes before everything
 *     else there (it is the narrowest); no other card can touch it;
 *   - a PACT card (card-script.md) needs one mana of its pact's faction
 *     as well — two colours in one cost, and nothing stands in for it;
 *   - a card that costs 0 is free and sets nothing;
 *   - `extra` changes the print's cost for this cast: a RANGED target's
 *     surcharge, a city's discount (negative) or tax — never below 0.
 */
export function siegePay(card: SiegeCard, pool: SiegePool, extra = 0): boolean {
  if (extra !== 0) return siegePay({ ...card, cost: Math.max(0, card.cost + extra) }, pool);
  if (card.cost <= 0) return true;
  const open = pool.get(SIEGE_OPEN_MANA) ?? 0;
  const faction = factionOf(card);
  if (faction !== 'none') {
    const coloured = new Map<Faction, number>();
    for (const [key, amount] of pool) if (key !== SIEGE_OPEN_MANA && key !== SIEGE_RELIC_MANA) coloured.set(key, amount);
    if (open > 0) coloured.set(faction, (coloured.get(faction) ?? 0) + open);
    // a PACT: one unit in the second colour, paid first — the rest is the
    // card's own loyalty and its generic part
    const pact = siegeScriptOf(card).pact;
    if (pact) {
      if ((coloured.get(pact) ?? 0) <= 0) return false;
      const rest = new Map(coloured);
      rest.set(pact, rest.get(pact)! - 1);
      if (!payCards([{ ...card, cost: card.cost - 1 }], rest)) return false;
      coloured.clear();
      for (const [key, amount] of rest) coloured.set(key, amount);
    } else if (!payCards([card], coloured)) return false;
    // a faction card never draws on relic mana — it stays as it was
    const forRelics = pool.get(SIEGE_RELIC_MANA);
    pool.clear();
    for (const [key, amount] of coloured) pool.set(key, amount);
    if (forRelics != null) pool.set(SIEGE_RELIC_MANA, forRelics);
    return true;
  }
  const relic = card.types.includes('Relic');
  let total = 0;
  for (const [key, amount] of pool) if (relic || key !== SIEGE_RELIC_MANA) total += amount;
  if (card.cost > total) return false;
  const plain = (k: SiegeMana): boolean => k !== SIEGE_OPEN_MANA && k !== SIEGE_RELIC_MANA;
  const order: SiegeMana[] = [
    ...(relic ? [SIEGE_RELIC_MANA as SiegeMana] : []),
    ...[...pool.keys()].filter(plain).sort((x, y) => (pool.get(y) ?? 0) - (pool.get(x) ?? 0)),
    SIEGE_OPEN_MANA,
  ];
  let need = card.cost;
  for (const key of order) {
    const take = Math.min(need, pool.get(key) ?? 0);
    if (take > 0) pool.set(key, (pool.get(key) ?? 0) - take);
    need -= take;
  }
  return true;
}

/** The pool entry a mana effect fills: the colour it names — or, for
 *  BATTLEFIELD mana, the faction of the city under siege (`battlefield`).
 *  A battlefield without a faction (no castle — it should not happen)
 *  gives OPEN mana. */
export function siegeManaColour(colour: Faction | typeof SIEGE_BATTLEFIELD, battlefield: Faction): SiegeMana {
  const faction = colour === SIEGE_BATTLEFIELD ? battlefield : colour;
  return faction === 'none' ? SIEGE_OPEN_MANA : faction;
}

/** Could `card` be paid from `pool`? (read-only) */
export function siegeCanPay(card: SiegeCard, pool: SiegePool, extra = 0): boolean {
  return siegePay(card, new Map(pool), extra);
}

/** Total mana in a pool (the UI's number). */
export function siegeManaTotal(pool: Map<string, number>): number {
  let total = 0;
  for (const amount of pool.values()) total += amount;
  return total;
}


// ── the defended city's bonus ─────────────────────────────────────────────────

/** The bonus of `kind` a city holds, if it does. */
export function siegeBonus<K extends SiegeCityBonus['kind']>(
  bonuses: readonly SiegeCityBonus[],
  kind: K,
): Extract<SiegeCityBonus, { kind: K }> | undefined {
  return bonuses.find((b): b is Extract<SiegeCityBonus, { kind: K }> => b.kind === kind);
}

/** Is the city's bonus disabled on `day`? — a suppress laid on it (null
 *  day: no day, so no). */
export function siegeBonusOff(
  state: Pick<SiegeState, 'bonusOffUntil' | 'bonusOffForGood'>,
  day: number | null | undefined,
): boolean {
  return day != null && (state.bonusOffForGood === true || (state.bonusOffUntil ?? -1) >= day);
}

/** The city's bonuses IN FORCE on `day` — a suppress has them disabled:
 *  the day its cast or ability named, through the next day when a `Breach:`
 *  laid it, or for the week (`for good`). Every reader of the city's bonus
 *  reads this — the dusk plan, the costs, the thorns and the rebuild. */
export function siegeBonusesInForce(
  state: Pick<SiegeState, 'bonuses' | 'bonusOffUntil' | 'bonusOffForGood'>,
  day: number,
): SiegeCityBonus[] {
  return siegeBonusOff(state, day) ? [] : state.bonuses;
}

/**
 * What the defended city changes about the cost of a side's NEXT cast
 * today — the defender's first spell is cheaper (`discount`), the
 * attacker's first creature dearer (`tax`). `cast` counts what that side
 * has cast today. A ranged target's surcharge comes on top.
 */
export function siegeCastExtra(
  bonuses: readonly SiegeCityBonus[],
  defending: boolean,
  kind: SiegeRole['kind'],
  cast: { spells: number; creatures: number },
): number {
  const spell = kind === 'bolt' || kind === 'buff' || kind === 'rite' || kind === 'ward' || kind === 'order';
  if (defending && spell && cast.spells === 0) return -(siegeBonus(bonuses, 'discount')?.amount ?? 0);
  if (!defending && kind === 'creature' && cast.creatures === 0) return siegeBonus(bonuses, 'tax')?.amount ?? 0;
  return 0;
}

/** PEACE over a day — whose hits it does not hold: the tribes every Peace
 *  cast today leaves out (empty: it holds everybody). */
export interface SiegePeace {
  except: string[];
}

/** FOCUSSED STRIKE — what it deals to the castle cannot be prevented: not by
 *  Peace, a calm Wednesday, a palisade, a pass or a ward. (What keeps it
 *  from ATTACKING still does: a freeze, a curse, a moat, fatigue.) */
export const siegeUnpreventable = (c: { keywords?: readonly SiegeKeyword[]; gained?: readonly SiegeKeyword[] }): boolean =>
  !!c.keywords?.includes('focussed strike') || !!c.gained?.includes('focussed strike');

/** DUAL ATTACK — the day it arrives, or GAINS it, a creature deals double. */
export const siegeDualAttacks = (c: { day: number; keywords: readonly SiegeKeyword[]; gained?: readonly SiegeKeyword[] }, day: number): boolean =>
  (c.day === day && c.keywords.includes('dual attack')) || !!c.gained?.includes('dual attack');

/** Does `peace` hold this creature? */
export const siegePeaceHolds = (peace: SiegePeace | null | undefined, c: { subTypes?: readonly string[]; keywords?: readonly SiegeKeyword[]; gained?: readonly SiegeKeyword[] }): boolean =>
  !!peace && !siegeUnpreventable(c) && !peace.except.some((tribe) => c.subTypes?.some((s) => s.toLowerCase() === tribe.toLowerCase()));

/** A standing creature of the attacker's, as the dusk plan needs it. */
export interface SiegeDuskEntry {
  cardId: string;
  /** Its attack TODAY. */
  attack: number;
  /** Its attack without the day's effects — a creature with none today
   *  that has some by its print was WEAKENED to nothing. */
  printed?: number;
  /** The day it joined the board. */
  day: number;
  /** Its printed keywords. */
  keywords: readonly SiegeKeyword[];
  /** The keywords it holds for TODAY alone (a `Wounded:` line, a spell). */
  gained?: readonly SiegeKeyword[];
  /** Its tribes — a Peace may leave one out. */
  subTypes?: readonly string[];
  frozen: boolean;
  /** A curse holds it — it does not attack (`SiegeCreature.bound`). */
  bound?: boolean;
  /** It used its `Use:` ability today — it does not attack. */
  rested?: boolean;
}

/** What a creature does at dusk: how much it deals to the castle, and —
 *  when that is nothing — why. */
export interface SiegeDuskHit {
  cardId: string;
  attack: number;
  deals: number;
  why: null | 'frozen' | 'cursed' | 'rested' | 'arrived' | 'fatigued' | 'alone' | 'weakened' | 'small' | 'crowded' | 'calm' | 'peace';
}

/**
 * THE DUSK — who of the attacker's standing creatures hits the castle
 * today, and for how much. The one rule the engine, the auto-pilots and
 * the client's forecast share:
 *   - a frozen creature does not attack; nor one a curse holds (`bound`);
 *   - CHARGE: that creature attacks only when another one does (another
 *     charger will do);
 *   - DUAL ATTACK: double the attack on the day it arrives;
 *   - FOCUSSED STRIKE: the palisade, the pass, the calm and Peace below do
 *     not prevent its hit;
 *   - MOAT: nobody attacks the day they arrive;
 *   - FATIGUE: that creature does not attack the day it arrives;
 *   - PALISADE: a creature with attack N or less deals nothing;
 *   - PASS: only the N hardest hitters get through;
 *   - CALM: nothing damages the castle on Wednesday;
 *   - PEACE (a spell, `opts.peace`): no creature damages the castle today
 *     (but those of a tribe it leaves out).
 *   - WEAKENED: a creature the day's effects left with no attack deals
 *     nothing (it is in the plan when `printed` says it has some otherwise).
 * An INFILTRATOR is not stopped by the moat, the palisade or the pass (it
 * takes no place in it). Creatures with no attack by their print are left out.
 */
export function siegeDuskPlan(
  bonuses: readonly SiegeCityBonus[],
  day: number,
  entries: SiegeDuskEntry[],
  opts: { peace?: SiegePeace | null } = {},
): SiegeDuskHit[] {
  const moat = !!siegeBonus(bonuses, 'moat');
  const small = siegeBonus(bonuses, 'palisade')?.maxAttack ?? -1;
  const limit = siegeBonus(bonuses, 'pass')?.limit ?? Infinity;
  const calm = !!siegeBonus(bonuses, 'calm') && day === 0;
  const infiltrators = new Set(entries.filter((c) => c.keywords.includes('infiltrate')).map((c) => c.cardId));
  const passes = new Set(entries.filter((c) => c.keywords.includes('infiltrate') || siegeUnpreventable(c)).map((c) => c.cardId));
  const plan: SiegeDuskHit[] = entries
    .filter((c) => c.attack > 0 || (c.printed ?? 0) > 0)
    .map((c) => {
      const today = c.day === day;
      const sneaks = infiltrators.has(c.cardId);
      const why: SiegeDuskHit['why'] = c.frozen
        ? 'frozen'
        : c.bound
          ? 'cursed'
          : c.rested
            ? 'rested'
          : today && moat && !sneaks
          ? 'arrived'
          : today && c.keywords.includes('fatigue')
            ? 'fatigued'
            : c.attack <= 0
              ? 'weakened'
              : c.attack <= small && !sneaks && !siegeUnpreventable(c)
                ? 'small'
                : null;
      // DUAL ATTACK — double, the day it arrives
      const swing = Math.max(0, c.attack) * (siegeDualAttacks(c, day) ? 2 : 1);
      return { cardId: c.cardId, attack: swing, deals: why ? 0 : swing, why };
    });
  // CHARGE — together or not at all: somebody else must attack today (what
  // the palisade turns away did attack)
  const marching = new Set(plan.filter((h) => h.why == null || h.why === 'small').map((h) => h.cardId));
  const chargers = new Set(entries.filter((c) => c.keywords.includes('charge')).map((c) => c.cardId));
  for (const hit of plan) {
    if (marching.size > 1 || !marching.has(hit.cardId) || !chargers.has(hit.cardId)) continue;
    hit.deals = 0;
    hit.why = 'alone';
  }
  // the pass: the hardest hitters get through, the rest find no room — an
  // infiltrator and a focussed striker pass anyway and take no place
  const through = plan.filter((h) => h.why == null && !passes.has(h.cardId)).sort((a, b) => b.attack - a.attack);
  for (const hit of through.slice(limit === Infinity ? through.length : limit)) {
    hit.deals = 0;
    hit.why = 'crowded';
  }
  if (calm || opts.peace) {
    const of = new Map(entries.map((c) => [c.cardId, c]));
    for (const hit of plan) {
      const c = of.get(hit.cardId)!;
      if (hit.why == null && !siegeUnpreventable(c) && (calm || siegePeaceHolds(opts.peace, c))) {
        hit.deals = 0;
        hit.why = calm ? 'calm' : 'peace';
      }
    }
  }
  return plan;
}

/** Why the city kept a creature's hit off the wall — the dusk line. */
const REPELLED: Record<'small' | 'crowded' | 'calm' | 'peace', string> = {
  peace: 'peace — it deals nothing today',
  small: 'too small for this wall — it deals nothing',
  crowded: 'no room at the wall — it does not get through',
  calm: 'the city is calm on Wednesday — it deals nothing',
};

// ── the day ───────────────────────────────────────────────────────────────────

/** The defender's auto-pilots (the sparring partner, the league's) spend
 *  a PEACE on a dusk that would deal this much — or end the week, or Sunday's. */
export const SIEGE_PEACE_SWING = 5;

/** Token-id keys for what a creature's own lines make (a play's tokens
 *  use its slot): a Fallen line resolves once, a Breach line once a day. */
const FALLEN_KEY = 900_001;
const BREACH_KEY = 900_002;
const WOUNDED_KEY = 900_003;

const matchesSubTypes = (creature: SiegeCreature, subTypes: string[] | null): boolean =>
  !subTypes || creature.subTypes.some((s) => subTypes.includes(s.toLowerCase()));

/** Only the attacker has creatures — what the engine says to a defender's
 *  creature, and to any effect that needs a host the caster cannot have. */
export const SIEGE_NO_HOST = 'the defender fields no creatures';

/** Relics stand on the attacker's board — the defender has no board,
 *  so they neither cast nor use one. */
export const SIEGE_NO_RELIC = 'the defender plays no relics';

/**
 * Why `effect` holds nothing for this ROLE (null = the role can use it) —
 * whatever is on the board. The attacker has the creatures: everything
 * that makes or strengthens a host is theirs, everything that answers one
 * (and the wall) is the defender's. A castle strike is the attacker's —
 * unless the card hits THE castle whoever casts it.
 */
export function siegeEffectForRole(effect: SiegeEffect, defending: boolean): string | null {
  switch (effect.kind) {
    case 'pump':
    case 'counter':
    case 'grant':
    case 'buff':
    case 'keyword':
    case 'token':
    case 'shield':
    case 'copy':
    case 'gain':
    case 'perish':
    case 'grow':
    case 'frenzy':
    case 'attach':
    case 'attach keyword':
    case 'hostBuff':
      return defending ? SIEGE_NO_HOST : null;
    case 'damage':
      return defending || effect.any || effect.mine ? null : SIEGE_NO_HOST;
    case 'weaken':
    case 'destroy':
    case 'freeze':
    case 'bounce':
    case 'edict':
    case 'wipe':
    case 'blast':
    case 'curse':
    case 'bind':
      return defending ? null : SIEGE_NO_HOST;
    case 'wall':
    case 'aura':
    case 'peace':
      return defending ? null : 'only the defended castle has a wall';
    case 'ram':
      return defending && !effect.whoever ? 'only the attacker strikes a castle' : null;
    case 'mana':
    case 'relic mana':
    case 'income':
    case 'rebuildEachDusk':
    case 'hostBuff':
      return null;
    case 'break':
      // the attacker's creature either way — freed of curses, or stripped of boons
      return null;
    case 'neutralise':
      // only the attacker casts creatures — a creature counterspell is the defender's
      return effect.what === 'creature' && !defending ? SIEGE_NO_HOST : null;
    case 'fetch':
    case 'exchange':
    case 'repeat':
      return null;
    case 'strike':
    case 'withdraw':
    case 'raise':
    case 'revive':
      return defending ? SIEGE_NO_HOST : null;
    case 'charge':
      return defending ? SIEGE_NO_HOST : null;
    case 'toll':
      // it falls on what the opponent casts the SAME day — and the
      // attacker's plays have resolved before the defender's
      return defending ? 'the attacker casts nothing more today' : null;
    case 'suppress':
      // only the defended castle carries a bonus — the attacker's stays home
      return defending ? 'only the defended castle has a bonus' : null;
    case 'blessing':
      return defending ? SIEGE_NO_HOST : null;
    case 'forge':
    case 'rewind':
      return defending ? SIEGE_NO_RELIC : null;
  }
}

/** The board as a legality check needs it: today, and the attacker's host
 *  as it stands (sanctuary reads the day, a bodyguard the host). */
export interface SiegeBoardNow {
  day: number;
  host: readonly Pick<SiegeCreature, 'cardId' | 'userId' | 'dead' | 'keywords' | 'day' | 'faction' | 'countered'>[];
  /** How many cards each side's sideboard holds right now (user id →
   *  count) — a fetch and the exchange need one; not given, they are not
   *  judged. */
  sideboards?: Record<string, number>;
  /** The cards attached to the host — a break needs an enchantment of the
   *  opponent's on its target; not given, it is not judged. */
  attachments?: readonly Pick<SiegeAttachment, 'bearerId' | 'userId' | 'equipment' | 'gone'>[];
  /** How many relics of each side were USED today and still stand
   *  (user id → count) — a rewind needs one; not given, it is not judged. */
  relicsUsed?: Record<string, number>;
  /** The enemy castle's bonuses IN FORCE (a suppress already counted) —
   *  a suppress needs one to disable; not given, it is not judged. */
  bonuses?: readonly SiegeCityBonus[];
}

/** The enchantments a BREAK of `actorId`'s would destroy on `cardId`: the
 *  opponent's — curses for the attacker, boons for the defender. */
export function siegeBreakable<A extends Pick<SiegeAttachment, 'bearerId' | 'userId' | 'equipment' | 'gone'>>(attachments: readonly A[], actorId: string, cardId: string): A[] {
  return attachments.filter((a) => !a.gone && !a.equipment && a.bearerId === cardId && a.userId !== actorId);
}

/**
 * Why `effect` cannot be used by `actorId` right now (null = it can) — the
 * ONE legality rule, checked before a play pays; the engine, the services
 * and the client's highlight all read it. `target` is the pointed-at
 * creature — standing, or for a `fallen` effect (siege-script.ts) one of
 * the actor's DEAD creatures, the only effects that may point at the dead;
 * `keywords` what it holds NOW (its print unless
 * given). A destroy or freeze condition reads the creature's PRINTED stats
 * (counters included, day buffs and wounds not). A flyer cannot be frozen;
 * damage and destroy do nothing to an INDESTRUCTIBLE creature. With the
 * `board` (the day and the host as it stands) the rule also knows
 * the GENERAL RULE — both sides play unseen, so an enemy effect reaches
 * only creatures that stood on the board the day before — SANCTUARY (one
 * day more) and BODYGUARD (while one stands, enemy spells target
 * bodyguards only); the engine always passes it.
 */
export function siegeEffectRefusal(
  effect: SiegeEffect,
  actorId: string,
  defending: boolean,
  target: SiegeCreature | undefined,
  keywords: readonly SiegeKeyword[] | undefined = target?.keywords,
  board?: SiegeBoardNow,
): string | null {
  const role = siegeEffectForRole(effect, defending);
  if (role) return role;
  const aim = siegeEffectTarget(effect);
  // `either` — only the attacker has creatures: mine, or the enemy's
  // `any` too — but the attacker may point at nobody: then it is the castle's
  const side = aim === 'either' ? (defending ? 'foe' : 'own') : aim === 'any' ? (defending ? 'foe' : target ? 'own' : 'none') : aim;
  if (side === 'none') {
    // the edict needs somebody to fall
    if (effect.kind === 'edict' && board && !board.host.some((c) => !c.dead && c.day < board.day)) return 'no creature to fall';
    // … and the wipe somebody it can kill
    if ((effect.kind === 'wipe' || effect.kind === 'blast') && board) {
      const hated = effect.kind === 'wipe' ? effect.faction : undefined;
      const reached = board.host.filter((c) => !c.dead && c.day < board.day && !c.keywords.includes('indestructible'));
      if (!reached.some((c) => !hated || c.faction === hated)) return hated ? `no ${SIEGE_FACTION_LABEL[hated] ?? hated} creature to fall` : 'no creature to fall';
    }
    // a fetch and the exchange need a sideboard with a card in it
    if ((effect.kind === 'fetch' || effect.kind === 'exchange') && board?.sideboards && !(board.sideboards[actorId]! > 0)) return 'your sideboard is empty';
    // the charge needs a host
    if (effect.kind === 'charge' && board && !board.host.some((c) => !c.dead && c.userId === actorId)) return 'no host to charge';
    // a buff for the GROWN needs one that has
    if (effect.kind === 'buff' && effect.countered && board && !board.host.some((c) => !c.dead && c.userId === actorId && c.countered)) return 'no creature of yours has a +1/+1 counter';
    // a rewind needs a relic that was used today
    if (effect.kind === 'rewind' && board?.relicsUsed && !(board.relicsUsed[actorId]! > 0)) return 'no relic of yours was used today';
    // a suppress needs a bonus that does something: a plain wall, or the
    // disable already laid, holds none
    if (effect.kind === 'suppress' && board?.bonuses && board.bonuses.length === 0) return 'no castle bonus to disable';
    return null;
  }
  if (side === 'fallen') {
    // one of MY dead creatures — a token has no card to come back
    return target && isSiegeFallenTarget(target, actorId) ? null : 'no fallen creature of yours there';
  }
  if (!target || target.dead) return side === 'foe' ? 'no enemy creature there' : 'no creature of mine there';
  if (side === 'foe' && target.userId === actorId) return 'no enemy creature there';
  if (side === 'own' && target.userId !== actorId) return 'no creature of mine there';
  if (side === 'foe') {
    // both sides play unseen: what arrived today is not there for the enemy
    if (board && target.day >= board.day) return 'it arrived today — it can be answered from tomorrow';
    if (board && keywords?.includes('sanctuary') && target.day === board.day - 1) return 'sanctuary — it cannot be targeted the day after it arrives';
    if (
      board &&
      !keywords?.includes('bodyguard') &&
      board.host.some((c) => !c.dead && c.day < board.day && c.cardId !== target.cardId && c.userId === target.userId && c.keywords.includes('bodyguard'))
    ) {
      return 'a bodyguard stands in the way';
    }
  }
  if ((effect.kind === 'damage' || effect.kind === 'destroy') && keywords?.includes('indestructible')) {
    return 'indestructible — damage and destroy do nothing to it';
  }
  if (effect.kind === 'destroy') {
    if (effect.countered && !target.countered) return 'it has no +1/+1 counter';
    if (effect.maxAttack != null && target.attack > effect.maxAttack) return `its attack is above ${effect.maxAttack}`;
    if (effect.maxDefence != null && target.defence > effect.maxDefence) return `its defence is above ${effect.maxDefence}`;
  }
  if (effect.kind === 'grant' && effect.countered && !target.countered) return 'it has no +1/+1 counter';
  if (effect.kind === 'break' && board?.attachments && siegeBreakable(board.attachments, actorId, target.cardId).length === 0) return 'no enemy enchantment on it';
  if (effect.kind === 'bind' && keywords?.includes('flying')) return 'a flyer cannot be held';
  if (effect.kind === 'freeze') {
    if (keywords?.includes('flying')) return 'a flyer cannot be frozen';
    if (effect.maxAttack != null && target.attack > effect.maxAttack) return `its attack is above ${effect.maxAttack}`;
  }
  return null;
}

/**
 * How many targets a spell's (or an ability's) cast asks for as `defending`
 * casts it: one per targeted line; an `It …` line shares the line before
 * it, an enchantment's lasting lines share the creature it is cast at, and
 * the other role's lines ask for nothing.
 */
export function siegePickCount(effects: SiegeEffect[], defending: boolean): number {
  let count = 0;
  let lasting = false;
  for (const effect of effects) {
    if (siegeEffectForRole(effect, defending) != null) continue;
    if (isSiegeLasting(effect)) {
      if (!lasting) count++;
      lasting = true;
      continue;
    }
    if (siegeEffectIsIt(effect) || siegeEffectTarget(effect) === 'none') continue;
    count++;
  }
  return count;
}

/**
 * The targeted line that asks for pick `n` (0-based) — so the client can
 * check one pick's legality while the others are still open. Null: the
 * spell has no such line.
 */
export function siegeLineEffect(effects: SiegeEffect[], defending: boolean, n: number): SiegeEffect | null {
  let count = 0;
  let lasting = false;
  for (const effect of effects) {
    if (siegeEffectForRole(effect, defending) != null) continue;
    if (isSiegeLasting(effect)) {
      if (!lasting) {
        lasting = true;
        if (count === n) return effect;
        count++;
      }
      continue;
    }
    if (siegeEffectIsIt(effect) || siegeEffectTarget(effect) === 'none') continue;
    if (count === n) return effect;
    count++;
  }
  return null;
}

/**
 * Why a whole play (a spell's effects, or one ability's effect) is refused:
 * nothing in it that this role can use, or one of its usable effects needs
 * a target it does not have. `targets` is ALIGNED with `effects` — one
 * entry per line, in printed order (an `It …` line repeats the entry before
 * it). Null = it resolves (effects for the other role are skipped).
 */
export function siegePlayRefusal(
  effects: SiegeEffect[],
  actorId: string,
  defending: boolean,
  targets: (SiegeCreature | undefined)[] = [],
  keywords?: readonly (readonly SiegeKeyword[] | undefined)[],
  board?: SiegeBoardNow,
): string | null {
  let usable = 0;
  let other: SiegeEffect | undefined;
  for (let i = 0; i < effects.length; i++) {
    const effect = effects[i]!;
    if (siegeEffectForRole(effect, defending) != null) {
      other ??= effect;
      continue;
    }
    usable++;
    const why = siegeEffectRefusal(effect, actorId, defending, targets[i], keywords?.[i] ?? targets[i]?.keywords, board);
    if (why) return why;
  }
  if (usable === 0) return (other && siegeEffectForRole(other, defending)) ?? 'nothing to do';
  return null;
}

/** Can this card NEVER be cast in this role — whatever the board holds? A
 *  defender's creature or relic, a spell whose every effect is the other role's.
 *  Such a card has no use this week. */
export function siegeNoUse(card: SiegeCard, defending: boolean): boolean {
  const role = siegeRoleOf(card);
  if (role.kind === 'creature' || role.kind === 'relic' || role.kind === 'equipment') return defending;
  if (role.kind === 'city' || role.kind === 'inert') return true;
  return role.effects.every((e) => siegeEffectForRole(e, defending) != null);
}

/**
 * Is this card one a side would FIELD in this role? Castable there
 * (`siegeNoUse`) — and not merely for a mana rider: a spell whose real
 * lines are the other role's and that only leaves this one a "Gain N
 * mana" (Sea Serpent: a creature counterspell and 1 mana) is the other
 * role's card. The practice deal reads it; a hand may still cast it.
 */
export function siegeFitsRole(card: SiegeCard, defending: boolean): boolean {
  if (siegeNoUse(card, defending)) return false;
  const role = siegeRoleOf(card);
  if (!('effects' in role)) return true;
  const mine = role.effects.filter((e) => siegeEffectForRole(e, defending) == null);
  const rider = (e: SiegeEffect): boolean => e.kind === 'mana' || e.kind === 'relic mana' || e.kind === 'income';
  return mine.length === role.effects.length || !mine.every(rider);
}

/** What a spell that targets a creature holding `keywords` costs on top
 *  of its print — RANGED: a spell that targets me costs 1 more. */
export function siegeTargetSurcharge(keywords: readonly SiegeKeyword[] | undefined): number {
  return keywords?.includes('ranged') ? 1 : 0;
}

/**
 * Why `actorId` cannot use the relic `card` on `day` (null = they can):
 * they defend (relics are the attacker's), it is not on their board, it
 * was already used today, or its ability holds nothing for them. An
 * EQUIPMENT is used by moving it: it needs `target`, a standing creature
 * of theirs that does not carry it (the day it is cast counts as its use);
 * so does a relic that gives a keyword.
 * A refused use costs nothing.
 */
export function siegeUseRefusal(
  state: SiegeState,
  card: SiegeCard,
  actorId: string,
  defending: boolean,
  day: number,
  /** ALIGNED with the ability's (or the relic's) effects — one entry per line. */
  targets: (SiegeCreature | undefined)[] = [],
  board?: SiegeBoardNow,
): string | null {
  if (defending) return SIEGE_NO_RELIC;
  const role = siegeRoleOf(card);
  if (role.kind === 'creature') {
    // a creature's ABILITY — it stands on my board and is ready (a
    // `Once:` not used yet, a `Use:` not used today); what it does needs
    // its own target. A REPEAT needs a spell to cast again, and that
    // spell's targets — the picks the ability's own lines leave over
    const creature = state.creatures.find((c) => c.cardId === card.id && c.userId === actorId && !c.dead);
    if (!creature?.ability?.length) return 'not on your board';
    if (creature.head === 'once' && creature.used) return 'already used';
    if (creature.head === 'use' && creature.usedDay === day) return 'already used today';
    const plain = creature.ability.filter((e) => e.kind !== 'repeat');
    if (plain.length > 0) {
      // aligned with the WHOLE ability — the repeat consumes no pick of its own
      const why = siegePlayRefusal(plain, actorId, defending, targets, undefined, board);
      if (why) return why;
    }
    if (plain.length < creature.ability.length) {
      const last = state.lastSpell[actorId];
      const spell = last ? siegeRoleFor(last, defending) : undefined;
      if (!spell || !('effects' in spell)) return 'no spell to repeat';
      const left = targets.slice(siegePickCount(plain, defending));
      const why = siegePlayRefusal(spell.effects, actorId, defending, left, undefined, board);
      if (why) return why;
    }
    return null;
  }
  if (role.kind === 'equipment') {
    // an EQUIPMENT is used by MOVING it onto another creature of mine
    const equipment = state.attachments.find((a) => a.cardId === card.id && a.userId === actorId && !a.gone);
    if (!equipment) return 'not on your board';
    if (equipment.usedDay === day) return 'already used today';
    const target = targets[0];
    if (!target || target.dead || target.userId !== actorId) return 'no creature of mine there';
    if (equipment.bearerId === target.cardId) return 'it carries that already';
    return null;
  }
  const relic = state.relics.find((a) => a.cardId === card.id && a.userId === actorId && !a.gone);
  if (role.kind !== 'relic' || !relic) return 'not on your board';
  if (relic.usedDay === day) return 'already used today';
  // what it does must have something to do — a fetch a sideboard, the
  // charge a host: a refused use spends nothing (a `Sacrifice:` stays)
  return siegePlayRefusal(role.use, actorId, defending, targets, undefined, board);
}

/**
 * Resolve one battle day against `state` (wall, the attacker's host) —
 * mutating it. Each side starts with the day's mana in the colour of its
 * city (`input.mana`). Plays pay in slot order (`siegePay`); a play that
 * needs a target checks it BEFORE paying (a fizzle keeps the mana).
 * Wounds, freezes and day buffs are local to the day — dusk uses the
 * current stats, then survivors heal back to their printed stats.
 */
export function resolveSiegeDay(
  state: SiegeState,
  attackerUserId: string,
  defenderUserId: string,
  input: SiegeDayInput,
): SiegeDayResult {
  const events: SiegeDayEvent[] = [];
  let wallGain = 0;
  let damage = 0;
  let stopped = 0;

  // day-local working copies: printed stats + today's wounds and buffs
  type Live = {
    base: SiegeCreature;
    attack: number;
    defence: number;
    dead: boolean;
    /** Held today — it does not attack at dusk. */
    frozen: boolean;
    /** SHIELD — the next spell that would kill or freeze it does nothing. */
    shield: boolean;
    /** FRENZY — it dies at dusk. */
    doomed: boolean;
    /** It came onto the board today — cast, made or revived: no effect of
     *  the defender's reaches it until tomorrow. */
    fresh: boolean;
    /** The cards that changed it today. */
    by: SiegeCause[];
  };
  /** Did `c` use its `Use:` ability today? Then it does not attack. */
  const rested = (c: Live): boolean => c.base.head === 'use' && c.base.usedDay === input.day;
  const board = new Map<string, Live>();
  for (const c of state.creatures) {
    board.set(c.cardId, { base: c, attack: c.attack, defence: c.defence, dead: c.dead, frozen: false, shield: false, doomed: false, fresh: false, by: [] });
  }
  // DAWN — AFTERLIFE: a creature that carries it and died stands again at
  // the first dawn after its death, once each week: its body as the board
  // has it (counters in), healed, no Arrival again — like the revival, it
  // is simply there. It counts for the swarm from this morning on.
  for (const c of state.creatures) {
    if (!c.dead || !c.keywords.includes('afterlife') || c.afterlifeUsed) continue;
    c.dead = false;
    c.afterlifeUsed = true;
    const live = board.get(c.cardId)!;
    live.dead = false;
    live.fresh = true;
    events.push({ slot: 0, cardId: c.cardId, ...(c.name ? { cardName: c.name } : {}), userId: c.userId, kind: 'strengthened', text: `afterlife — ${c.name} returns to the board at dawn — ${c.attack}/${c.defence}` });
  }
  // … and TIDE — the flood rises: every standing creature that carries it
  // gains +1/+0 at each dawn, for good. The dawn it is cast on is spent:
  // the first rise is the morning after.
  for (const c of state.creatures) {
    if (c.dead || !c.keywords.includes('tide')) continue;
    c.attack += 1;
    c.countered = true;
    const live = board.get(c.cardId)!;
    live.attack += 1;
    events.push({ slot: 0, cardId: c.cardId, ...(c.name ? { cardName: c.name } : {}), userId: c.userId, kind: 'strengthened', text: `tide — ${c.name} rises with the flood — ${live.attack}/${live.defence}` });
  }
  /** The cards a bounce sent back to hand today. */
  const returned: string[] = [];
  /** PEACE — from the cast on, no creature damages the castle today. */
  let peace: SiegePeace | null = null;
  /** What stands over the whole host today (`SiegeDayResult.inEffect`). */
  const inEffect: SiegeInEffect[] = [];
  /** SWARM — +1 attack for each OTHER standing creature of the owner's
   *  host; kept current as creatures join (`join`) and die (`kill`). */
  const swarming = (userId: string, except: string): Live[] =>
    [...board.values()].filter((c) => !c.dead && c.base.userId === userId && c.base.cardId !== except && c.base.keywords.includes('swarm'));
  const hostSize = (userId: string, except: string): number =>
    [...board.values()].filter((c) => !c.dead && c.base.userId === userId && c.base.cardId !== except).length;
  for (const c of board.values()) {
    if (!c.dead && c.base.keywords.includes('swarm')) c.attack += hostSize(c.base.userId, c.base.cardId);
  }
  const alive = (cardId: string | undefined): Live | undefined => {
    const b = cardId ? board.get(cardId) : undefined;
    return b && !b.dead ? b : undefined;
  };
  /** The creature a play points at — standing or fallen: the legality
   *  rule (`siegeEffectRefusal`) says which of the two an effect takes. */
  const pointed = (cardId: string | undefined): Live | undefined => (cardId ? board.get(cardId) : undefined);
  /** The creature each effect aims at: every targeted line takes the next
   *  pick, in printed order — "Target creature" twice asks for TWO picks,
   *  free to land on the same creature or on two. An `It …` line, and an
   *  enchantment's lasting lines, stay on the pick before them; the other
   *  role's lines take no pick at all. `any` damage, the attacker's, may
   *  go without one (it hits the castle). A refusal string when the picks
   *  do not fit the lines. */
  const aimsOf = (
    effects: SiegeEffect[],
    ids: string[],
    defending: boolean,
  ): { aims: { effect: SiegeEffect; target: Live | undefined }[]; used: number } | string => {
    const picks = ids.map(pointed);
    const aims: { effect: SiegeEffect; target: Live | undefined }[] = [];
    let next = 0;
    let previous: Live | undefined;
    let seen = false;
    for (const effect of effects) {
      if (siegeEffectForRole(effect, defending)) continue;
      if (isSiegeLasting(effect)) {
        // an enchantment is cast AT one creature: its first lasting line
        // takes the pick, every line after stays on it
        if (!seen && next < picks.length) {
          previous = picks[next++];
          seen = true;
        }
        aims.push({ effect, target: previous });
        continue;
      }
      const aim = siegeEffectTarget(effect);
      if (aim === 'none') {
        aims.push({ effect, target: undefined });
        continue;
      }
      if (siegeEffectIsIt(effect)) {
        if (!seen) return 'an "It" line has no targeted line before it';
        aims.push({ effect, target: previous });
        continue;
      }
      if (aim === 'any' && !defending && next >= picks.length) {
        aims.push({ effect, target: undefined });
        continue;
      }
      // a line without a pick (none were sent) aims at nothing — the
      // legality rule names what is missing ("no enemy creature there")
      const target = next < picks.length ? picks[next++] : undefined;
      previous = target;
      seen = true;
      aims.push({ effect, target });
    }
    if (next < picks.length) return 'the spell does not take that many targets';
    return { aims, used: next };
  };
  const nameOf = (c: Live): string => c.base.name ?? 'the creature';

  // the defended city's bonus — in force all week, for its defender — or
  // DISABLED: a suppress (card-script.md) turns the city's one line off for
  // the day it names, through the next day when a Breach laid it, or for
  // the week. It can be laid MID-DAY, so everything after dawn reads the
  // city as it stands (`bonuses`); the dawn's mana is already drawn —
  // `cityIncome` was judged at the pool, a disable laid today does not
  // take it back, one laid yesterday keeps the whole day dry.
  const bonusesAt = (): readonly SiegeCityBonus[] => siegeBonusesInForce(state, input.day);
  let bonuses = bonusesAt();
  const cityIncome = siegeBonus(bonusesAt(), 'income')?.amount ?? 0;
  const sharpen = (): number => siegeBonus(bonuses, 'sharpen')?.amount ?? 0;
  const warded = (): boolean => !!siegeBonus(bonuses, 'warded');
  const calm = (): boolean => !!siegeBonus(bonuses, 'calm') && input.day === 0;
  /** Damage to the castle, as far as the city lets it through: nothing on
   *  a CALM Wednesday; a WARDED city is only hurt by creatures at dusk;
   *  under PEACE nothing a CREATURE deals counts (`by` — without one it is a
   *  spell's strike, the defender's own price among them: that still does). */
  const hitCastle = (amount: number, atDusk: boolean, by?: Live): number => {
    const who = by ? { ...by.base, gained: ownGrants.get(by.base.cardId) } : undefined;
    const through = !!who && siegeUnpreventable(who);
    const dealt = !through && (calm() || (who && siegePeaceHolds(peace, who)) || (warded() && !atDusk)) ? 0 : amount;
    state.wall -= dealt;
    damage += dealt;
    return dealt;
  };
  /** Why a hit on the castle did nothing. */
  /** TOLLS laid on a side's spells today (user id → mana more). */
  const toll: Record<string, number> = {};
  const cover = (by?: Live): string => (by && siegePeaceHolds(peace, by.base) ? 'peace holds today' : calm() ? 'the city is calm on Wednesday' : 'the city is warded');
  /** What each side has cast today — the city's discount and tax are for
   *  the FIRST spell / creature of the day. */
  const castToday = new Map<string, { spells: number; creatures: number }>([
    [attackerUserId, { spells: 0, creatures: 0 }],
    [defenderUserId, { spells: 0, creatures: 0 }],
  ]);

  // running pools — each side spends the day's mana in its city's colour
  const pools = new Map<string, SiegePool>([
    [attackerUserId, siegePoolAtStart(input.day, input.mana?.[attackerUserId], state.income[attackerUserId] ?? 0)],
    [defenderUserId, siegePoolAtStart(input.day, input.mana?.[defenderUserId], (state.income[defenderUserId] ?? 0) + cityIncome)],
  ]);
  // what the day gave each side — the day's mana plus the city's ramp
  const dayMana: Record<string, number> = {
    [attackerUserId]: siegeDayMana(input.day) + (state.income[attackerUserId] ?? 0),
    [defenderUserId]: siegeDayMana(input.day) + (state.income[defenderUserId] ?? 0) + cityIncome,
  };
  const colours: Record<string, Faction> = {};
  for (const userId of [attackerUserId, defenderUserId]) {
    const city = input.mana?.[userId];
    if (city && city !== 'none') colours[userId] = city;
  }
  /** Pay a card — and note the colour when it commits the day's mana. */
  const pay = (userId: string, card: SiegeCard, extra = 0): boolean => {
    const pool = pools.get(userId)!;
    const wasOpen = (pool.get(SIEGE_OPEN_MANA) ?? 0) > 0;
    if (!siegePay(card, pool, extra)) return false;
    if (wasOpen && !pool.has(SIEGE_OPEN_MANA) && !(userId in colours)) colours[userId] = factionOf(card);
    return true;
  };

  const buffs = new Map<string, { attack: number; defence: number; subTypes: string[] | null; countered?: true }[]>();
  const hostGrants = new Map<string, { keyword: SiegeKeyword; subTypes: string[] | null }[]>();
  const ownGrants = new Map<string, SiegeKeyword[]>();

  const keywordsNow = (c: Live): Set<SiegeKeyword> => {
    const out = new Set(c.base.keywords);
    for (const g of hostGrants.get(c.base.userId) ?? []) if (matchesSubTypes(c.base, g.subTypes)) out.add(g.keyword);
    for (const k of ownGrants.get(c.base.cardId) ?? []) out.add(k);
    return out;
  };

  type Emit = (kind: SiegeDayEvent['kind'], text: string, cardId?: string) => void;

  /** Would `c` still hit the castle at dusk? (the defender's credit for
   *  stopping it is counted once) */
  const marches = (c: Live): boolean => !c.dead && !c.frozen && !rested(c);

  /** The board as the legality rule reads it — today, the host as it stands. */
  const boardNow = (): SiegeBoardNow => ({
    day: input.day,
    host: [...board.values()].map((c) => c.base),
    bonuses: bonusesAt(),
    attachments: state.attachments,
    sideboards: Object.fromEntries([attackerUserId, defenderUserId].map((id) => [id, siegeHandNow(state, id, input.rosters?.[id]).sideboard.length])),
    relicsUsed: Object.fromEntries(
      [attackerUserId, defenderUserId].map((id) => [id, state.relics.filter((a) => a.userId === id && !a.gone && a.usedDay === input.day).length]),
    ),
  });

  /** A hand card was cast (paid) — the exchange leaves it where it is. */
  const markCast = (play: SiegePlayInput): void => {
    const list = (state.cast[play.userId] ??= []);
    if (!list.includes(play.card.id)) list.push(play.card.id);
  };
  /** Move `cardId` between `actor`'s hand and sideboard for the week — a
   *  card that goes back where the roster has it just loses its mark. */
  const toHand = (actor: string, cardId: string): void => {
    const benched = (state.benched[actor] ??= []);
    if (benched.includes(cardId)) state.benched[actor] = benched.filter((id) => id !== cardId);
    else (state.fetched[actor] ??= []).push(cardId);
  };
  const toSideboard = (actor: string, cardId: string): void => {
    const fetched = (state.fetched[actor] ??= []);
    if (fetched.includes(cardId)) state.fetched[actor] = fetched.filter((id) => id !== cardId);
    else (state.benched[actor] ??= []).push(cardId);
  };

  /** `c` is dead — for good: the swarm loses one, and its FALLEN line
   *  resolves for its owner. */
  const fall = (c: Live, emit: Emit): void => {
    c.dead = true;
    c.base.dead = true; // death is permanent
    for (const s of swarming(c.base.userId, c.base.cardId)) s.attack = Math.max(0, s.attack - 1);
    release(c.base.cardId);
    for (const effect of c.base.fallen ?? []) apply(effect, c.base.userId, undefined, emit, [c.base.cardId, FALLEN_KEY]);
  };

  // ── attachments: enchantments and equipment ON a creature ──

  /** The creature `cardId` left the board (dead, or bounced): its
   *  enchantments go with it, its equipment lies loose. */
  const release = (cardId: string): void => {
    // one that DIED stays under its skull and may be revived: what the cards
    // gave or took leaves its body with them (a bounced one is off the board)
    const dead = board.get(cardId)?.base;
    if (dead) dead.bound = false;
    for (const a of state.attachments) {
      if (a.gone || a.bearerId !== cardId) continue;
      if (dead) {
        dead.attack -= a.gave.attack;
        dead.defence -= a.gave.defence;
        dead.keywords = dead.keywords.filter((k) => !a.gave.keywords.includes(k));
      }
      if (a.equipment) {
        a.bearerId = null;
        a.gave = { attack: 0, defence: 0, keywords: [] };
      } else {
        a.gone = true;
      }
    }
  };

  /** Put a boon card on `c`: its stats and keywords become part of the
   *  creature's print — what it gave is noted, so a move takes back
   *  exactly that (a keyword the creature held already is not the card's). */
  const bestow = (a: SiegeAttachment, c: Live): void => {
    a.bearerId = c.base.cardId;
    for (const e of a.effects) {
      if (e.kind === 'attach') {
        c.base.attack += e.attack;
        c.base.defence += e.defence;
        c.attack += e.attack;
        c.defence += e.defence;
        a.gave.attack += e.attack;
        a.gave.defence += e.defence;
      } else if (e.kind === 'attach keyword' && !c.base.keywords.includes(e.keyword)) {
        c.base.keywords.push(e.keyword);
        a.gave.keywords.push(e.keyword);
      }
    }
  };

  /** Take a card off its bearer (an equipment is being moved, an
   *  enchantment was broken): the creature is its own size again — and dies when what is left of it cannot stand
   *  (a curse took the body the equipment was holding up). */
  const strip = (a: SiegeAttachment, emit: Emit): void => {
    const c = a.bearerId ? board.get(a.bearerId) : undefined;
    const gave = a.gave;
    a.bearerId = null;
    a.gave = { attack: 0, defence: 0, keywords: [] };
    if (!c || c.dead) return;
    // a curse on it had cut into what this card gave: that part of the cut
    // goes with the card, so lifting the curse later gives no more back
    // than the creature ever had
    let short = gave.attack - c.base.attack;
    for (const other of state.attachments) {
      if (short <= 0) break;
      if (other.gone || other.bearerId !== c.base.cardId || other.gave.attack >= 0) continue;
      const less = Math.min(short, -other.gave.attack);
      other.gave.attack += less;
      short -= less;
    }
    c.base.attack = Math.max(0, c.base.attack - gave.attack);
    c.attack = Math.max(0, c.attack - gave.attack);
    c.base.defence -= gave.defence;
    c.defence -= gave.defence;
    c.base.keywords = c.base.keywords.filter((k) => !gave.keywords.includes(k));
    // another card on it may give the same keyword — it does so now
    for (const other of state.attachments) {
      if (other.gone || other.bearerId !== c.base.cardId) continue;
      for (const e of other.effects) {
        if (e.kind === 'attach keyword' && !c.base.keywords.includes(e.keyword)) {
          c.base.keywords.push(e.keyword);
          other.gave.keywords.push(e.keyword);
        }
      }
    }
    if (c.defence <= 0 || c.base.defence <= 0) {
      emit('killed', `without ${a.name ?? 'its equipment'} ${nameOf(c)} cannot stand — it dies`, c.base.cardId);
      fall(c, emit);
    }
  };

  /** An ENCHANTMENT lands on `target` and stays: a boon grows one of the
   *  caster's creatures, a CURSE shrinks or holds an enemy's — for good. A
   *  curse that would kill or hold a SHIELDED creature does nothing. */
  const enchant = (card: SiegeCard, actor: string, target: Live, effects: SiegeLastingEffect[], emit: Emit): void => {
    const curse = effects.some((e) => e.kind === 'curse' || e.kind === 'bind');
    if (curse) {
      const drop = effects.reduce((sum, e) => sum + (e.kind === 'curse' ? e.defence : 0), 0);
      const lethal = drop > 0 && (target.defence - drop <= 0 || target.base.defence - drop <= 0);
      if ((lethal || effects.some((e) => e.kind === 'bind')) && shieldHolds(target, emit)) return;
    }
    const a: SiegeAttachment = {
      cardId: card.id,
      name: card.name,
      userId: actor,
      day: input.day,
      bearerId: target.base.cardId,
      equipment: false,
      effects,
      usedDay: input.day,
      gone: false,
      gave: { attack: 0, defence: 0, keywords: [] },
    };
    state.attachments.push(a);
    if (!curse) {
      bestow(a, target);
      emit('strengthened', `attached — ${nameOf(target)} is now ${target.base.attack}/${target.base.defence}${a.gave.keywords.length > 0 ? ` with ${a.gave.keywords.join(', ')}` : ''}`, target.base.cardId);
      return;
    }
    for (const e of effects) {
      if (target.dead) return;
      if (e.kind === 'bind') {
        target.base.bound = true;
        emit('frozen', `${nameOf(target)} is bound — it cannot attack while the curse is on it`, target.base.cardId);
      } else if (e.kind === 'curse') {
        // OVERRUN — my attack cannot be reduced
        const cut = keywordsNow(target).has('overrun') ? 0 : Math.min(target.base.attack, e.attack);
        const taken = Math.min(Math.max(0, target.attack), cut);
        target.base.attack -= cut;
        // what it took — a BREAK gives it back
        a.gave.attack -= cut;
        a.gave.defence -= e.defence;
        target.attack = Math.max(0, target.attack - cut);
        if (marches(target) && !target.base.bound) stopped += taken;
        target.base.defence -= e.defence;
        target.defence -= e.defence;
        if (target.defence <= 0 || target.base.defence <= 0) kill(target, emit, `cursed −${e.attack}/−${e.defence}`);
        else emit('wounded', `cursed −${e.attack}/−${e.defence} — ${nameOf(target)} is ${target.base.attack}/${target.base.defence} for good`, target.base.cardId);
      }
    }
  };

  /** A BREAK — every enchantment of the opponent's on `c` is destroyed: a
   *  curse gives back what it took and lets go, a boon takes back what it
   *  gave (what that costs the attacker today is the defender's credit). */
  const breakOn = (c: Live, actor: string, emit: Emit): void => {
    const broken = siegeBreakable(state.attachments, actor, c.base.cardId);
    if (broken.length === 0) return;
    const marched = actor === defenderUserId && marches(c) && !c.base.bound;
    const before = Math.max(0, c.attack);
    const names = broken.map((a) => a.name ?? 'the enchantment').join(' and ');
    emit(actor === defenderUserId ? 'wounded' : 'strengthened', `${names} ${broken.length === 1 ? 'is' : 'are'} destroyed`, c.base.cardId);
    touch(c, actor === defenderUserId ? 'weakened' : 'strengthened');
    for (const a of broken) {
      a.gone = true;
      strip(a, emit);
      if (c.dead) break;
    }
    if (!c.dead) {
      // another curse may still hold it
      c.base.bound = state.attachments.some((a) => !a.gone && a.bearerId === c.base.cardId && a.effects.some((e) => e.kind === 'bind'));
      emit(actor === defenderUserId ? 'wounded' : 'strengthened', `${nameOf(c)} is ${c.base.attack}/${c.base.defence}${c.base.bound ? ' — and still bound' : ''}`, c.base.cardId);
    }
    if (marched) stopped += Math.max(0, before - (c.dead ? 0 : Math.max(0, c.attack)));
  };

  /** SHIELD — the spell that would kill or freeze `c` does nothing; the
   *  shield is spent. True when it held. */
  const shieldHolds = (c: Live, emit: Emit): boolean => {
    if (!c.shield) return false;
    c.shield = false;
    emit('strengthened', `the shield holds — ${nameOf(c)} is unharmed, the shield is spent`, c.base.cardId);
    return true;
  };

  /** `c` was dealt damage and lives: its WOUNDED line resolves. */
  const wound = (c: Live, emit: Emit): void => {
    for (const effect of c.base.wounded ?? []) apply(effect, c.base.userId, undefined, emit, [c.base.cardId, WOUNDED_KEY]);
  };

  /** SERVANT — the first time each day one of a player's OTHER creatures
   *  is destroyed by an AIMED effect, a standing servant beside it is sent
   *  to the Duat instead, and the aimed-at creature is spared. The
   *  sweepers (the wipe, the blast, the edict) and the dusk's own deaths
   *  (thorns, frenzy) go around it: nobody answers for a whole army. */
  const servantAnswersFor = (c: Live, emit: Emit): boolean => {
    const servant = [...board.values()]
      .filter((s) => !s.dead && s.base.userId === c.base.userId && s.base.cardId !== c.base.cardId && s.base.keywords.includes('servant') && s.base.servantDay !== input.day)
      .sort((x, y) => x.base.day - y.base.day || x.base.cardId.localeCompare(y.base.cardId))[0];
    if (!servant) return false;
    servant.base.servantDay = input.day;
    kill(servant, emit, `it answers for ${nameOf(c)} — destroyed`);
    return true;
  };

  /** A spell kills `c` — for good, unless a shield takes it or a servant
   *  answers. DEADLY: it deals its attack to the castle as it falls (and
   *  the defender stopped nothing). Returns whether it died. */
  const kill = (c: Live, emit: Emit, how: string, aimed = false): boolean => {
    if (shieldHolds(c, emit)) return false;
    if (aimed && servantAnswersFor(c, emit)) return false;
    const swing = Math.max(0, c.attack);
    const deadly = keywordsNow(c).has('deadly') && swing > 0;
    if (!deadly && marches(c)) stopped += swing;
    c.dead = true;
    c.base.dead = true;
    emit('killed', `${how} — ${nameOf(c)} dies`, c.base.cardId);
    if (deadly) {
      const dealt = hitCastle(swing, false, c);
      emit(
        'breakthrough',
        dealt > 0
          ? `deadly — ${nameOf(c)} deals ${dealt} to the castle as it falls (the wall stands at ${Math.max(0, state.wall)})`
          : `deadly — but ${cover(c)}: ${nameOf(c)} deals nothing as it falls`,
        c.base.cardId,
      );
    }
    fall(c, emit);
    return true;
  };

  /** The card being resolved changed `c` — the board names it as the cause. */
  const touch = (c: Live, did: SiegeCause['did']): void => {
    const card = playing?.card;
    if (!card || c.by.some((b) => b.cardId === card.id && b.did === did)) return;
    c.by.push({ cardId: card.id, name: card.name, did });
  };
  /** The effect being resolved stands over the whole host today. */
  /** A token's faction — its maker's (`source`: the creature whose line
   *  made it, else the card being played). */
  const tokenFaction = (source: string): { faction?: Faction } => {
    const faction = board.get(source)?.base.faction ?? (playing && !board.has(source) ? factionOf(playing.card) : undefined);
    return faction && faction !== 'none' ? { faction } : {};
  };
  const overHost = (actor: string, source: string, text: string): void => {
    const card = playing?.card;
    inEffect.push({ cardId: card?.id ?? source, name: card?.name ?? board.get(source)?.base.name, userId: actor, text });
  };
  // THE HOST BUFF IN FORCE — a Decree's standing +N/+N over its caster's
  // host today: standing creatures now, joins at the gate. The buff pushed
  // into the day's map is day-local; the decree itself lasts the week and
  // is read back here at every dawn.
  for (const f of state.inForce) {
    if (f.what !== 'hostBuff') continue;
    const list = buffs.get(f.userId) ?? [];
    list.push({ attack: f.amount, defence: f.amount, subTypes: null });
    buffs.set(f.userId, list);
    for (const c of board.values()) {
      if (c.dead || c.base.userId !== f.userId) continue;
      c.attack += f.amount;
      c.defence += f.amount;
    }
    events.push({ slot: 0, userId: f.userId, ...(f.name ? { cardName: f.name } : {}), kind: 'strengthened', text: `${f.name ?? 'the decree'} holds — the host stands +${f.amount}/+${f.amount}` });
  }

  /** A creature shrinks for the day: its attack (unless OVERRUN — my
   *  attack cannot be reduced) and its defence. A blow that would kill a
   *  SHIELDED creature does nothing at all. */
  const shrink = (c: Live, attack: number, defence: number, emit: Emit, how: string, aimed = false): 'alive' | 'dead' | 'shielded' => {
    if (c.defence - defence <= 0 && shieldHolds(c, emit)) return 'shielded';
    if (attack > 0 && !keywordsNow(c).has('overrun')) {
      const taken = Math.min(Math.max(0, c.attack), attack);
      c.attack = Math.max(0, c.attack - attack);
      if (marches(c)) stopped += taken;
      if (taken > 0) touch(c, 'weakened');
    }
    if (defence > 0) touch(c, 'wounded');
    c.defence -= defence;
    if (c.defence <= 0) {
      kill(c, emit, how, aimed);
      return 'dead';
    }
    return 'alive';
  };

  const join = (creature: SiegeCreature): Live => {
    // SHIFTING — it arrives as a rolled X/X and stays that size
    if (creature.keywords.includes('shifting')) {
      const x = siegeShiftRoll(input.seed ?? '', creature.cardId, input.day);
      creature.attack = x;
      creature.defence = x;
    }
    state.creatures.push(creature);
    const live: Live = { base: creature, attack: creature.attack, defence: creature.defence, dead: false, frozen: false, shield: false, doomed: false, fresh: true, by: [] };
    for (const b of buffs.get(creature.userId) ?? []) {
      if (matchesSubTypes(creature, b.subTypes) && (!b.countered || creature.countered)) {
        live.attack += b.attack;
        live.defence += b.defence;
      }
    }
    // SWARM — a newcomer grows every swarmer of its host; a swarmer counts
    // the host it joins
    for (const s of swarming(creature.userId, creature.cardId)) s.attack += 1;
    if (creature.keywords.includes('swarm')) live.attack += hostSize(creature.userId, creature.cardId);
    board.set(creature.cardId, live);
    return live;
  };

  /**
   * Resolve one effect for `actor`. `target` is the pointed-at creature
   * (already checked by `siegePlayRefusal`); `tokenKey` makes token ids
   * deterministic — (source id, a number unique within the day). An effect
   * that holds nothing for the actor's role is skipped.
   */
  /** A +X/+Y COUNTER — for good: the printed stats themselves grow. */
  const addCounter = (c: Live, attack: number, defence: number): void => {
    c.base.attack += attack;
    c.base.defence += defence;
    c.base.countered = true;
    c.attack += attack;
    c.defence += defence;
  };
  /** How a ramp was gained — read from the trigger's key and the play. */
  const inForceVia = (key: number): SiegeInForce['via'] => {
    if (key === FALLEN_KEY) return 'fallen';
    if (key === BREACH_KEY) return 'breach';
    const card = playing?.card;
    if (card?.types.includes('Relic')) return 'relic';
    if (!card?.types.includes('Creature')) return 'spell';
    return playing?.action === 'use' ? 'ability' : 'arrival';
  };
  /** The LEGENDARY EFFECT that is resolving — a cast of one, or a repeat
   *  of one: its lasting effects go into its caster's one slot. */
  let legendary: SiegeCard | undefined;
  /** Resolve `card`'s effects as a Legendary Effect: the one its caster
   *  has in force leaves first, with its ramp (from the next dawn, like
   *  the new one's). */
  const asLegendary = (card: SiegeCard, actor: string, emit: Emit, resolve: () => void): void => {
    const old = state.inForce.filter((f) => f.userId === actor && f.via === 'legendary');
    if (old.length > 0) {
      state.inForce = state.inForce.filter((f) => !old.includes(f));
      // a ramp is taken back from the city; a forge simply is no longer in force
      state.income[actor] = (state.income[actor] ?? 0) - old.reduce((sum, f) => sum + (f.what ? 0 : f.amount), 0);
      emit('strengthened', `replaces ${old[0]!.name ?? 'the Legendary Effect'} — a player has one Legendary Effect in force`);
    }
    legendary = card;
    try {
      resolve();
    } finally {
      legendary = undefined;
    }
  };
  const apply = (
    effect: SiegeEffect,
    actor: string,
    target: Live | undefined,
    emit: Emit,
    tokenKey: [string, number],
  ): void => {
    const defending = actor === defenderUserId;
    if (siegeEffectForRole(effect, defending)) return;
    switch (effect.kind) {
      case 'damage': {
        // ANY TARGET, the attacker's, at nobody: the castle takes it
        if (effect.any && !defending && !target) {
          const dealt = hitCastle(effect.amount, false);
          emit('breakthrough', dealt > 0 ? `${dealt} damage strikes the castle — the wall stands at ${Math.max(0, state.wall)}` : `${cover()} — the strike does nothing`);
          return;
        }
        if (!target || target.dead) return;
        // SHARPEN — the defended city makes its defender's damage spells hit harder
        const amount = effect.amount + (defending ? sharpen() : 0);
        const credit = stopped;
        const how = shrink(target, 0, amount, emit, `${amount} damage`, true);
        // a creature of my own that I killed is no credit of the defender's
        if (!defending) stopped = credit;
        if (how === 'alive') {
          emit('wounded', `${amount} damage — ${nameOf(target)} stands wounded (${target.attack}/${target.defence})`, target.base.cardId);
          wound(target, emit);
        }
        return;
      }
      case 'weaken': {
        if (!target || target.dead) return;
        const how = `−${effect.attack}/−${effect.defence}`;
        if (shrink(target, effect.attack, effect.defence, emit, how, true) === 'alive') {
          emit('wounded', `${how} — ${nameOf(target)} is ${target.attack}/${target.defence} today`, target.base.cardId);
        }
        return;
      }
      case 'destroy':
        if (!target || target.dead) return;
        kill(target, emit, 'destroyed', true);
        return;
      case 'freeze':
        if (!target || target.dead) return;
        if (shieldHolds(target, emit)) return;
        if (marches(target)) stopped += Math.max(0, target.attack);
        target.frozen = true;
        touch(target, 'frozen');
        emit('frozen', `${nameOf(target)} is frozen — it does not attack today`, target.base.cardId);
        return;
      case 'pump':
        if (!target || target.dead) return;
        target.attack += effect.attack;
        target.defence += effect.defence;
        touch(target, 'strengthened');
        emit('strengthened', `+${effect.attack}/+${effect.defence} — ${nameOf(target)} is ${target.attack}/${target.defence} today`, target.base.cardId);
        return;
      case 'counter':
        if (!target || target.dead) return;
        // +X/+Y COUNTERS — permanent: the printed stats themselves grow
        addCounter(target, effect.attack, effect.defence);
        emit('strengthened', `+${effect.attack}/+${effect.defence} counters — ${nameOf(target)} is now ${target.attack}/${target.defence}`, target.base.cardId);
        return;
      case 'grant': {
        if (!target || target.dead) return;
        const list = ownGrants.get(target.base.cardId) ?? [];
        list.push(effect.keyword);
        ownGrants.set(target.base.cardId, list);
        touch(target, 'strengthened');
        emit('strengthened', `${nameOf(target)} gains ${effect.keyword} today`, target.base.cardId);
        return;
      }
      case 'wall':
        state.wall += effect.defence;
        wallGain += effect.defence;
        emit('walled', `the wall rises by ${effect.defence} — now ${state.wall}`);
        return;
      case 'ram': {
        // a creature's line, or a spell's / a relic's?
        const by = board.get(tokenKey[0]);
        const dealt = hitCastle(effect.damage, false, by);
        emit(
          'breakthrough',
          dealt > 0
            ? `${dealt} damage strikes the castle — the wall stands at ${Math.max(0, state.wall)}`
            : `${cover(by)} — the strike does nothing`,
        );
        return;
      }
      case 'buff': {
        const list = buffs.get(actor) ?? [];
        list.push({ attack: effect.attack, defence: effect.defence, subTypes: effect.subTypes, countered: effect.countered });
        buffs.set(actor, list);
        for (const c of board.values()) {
          if (!c.dead && c.base.userId === actor && matchesSubTypes(c.base, effect.subTypes) && (!effect.countered || c.base.countered)) {
            c.attack += effect.attack;
            c.defence += effect.defence;
            touch(c, 'strengthened');
          }
        }
        overHost(actor, tokenKey[0], siegeEffectSummary(effect));
        emit('strengthened', siegeEffectSummary(effect));
        return;
      }
      case 'keyword': {
        const list = hostGrants.get(actor) ?? [];
        list.push({ keyword: effect.keyword, subTypes: effect.subTypes });
        hostGrants.set(actor, list);
        overHost(actor, tokenKey[0], siegeEffectSummary(effect));
        emit('strengthened', siegeEffectSummary(effect));
        return;
      }
      case 'token':
        for (let i = 0; i < effect.count; i++) {
          const id = siegeTokenId(tokenKey[0], input.day, tokenKey[1], i);
          if (board.has(id)) continue; // already on the board (replayed day)
          join({
            cardId: id,
            name: `${effect.label} token`,
            userId: actor,
            day: input.day,
            attack: effect.attack,
            defence: effect.defence,
            dead: false,
            keywords: [],
            subTypes: [effect.label],
            // its maker's faction: the creature whose line made it, else the
            // card being played (a relic's token has none)
            ...tokenFaction(tokenKey[0]),
            token: true,
            tokenKind: siegeTokenKind(effect.label, effect.attack, effect.defence),
          });
          emit('joined', `a ${effect.attack}/${effect.defence} ${effect.label} token takes the field`, id);
        }
        return;
      case 'mana': {
        const pool = pools.get(actor)!;
        if (effect.faction === SIEGE_EVERY_FACTION) {
          // a coin of every colour in one hand
          for (const colour of FACTIONS) pool.set(colour, (pool.get(colour) ?? 0) + effect.amount);
          emit('strengthened', siegeEffectSummary(effect));
          return;
        }
        const colour = siegeManaColour(effect.faction, state.cityFaction);
        pool.set(colour, (pool.get(colour) ?? 0) + effect.amount);
        emit('strengthened', siegeEffectSummary(effect));
        return;
      }
      case 'relic mana': {
        const pool = pools.get(actor)!;
        pool.set(SIEGE_RELIC_MANA, (pool.get(SIEGE_RELIC_MANA) ?? 0) + effect.amount);
        emit('strengthened', siegeEffectSummary(effect));
        return;
      }
      case 'income':
        // RAMP — today's pool is dealt already; it counts from the next dawn
        state.income[actor] = (state.income[actor] ?? 0) + effect.amount;
        state.inForce.push(
          legendary
            ? { userId: actor, cardId: legendary.id, name: legendary.name, day: input.day, amount: effect.amount, via: 'legendary' }
            : { userId: actor, cardId: tokenKey[0], day: input.day, amount: effect.amount, via: inForceVia(tokenKey[1]) },
        );
        emit('strengthened', `${siegeEffectSummary(effect)} — from tomorrow`);
        return;
      case 'forge':
        // CHEAPER RELICS — in force from now on, for the week
        state.inForce.push(
          legendary
            ? { userId: actor, cardId: legendary.id, name: legendary.name, day: input.day, amount: effect.amount, what: 'forge', via: 'legendary' }
            : { userId: actor, cardId: tokenKey[0], day: input.day, amount: effect.amount, what: 'forge', via: inForceVia(tokenKey[1]) },
        );
        emit('strengthened', siegeEffectSummary(effect));
        return;
      case 'blessing':
        // COUNTERS on what I cast — in force from now on, for the week
        state.inForce.push({ userId: actor, cardId: legendary?.id ?? tokenKey[0], name: legendary?.name, day: input.day, amount: effect.amount, what: 'blessing', via: legendary ? 'legendary' : inForceVia(tokenKey[1]) });
        emit('strengthened', siegeEffectSummary(effect));
        return;
      case 'rebuildEachDusk':
        // A WALL THAT MENDS — in force from now on, for the week: the
        // defended castle is mended at each dusk (the Decree of Masons)
        state.inForce.push({ userId: actor, cardId: legendary?.id ?? tokenKey[0], name: legendary?.name, day: input.day, amount: effect.amount, what: 'masons', via: legendary ? 'legendary' : inForceVia(tokenKey[1]) });
        emit('strengthened', `${siegeEffectSummary(effect)} — from this dusk`);
        return;
      case 'hostBuff': {
        // EVERY CREATURE OF MINE STANDS BIGGER — in force from now on, for
        // the week (the Decree of Conscription); the dawn reads it back.
        // Standing creatures grow at once; the day's later joins take the
        // buff from the map at the gate.
        state.inForce.push({ userId: actor, cardId: legendary?.id ?? tokenKey[0], name: legendary?.name, day: input.day, amount: effect.amount, what: 'hostBuff', via: legendary ? 'legendary' : inForceVia(tokenKey[1]) });
        const list = buffs.get(actor) ?? [];
        list.push({ attack: effect.amount, defence: effect.amount, subTypes: null });
        buffs.set(actor, list);
        for (const c of board.values()) {
          if (c.dead || c.base.userId !== actor) continue;
          c.attack += effect.amount;
          c.defence += effect.amount;
          touch(c, 'strengthened');
        }
        overHost(actor, tokenKey[0], siegeEffectSummary(effect));
        emit('strengthened', `${siegeEffectSummary(effect)} — from now on`);
        return;
      }
      case 'rewind': {
        // every relic of mine that was used today is ready again
        const used = state.relics.filter((a) => a.userId === actor && !a.gone && a.usedDay === input.day);
        for (const relic of used) relic.usedDay = null;
        emit('strengthened', `${used.length === 1 ? `${used[0]!.name ?? 'a relic'} is` : `${used.length} relics are`} ready again`);
        return;
      }
      case 'aura': {
        // the sweeper — every standing attacker shrinks for the day, at once
        emit('wounded', siegeEffectSummary(effect));
        overHost(actor, tokenKey[0], siegeEffectSummary(effect));
        const how = `−${effect.attack}/−${effect.defence}`;
        for (const c of [...board.values()]) {
          if (c.dead || c.fresh || c.base.userId !== attackerUserId) continue;
          if (effect.exceptFlying && keywordsNow(c).has('flying')) continue;
          shrink(c, effect.attack, effect.defence, emit, how);
        }
        return;
      }
      case 'bounce': {
        if (!target || target.dead) return;
        // back to hand: off the board with everything it carried — the
        // card may be cast again; a token has no card to return to
        if (marches(target)) stopped += Math.max(0, target.attack);
        board.delete(target.base.cardId);
        state.creatures = state.creatures.filter((c) => c !== target.base);
        release(target.base.cardId);
        for (const s of swarming(target.base.userId, target.base.cardId)) s.attack = Math.max(0, s.attack - 1);
        if (!target.base.token) returned.push(target.base.cardId);
        emit(
          'returned',
          target.base.token ? `${nameOf(target)} is sent away — a token is gone for good` : `${nameOf(target)} returns to its owner's hand`,
          target.base.cardId,
        );
        return;
      }
      case 'peace':
        // two on one day: only a tribe BOTH leave out still hits
        peace = { except: effect.except && (!peace || peace.except.includes(effect.except)) ? [effect.except] : [] };
        overHost(actor, tokenKey[0], siegeEffectSummary(effect));
        emit('walled', siegeEffectSummary(effect));
        return;
      case 'edict': {
        // the weakest standing attacker: lowest attack today, then lowest
        // defence, then the one that joined first
        const weakest = [...board.values()]
          .filter((c) => !c.dead && !c.fresh && c.base.userId === attackerUserId)
          .sort((x, y) => x.attack - y.attack || x.defence - y.defence)[0];
        if (!weakest) return;
        kill(weakest, emit, 'the edict');
        return;
      }
      case 'wipe':
        // everyone who stood there yesterday — a copy of the board, so a
        // token a Fallen line leaves behind is not swept with its maker
        for (const c of [...board.values()]) {
          if (c.dead || c.fresh || c.base.userId !== attackerUserId || c.base.keywords.includes('indestructible')) continue;
          if (effect.faction && c.base.faction !== effect.faction) continue;
          kill(c, emit, 'destroyed');
        }
        return;
      case 'blast': {
        // the same host — but damage, not death: a SHARPENING city adds to
        // it, and who lives through it is wounded
        const amount = effect.amount + sharpen();
        for (const c of [...board.values()]) {
          if (c.dead || c.fresh || c.base.userId !== attackerUserId || c.base.keywords.includes('indestructible')) continue;
          if (shrink(c, 0, amount, emit, `${amount} damage`) !== 'alive') continue;
          emit('wounded', `${amount} damage — ${nameOf(c)} stands wounded (${c.attack}/${c.defence})`, c.base.cardId);
          wound(c, emit);
        }
        return;
      }
      case 'gain': {
        const me = board.get(tokenKey[0]);
        if (!me || me.dead) return;
        const list = ownGrants.get(me.base.cardId) ?? [];
        if (list.includes(effect.keyword)) return;
        ownGrants.set(me.base.cardId, [...list, effect.keyword]);
        touch(me, 'strengthened');
        emit('strengthened', `${nameOf(me)} gains ${effect.keyword} today`, me.base.cardId);
        return;
      }
      case 'perish': {
        const me = board.get(tokenKey[0]);
        if (!me || me.dead) return;
        emit('killed', `one battle was the deal — ${nameOf(me)} dies`, me.base.cardId);
        fall(me, emit);
        return;
      }
      case 'grow': {
        // the creature that prints the line — for good, like a counter
        const me = board.get(tokenKey[0]);
        if (!me || me.dead) return;
        addCounter(me, effect.attack, effect.defence);
        emit('strengthened', `grows +${effect.attack}/+${effect.defence} — ${nameOf(me)} is now ${me.base.attack}/${me.base.defence}`, me.base.cardId);
        return;
      }
      case 'copy': {
        const of = effect.me ? board.get(tokenKey[0]) : target;
        if (!of || of.dead) return;
        // the body without what its attached cards give or take — a counter
        // is part of it, today's effects are not
        const on = state.attachments.filter((a) => !a.gone && a.bearerId === of.base.cardId);
        const given = new Set(on.flatMap((a) => a.gave.keywords));
        const without = (stat: 'attack' | 'defence'): number => of.base[stat] - on.reduce((sum, a) => sum + a.gave[stat], 0);
        // … and a copy does not copy ITSELF again, nor roll its size anew
        const breach = (of.base.breach ?? []).filter((e) => e.kind !== 'copy');
        let nth = 0;
        while (board.has(siegeTokenId(tokenKey[0], input.day, tokenKey[1], nth))) nth += 1;
        const live = join({
          cardId: siegeTokenId(tokenKey[0], input.day, tokenKey[1], nth),
          name: `${nameOf(of).replace(/ \(copy\)$/, '')} (copy)`,
          userId: actor,
          day: input.day,
          attack: Math.max(0, without('attack')),
          defence: Math.max(1, without('defence')),
          dead: false,
          keywords: of.base.keywords.filter((k) => !given.has(k) && k !== 'shifting'),
          subTypes: [...of.base.subTypes],
          ...(of.base.countered ? { countered: true } : {}),
          ...(of.base.faction ? { faction: of.base.faction } : {}),
          ...(of.base.fallen?.length ? { fallen: of.base.fallen } : {}),
          ...(of.base.wounded?.length ? { wounded: of.base.wounded } : {}),
          ...(breach.length > 0 ? { breach } : {}),
          token: true,
          ...(of.base.tokenKind ? { tokenKind: of.base.tokenKind } : {}),
          ...(of.base.token && !of.base.copyOf ? {} : { copyOf: of.base.copyOf ?? of.base.cardId }),
        });
        emit('joined', `a ${live.base.attack}/${live.base.defence} copy of ${nameOf(of)} takes the field`, live.base.cardId);
        return;
      }
      case 'shield':
        if (!target || target.dead) return;
        target.shield = true;
        emit('strengthened', `${nameOf(target)} is shielded — the next spell that would kill or freeze it today does nothing`, target.base.cardId);
        return;
      case 'frenzy':
        if (!target || target.dead) return;
        target.attack *= 2;
        target.doomed = true;
        emit('strengthened', `frenzy — ${nameOf(target)} attacks for ${target.attack} today and dies at dusk`, target.base.cardId);
        return;
      case 'neutralise':
        // a COUNTERSPELL — it waits for the opponent's next card. Cast as a
        // spell it is hidden while it waits; an Arrival's stands printed on
        // its creature (the source is on the board)
        state.counterspells.push({
          cardId: tokenKey[0],
          name: playing?.card.name,
          userId: actor,
          day: input.day,
          slot: tokenKey[1],
          what: effect.what,
          hidden: !board.has(tokenKey[0]),
          spent: false,
        });
        emit('set', `waits — the next ${effect.what} the opponent casts is neutralised`);
        return;
      case 'fetch': {
        // the first N of my sideboard, as it lists them — which ones is
        // not told: a hand is hidden
        const take = siegeHandNow(state, actor, input.rosters?.[actor]).sideboard.slice(0, effect.count);
        for (const id of take) toHand(actor, id);
        emit('strengthened', `${take.length === 1 ? 'a card comes' : `${take.length} cards come`} from the sideboard into the hand`);
        return;
      }
      case 'exchange': {
        // every hand card not cast yet goes to the sideboard, the whole
        // sideboard comes to hand
        const now = siegeHandNow(state, actor, input.rosters?.[actor]);
        const cast = state.cast[actor] ?? [];
        const out = now.hand.filter((id) => !cast.includes(id));
        for (const id of out) toSideboard(actor, id);
        for (const id of now.sideboard) toHand(actor, id);
        emit('strengthened', `the hand and the sideboard change places — ${out.length} out, ${now.sideboard.length} in`);
        return;
      }
      case 'charge': {
        // an extra hit, NOW — who hits is the dusk's own rule (the city's
        // moat, pass, palisade and calm; peace); a WARDED city is only hurt at
        // dusk. Nobody is marked: at dusk they all hit again. No Breach,
        // no thorns — those are the dusk's.
        emit('strengthened', 'the host charges — it hits the castle now');
        const host = [...board.values()].filter((c) => !c.dead && c.base.userId === actor);
        const plan = siegeDuskPlan(
          bonuses,
          input.day,
          host.map((c) => ({ cardId: c.base.cardId, attack: c.attack, day: c.base.day, keywords: c.base.keywords, gained: ownGrants.get(c.base.cardId), subTypes: c.base.subTypes, frozen: c.frozen, bound: c.base.bound, rested: rested(c) })),
          { peace },
        );
        for (const hit of plan) {
          if (hit.deals <= 0) continue;
          const c = board.get(hit.cardId)!;
          const dealt = hitCastle(hit.deals, false, c);
          emit(
            'breakthrough',
            dealt > 0
              ? `the charge — ${nameOf(c)} hits the castle for ${dealt} (the wall stands at ${Math.max(0, state.wall)})`
              : `the charge — but ${cover(c)}: ${nameOf(c)} deals nothing`,
            hit.cardId,
          );
        }
        return;
      }
      case 'toll': {
        // every spell the OTHER side casts for the rest of today costs more
        const other = actor === attackerUserId ? defenderUserId : attackerUserId;
        toll[other] = (toll[other] ?? 0) + effect.amount;
        overHost(actor, tokenKey[0], siegeEffectSummary(effect));
        emit('strengthened', `a toll — the opponent's spells cost ${effect.amount} more today`);
        return;
      }
      case 'suppress': {
        // THE CASTLE'S BONUS IS OFF — the city's one line does nothing. From
        // a Breach: (resolving at dusk) it holds through the whole NEXT day,
        // to its dusk; from a cast or an ability during the day, to THIS
        // dusk; `for good`: the week. The dusk's own readers go empty at
        // once (`bonuses`), so tonight's thorns and rebuild are held too.
        const fromBreach = tokenKey[1] === BREACH_KEY;
        if (effect.forGood) state.bonusOffForGood = true;
        else state.bonusOffUntil = Math.max(state.bonusOffUntil ?? -1, fromBreach ? input.day + 1 : input.day);
        bonuses = bonusesAt();
        emit(
          'walled',
          effect.forGood
            ? 'the enemy castle\'s bonus is disabled — for good'
            : fromBreach
              ? 'the breach — the enemy castle\'s bonus is disabled through tomorrow'
              : siegeEffectSummary(effect),
        );
        return;
      }
      case 'repeat':
        // a creature's ability — resolved where it is used (the play loop)
        return;
      case 'strike': {
        // ONE creature's charge: it hits now as the dusk would let it
        // (the city's moat, pass and palisade; peace; not a warded city) —
        // and again at dusk
        if (!target || target.dead) return;
        const host = [...board.values()].filter((c) => !c.dead && c.base.userId === actor);
        const hit = siegeDuskPlan(
          bonuses,
          input.day,
          host.map((c) => ({ cardId: c.base.cardId, attack: c.attack, day: c.base.day, keywords: c.base.keywords, gained: ownGrants.get(c.base.cardId), subTypes: c.base.subTypes, frozen: c.frozen, bound: c.base.bound, rested: rested(c) })),
          { peace },
        ).find((h) => h.cardId === target.base.cardId);
        const dealt = hit && hit.deals > 0 ? hitCastle(hit.deals, false, target) : 0;
        emit(
          'breakthrough',
          dealt > 0
            ? `${nameOf(target)} hits the castle at once for ${dealt} (the wall stands at ${Math.max(0, state.wall)})`
            : `${nameOf(target)} cannot reach the castle now — it deals nothing`,
          target.base.cardId,
        );
        return;
      }
      case 'withdraw':
        // back to my hand with its card — cast again, it arrives again
        if (!target || target.dead) return;
        board.delete(target.base.cardId);
        state.creatures = state.creatures.filter((c) => c !== target.base);
        release(target.base.cardId);
        for (const s of swarming(target.base.userId, target.base.cardId)) s.attack = Math.max(0, s.attack - 1);
        if (!target.base.token) returned.push(target.base.cardId);
        emit('returned', target.base.token ? `${nameOf(target)} is sent away — a token is gone for good` : `${nameOf(target)} returns to its owner's hand`, target.base.cardId);
        return;
      case 'raise': {
        // the fallen creature of mine it points at — its card is in hand again
        const fallen = target;
        if (!fallen || !isSiegeFallenTarget(fallen.base, actor)) return;
        board.delete(fallen.base.cardId);
        state.creatures = state.creatures.filter((c) => c !== fallen.base);
        returned.push(fallen.base.cardId);
        emit('returned', `${nameOf(fallen)} returns to its owner's hand`, fallen.base.cardId);
        return;
      }
      case 'revive': {
        // the fallen creature of mine it points at stands again, where it
        // fell: its body as the board has it (counters kept), healed, free
        // of the day's effects. It does not arrive — no Arrival, no strike.
        const fallen = target;
        if (!fallen || !isSiegeFallenTarget(fallen.base, actor)) return;
        fallen.dead = false;
        fallen.base.dead = false;
        fallen.attack = fallen.base.attack;
        fallen.defence = fallen.base.defence;
        fallen.frozen = false;
        fallen.doomed = false;
        fallen.shield = false;
        fallen.fresh = true;
        // … as a creature that joins: the day's host buffs, and the swarm
        for (const b of buffs.get(actor) ?? []) {
          if (matchesSubTypes(fallen.base, b.subTypes) && (!b.countered || fallen.base.countered)) {
            fallen.attack += b.attack;
            fallen.defence += b.defence;
          }
        }
        for (const s of swarming(actor, fallen.base.cardId)) s.attack += 1;
        if (fallen.base.keywords.includes('swarm')) fallen.attack += hostSize(actor, fallen.base.cardId);
        touch(fallen, 'strengthened');
        emit('strengthened', `${nameOf(fallen)} stands again — ${fallen.attack}/${fallen.defence}`, fallen.base.cardId);
        return;
      }
      case 'break':
        if (!target || target.dead) return;
        breakOn(target, actor, emit);
        return;
      case 'attach':
      case 'attach keyword':
      case 'curse':
      case 'bind':
        // lasting effects are an attached card's — `enchant` / `bestow`
        return;
    }
  };

  // ── counterspells ──

  /** The counterspells of `userId`'s OPPONENT that cover this day: the
   *  attacker's were cast today, the defender's yesterday. */
  const covering = (userId: string): SiegeCounterspell[] =>
    state.counterspells.filter(
      (cs) => !cs.spent && cs.userId !== userId && cs.day === (cs.userId === attackerUserId ? input.day : input.day - 1),
    );
  /** Is this cast NEUTRALISED? The oldest counterspell that catches its
   *  kind springs: the cast was judged and PAID like any other — and now
   *  does nothing; the card is spent. A creature the defender never had to
   *  answer is their credit. Not an UNCOUNTERABLE creature — the
   *  counterspell keeps waiting. */
  const neutralised = (play: SiegePlayInput, kind: 'creature' | 'spell', emit: Emit, attack = 0): boolean => {
    if (kind === 'creature' && keywordsOf(play.card).includes('uncounterable')) return false;
    const cs = covering(play.userId).find((c) => c.what === 'card' || c.what === kind);
    if (!cs) return false;
    cs.spent = true;
    if (kind === 'creature') stopped += Math.max(0, attack);
    emit('neutralised', `neutralised by ${cs.name ?? 'a counterspell'} — the card is lost and its mana spent`);
    return true;
  };
  /** A counterspell's turn passed with nothing to catch — it is spent.
   *  (The line takes a slot of its own, never a play's: a play's first
   *  event is its verdict.) */
  const lapse = (cs: SiegeCounterspell, slot: number): void => {
    cs.spent = true;
    events.push({ slot, cardId: cs.cardId, userId: cs.userId, kind: 'lapsed', text: `${cs.name ?? 'the counterspell'} waited in vain — nothing was cast for it to neutralise` });
  };
  // what an earlier day left behind (a day that was never fought out)
  for (const cs of state.counterspells) {
    if (!cs.spent && cs.day < input.day - (cs.userId === attackerUserId ? 0 : 1)) cs.spent = true;
  }
  /** The play being resolved — a counterspell takes its card's name. */
  let playing: SiegePlayInput | undefined;

  // plays — both sides made them unseen: the attacker's resolve first,
  // then the defender's, each in slot order
  const second = (play: SiegePlayInput): number => Number(play.userId === defenderUserId);
  const ordered = [...input.plays].sort((a, b) => second(a) - second(b) || a.slot - b.slot);
  for (const play of ordered) {
    const push: Emit = (kind, text, cardId) => {
      events.push({ slot: play.slot, cardId: cardId ?? play.card.id, playedCardId: play.card.id, playedName: play.card.name, playedType: isSiegeLegendary(play.card) ? SIEGE_LEGENDARY : play.card.types[0], userId: play.userId, kind, text });
    };
    const defending = play.userId === defenderUserId;
    const role = siegeRoleFor(play.card, defending);
    playing = play;

    if (role.kind === 'inert' || role.kind === 'city') {
      push('fizzled', 'takes no part in the siege');
      continue;
    }

    if (role.kind === 'relic') {
      if (play.action === 'use') {
        // a relic that gives a keyword aims at one of my creatures
        const aim = alive(play.targetCardIds?.[0]);
        const why = siegeUseRefusal(state, play.card, play.userId, defending, input.day, aim?.base ? [aim.base] : [], boardNow());
        if (why) {
          push('fizzled', `${why} — the relic is not used`);
          continue;
        }
        const relic = state.relics.find((a) => a.cardId === play.card.id && !a.gone)!;
        relic.usedDay = input.day;
        if (role.sacrifice) relic.gone = true;
        push('used', role.sacrifice ? 'is sacrificed' : 'is used');
        for (const effect of role.use) apply(effect, play.userId, siegeEffectTarget(effect) !== 'none' ? aim : undefined, push, [play.card.id, play.slot]);
        continue;
      }
      if (defending) {
        push('fizzled', `${SIEGE_NO_RELIC} — the relic is not cast`);
        continue;
      }
      // the cast — it lands on the attacker's board and waits to be used
      if (state.relics.some((a) => a.cardId === play.card.id)) {
        push('fizzled', 'already on the board');
        continue;
      }
      if (!pay(play.userId, play.card, -siegeRelicDiscount(state, play.userId))) {
        push('fizzled', 'unaffordable — the mana ran dry');
        continue;
      }
      markCast(play);
      if (neutralised(play, 'spell', push)) continue;
      state.relics.push({ cardId: play.card.id, name: play.card.name, userId: play.userId, day: input.day, usedDay: null, gone: false });
      push('joined', 'is placed on the board');
      continue;
    }
    if (role.kind === 'equipment') {
      if (defending) {
        push('fizzled', `${SIEGE_NO_RELIC} — the equipment is not ${play.action === 'use' ? 'moved' : 'cast'}`);
        continue;
      }
      const bearer = alive(play.targetCardIds?.[0]);
      if (play.action === 'use') {
        // MOVING it — free, once a day, onto another creature of mine
        const why = siegeUseRefusal(state, play.card, play.userId, defending, input.day, bearer?.base ? [bearer.base] : []);
        if (why) {
          push('fizzled', `${why} — the equipment is not moved`);
          continue;
        }
        const equipment = state.attachments.find((a) => a.cardId === play.card.id && a.userId === play.userId && !a.gone)!;
        strip(equipment, push);
        bestow(equipment, bearer!);
        equipment.usedDay = input.day;
        push('used', `is moved — ${nameOf(bearer!)} carries it and is now ${bearer!.base.attack}/${bearer!.base.defence}`, bearer!.base.cardId);
        continue;
      }
      // the cast — AT one of my creatures; checked before payment
      if (state.attachments.some((a) => a.cardId === play.card.id && !a.gone)) {
        push('fizzled', 'already on the board');
        continue;
      }
      if (!bearer || bearer.base.userId !== play.userId) {
        push('fizzled', 'no creature of mine there — the equipment is not cast');
        continue;
      }
      if (!pay(play.userId, play.card, -siegeRelicDiscount(state, play.userId))) {
        push('fizzled', 'unaffordable — the mana ran dry');
        continue;
      }
      markCast(play);
      if (neutralised(play, 'spell', push)) continue;
      const equipment: SiegeAttachment = {
        cardId: play.card.id,
        name: play.card.name,
        userId: play.userId,
        day: input.day,
        bearerId: null,
        equipment: true,
        effects: role.boons,
        usedDay: input.day,
        gone: false,
        gave: { attack: 0, defence: 0, keywords: [] },
      };
      state.attachments.push(equipment);
      bestow(equipment, bearer);
      push('strengthened', `equipped — ${nameOf(bearer)} carries it and is now ${bearer.base.attack}/${bearer.base.defence}`, bearer.base.cardId);
      continue;
    }
    if (play.action === 'use') {
      if (role.kind !== 'creature') {
        push('fizzled', 'only a relic or a creature with an ability is used');
        continue;
      }
      // a creature's ABILITY — free, from the board: one time (`Once:`),
      // once a day and instead of its attack (`Use:`), or by dying for it
      // (`Sacrifice:`) — one pick per targeted line, and a repeat takes
      // the picks its spell still needs
      const picks = play.targetCardIds ?? [];
      const why = siegeUseRefusal(
        state,
        play.card,
        play.userId,
        defending,
        input.day,
        picks.map((id) => pointed(id)?.base),
        boardNow(),
      );
      if (why) {
        push('fizzled', `${why} — the ability is not used`);
        continue;
      }
      const user = board.get(play.card.id)!;
      const head = user.base.head ?? 'once';
      if (head === 'once') user.base.used = true;
      if (head === 'use') user.base.usedDay = input.day;
      // the verdict line — a repeat tells its own (which spell it repeats)
      if (!user.base.ability?.some((e) => e.kind === 'repeat')) {
        push('used', head === 'sacrifice' ? 'gives itself up for its ability' : head === 'use' ? 'uses its ability — it does not attack today' : 'uses its ability');
      }
      let pick = 0;
      let previous: Live | undefined;
      let seen = false;
      const take = (): Live | undefined => {
        const target = pointed(picks[pick++]);
        if (target) {
          previous = target;
          seen = true;
        }
        return target;
      };
      for (const effect of user.base.ability ?? []) {
        if (effect.kind !== 'repeat') {
          let aim: Live | undefined;
          if (isSiegeLasting(effect)) {
            if (!seen) {
              previous = take();
              seen = true;
            }
            aim = previous;
          } else if (siegeEffectTarget(effect) === 'none') {
            aim = undefined;
          } else if (siegeEffectIsIt(effect)) {
            aim = seen ? previous : undefined;
          } else {
            aim = take();
          }
          apply(effect, play.userId, aim, push, [play.card.id, play.slot]);
          continue;
        }
        // THE REPEAT — my last spell resolves again, unpaid. It is no
        // cast: no counterspell catches it, nothing is paid or discounted.
        const last = state.lastSpell[play.userId]!;
        const spell = siegeRoleFor(last, defending) as Extract<SiegeRole, { effects: SiegeEffect[] }>;
        push('used', `repeats ${last.name ?? 'the last spell'} — for free`);
        const again = aimsOf(spell.effects, picks.slice(pick), defending);
        if (typeof again === 'string') {
          push('fizzled', `${again} — the spell is not repeated`);
          continue;
        }
        pick += again.used;
        const run = (): void => {
          for (const { effect, target } of again.aims) apply(effect, play.userId, target, push, [play.card.id, play.slot]);
        };
        // a Legendary Effect repeated replaces itself — nothing is gained
        if (isSiegeLegendary(last)) asLegendary(last, play.userId, push, run);
        else run();
      }
      // SACRIFICE — it dies for it, after its ability resolved; its
      // Fallen line follows (it may have left the board: a withdraw)
      if (head === 'sacrifice' && !user.dead && board.has(play.card.id)) {
        push('killed', `${nameOf(user)} is sacrificed`, play.card.id);
        fall(user, push);
      }
      continue;
    }

    if (role.kind === 'creature') {
      if (defending) {
        push('fizzled', `${SIEGE_NO_HOST} — the creature is not cast`);
        continue;
      }
      const off = siegeDayRefusal(play.card, input.day);
      if (off) {
        push('fizzled', `${off} — the creature is not cast`);
        continue;
      }
      // pay the printed cost (a TAXING city makes the day's first creature
      // dearer) — no mana, no cast (the card stays in hand)
      if (!pay(play.userId, play.card, siegeCastExtra(bonuses, false, 'creature', castToday.get(play.userId)!))) {
        push('fizzled', 'unaffordable — the mana ran dry');
        continue;
      }
      castToday.get(play.userId)!.creatures += 1;
      markCast(play);
      if (neutralised(play, 'creature', push, role.attack)) continue;
      const script = siegeScriptOf(play.card);
      // a BLESSING in force: it arrives with a counter (a shifting one rolls
      // first), so its Arrival and the day's buffs find it grown
      const blessing = siegeBlessing(state, play.userId);
      const live = join({
        cardId: play.card.id,
        name: play.card.name,
        userId: play.userId,
        day: input.day,
        attack: role.attack,
        defence: role.defence,
        dead: false,
        keywords: [...script.keywords],
        subTypes: play.card.subTypes,
        ...(factionOf(play.card) !== 'none' ? { faction: factionOf(play.card) } : {}),
        ...(script.fallen.length > 0 ? { fallen: script.fallen } : {}),
        ...(script.wounded.length > 0 ? { wounded: script.wounded } : {}),
        ...(script.breach.length > 0 ? { breach: script.breach } : {}),
        ...(script.head ? { ability: script.ability, head: script.head } : {}),
        ...(blessing ? { countered: true } : {}),
      });
      if (blessing) addCounter(live, blessing.amount, blessing.amount);
      push('joined', `${live.base.attack}/${live.base.defence} takes the field${script.keywords.includes('shifting') ? ' (shifting rolled)' : ''}${blessing ? ` — with a +${blessing.amount}/+${blessing.amount} counter (${blessing.name ?? 'a blessing'})` : ''}`);
      for (const effect of script.arrival) apply(effect, play.userId, undefined, push, [play.card.id, play.slot]);
      continue;
    }

    // a spell — every targeted line takes its OWN pick, in printed order
    // (two picks may land on the same creature or on two), checked BEFORE
    // payment (a fizzled cast keeps the mana). RANGED costs 1 more PER
    // target that holds it.
    // (the attacker's damage to ANY target is an order: aimed if they like)
    const anyTarget = !defending && 'effects' in role && role.effects.some((e) => siegeEffectTarget(e) === 'any');
    const aimed = aimsOf(role.effects, play.targetCardIds ?? [], defending);
    if (typeof aimed === 'string') {
      push('fizzled', `${aimed} — the spell is not cast`);
      continue;
    }
    const anyAim = anyTarget ? aimed.aims.find((a) => siegeEffectTarget(a.effect) === 'any') : undefined;
    if (anyAim && (play.targetCardIds?.length ?? 0) > 0 && !anyAim.target) {
      push('fizzled', 'no creature of mine there — the spell is not cast');
      continue;
    }
    const keywords = aimed.aims.map((a) => (a.target ? [...keywordsNow(a.target)] : undefined));
    const why =
      siegeDayRefusal(play.card, input.day) ??
      siegePlayRefusal(role.effects, play.userId, defending, aimed.aims.map((a) => a.target?.base), keywords, boardNow());
    if (why) {
      push('fizzled', `${why} — the spell is not cast`);
      continue;
    }
    // a ranged target's surcharge, per target; a city's discount on its
    // defender's first spell of the day
    const extra =
      (role.kind === 'bolt' ? keywords.reduce((sum, kw) => sum + siegeTargetSurcharge(kw), 0) : 0) +
      siegeCastExtra(bonuses, defending, role.kind, castToday.get(play.userId)!) +
      (toll[play.userId] ?? 0);
    if (!pay(play.userId, play.card, extra)) {
      push('fizzled', 'unaffordable — the mana ran dry');
      continue;
    }
    castToday.get(play.userId)!.spells += 1;
    markCast(play);
    // the last spell I cast — what a REPEAT casts again (an attached card
    // stays on its creature: it is no spell to repeat)
    if (!role.effects.some(isSiegeLasting)) state.lastSpell[play.userId] = play.card;
    if (neutralised(play, 'spell', push)) continue;
    // an ENCHANTMENT stays on the creature it is cast at — its lines are
    // lasting effects, all on that one pick (an enchantment never asks for
    // a pick per line)
    const lasting = aimed.aims.filter((a) => isSiegeLasting(a.effect) && a.target);
    if (lasting.length > 0) {
      const byTarget = new Map<Live, SiegeLastingEffect[]>();
      for (const { effect, target } of lasting) {
        byTarget.set(target!, [...(byTarget.get(target!) ?? []), effect as SiegeLastingEffect]);
      }
      for (const [target, effects] of byTarget) {
        enchant(play.card, play.userId, target, effects.filter((e) => siegeEffectForRole(e, defending) == null), push);
      }
      continue;
    }
    const resolve = (): void => {
      for (const { effect, target } of aimed.aims) apply(effect, play.userId, target, push, [play.card.id, play.slot]);
    };
    // a LEGENDARY EFFECT takes its caster's one slot
    if (isSiegeLegendary(play.card)) asLegendary(play.card, play.userId, push, resolve);
    else resolve();
  }

  // dusk — every standing, unfrozen creature of the attacker's hits the
  // castle with its CURRENT attack. There is nobody in the way.
  const frozen = [...board.values()].filter((c) => !c.dead && c.frozen).map((c) => c.base.cardId);
  const live: Record<string, SiegeLiveStats> = {};
  for (const c of board.values()) {
    if (!c.dead) live[c.base.cardId] = { attack: Math.max(0, c.attack), defence: c.defence, keywords: [...keywordsNow(c)], shield: c.shield, doomed: c.doomed, by: c.by };
  }
  playing = undefined;
  if (input.fought !== false) {
    const duskEvent = (kind: SiegeDayEvent['kind'], cardId: string | undefined, userId: string, text: string): void => {
      const cardName = cardId ? board.get(cardId)?.base.name : undefined;
      events.push({ slot: Number.MAX_SAFE_INTEGER, cardId, ...(cardName ? { cardName } : {}), userId, kind, text });
    };
    // the day is over: yesterday's counterspells of the defender, today's
    // of the attacker — and on
    // Sunday the defender's own, with no turn left to wait for
    for (const cs of state.counterspells) {
      if (cs.spent) continue;
      if (cs.userId === attackerUserId || cs.day < input.day || input.day >= SIEGE_LAST_DAY) lapse(cs, Number.MAX_SAFE_INTEGER);
    }
    const host = [...board.values()].filter((c) => !c.dead && c.base.userId === attackerUserId);
    const plan = siegeDuskPlan(
      bonuses,
      input.day,
      host.map((c) => ({ cardId: c.base.cardId, attack: c.attack, printed: c.base.attack, day: c.base.day, keywords: c.base.keywords, gained: ownGrants.get(c.base.cardId), subTypes: c.base.subTypes, frozen: c.frozen, bound: c.base.bound, rested: rested(c) })),
      { peace },
    );
    /** The cards that did `did` to `c` today — " by Throwing Mud". */
    const byWhom = (c: Live, did: SiegeCause['did']): string => {
      const names = c.by.filter((b) => b.did === did && b.name).map((b) => b.name);
      return names.length > 0 ? ` by ${names.join(' and ')}` : '';
    };
    const thornsOf = (): number => siegeBonus(bonuses, 'thorns')?.amount ?? 0;
    /** A dusk outcome of the attacker's own (a Breach, a Fallen line). */
    const atDusk: Emit = (kind, text, cardId) => duskEvent(kind, cardId, attackerUserId, text);
    for (const hit of plan) {
      const c = board.get(hit.cardId)!;
      if (hit.why === 'small' || hit.why === 'crowded' || hit.why === 'calm' || hit.why === 'peace') {
        // the city kept it off the wall — the defender's credit
        stopped += hit.attack;
        duskEvent('repelled', hit.cardId, defenderUserId, REPELLED[hit.why]);
        continue;
      }
      if (hit.why === 'cursed') {
        // a curse holds it — the defender's credit, every dusk it stands
        stopped += hit.attack;
        duskEvent('repelled', hit.cardId, defenderUserId, 'cursed — it cannot attack');
        continue;
      }
      // held or left with no attack by a card of today — its credit was
      // counted when the card resolved; the dusk says who did it
      if (hit.why === 'frozen') duskEvent('repelled', hit.cardId, defenderUserId, `frozen${byWhom(c, 'frozen')} — it does not attack`);
      if (hit.why === 'weakened') duskEvent('repelled', hit.cardId, defenderUserId, `weakened to 0${byWhom(c, 'weakened')} — it deals nothing`);
      if (hit.deals <= 0) continue;
      hitCastle(hit.deals, true, c);
      duskEvent('breakthrough', hit.cardId, attackerUserId, `${siegeDualAttacks({ ...c.base, gained: ownGrants.get(c.base.cardId) }, input.day) ? 'dual attack — ' : ''}${hit.deals} hits the castle`);
      // PLUNDER — the sack feeds the war band: a hit that lands fattens
      // its maker for good
      if (c.base.keywords.includes('plunder')) {
        c.base.attack += 1;
        c.base.countered = true;
        c.attack += 1;
        duskEvent('strengthened', c.base.cardId, attackerUserId, `plunder — ${c.base.name} grows fat on the sacking — ${c.attack}/${c.defence}`);
      }
      // BREACH — its line resolves, every dusk it gets through
      for (const effect of c.base.breach ?? []) apply(effect, attackerUserId, undefined, atDusk, [hit.cardId, BREACH_KEY]);
      // THORNS — the hit costs it: dead at 0 defence, for good (they do
      // not reach an infiltrator, and damage does nothing to the
      // indestructible) — read fresh, so a BREACH's disable (above) holds
      // from the hit that breached on
      const thorns = thornsOf();
      if (thorns > 0 && !c.dead && !c.base.keywords.includes('infiltrate') && !c.base.keywords.includes('indestructible')) {
        c.defence -= thorns;
        if (c.defence <= 0) {
          duskEvent('killed', hit.cardId, defenderUserId, `the wall's thorns deal ${thorns} — ${nameOf(c)} dies`);
          fall(c, atDusk);
        } else wound(c, atDusk);
      }
    }
    // FRENZY — it burns out at dusk, whatever it is made of
    for (const c of [...board.values()]) {
      if (c.dead || !c.doomed) continue;
      duskEvent('killed', c.base.cardId, attackerUserId, `the frenzy burns out — ${nameOf(c)} dies`);
      fall(c, atDusk);
    }
    // REBUILD — a wall that still stands is mended after the day's hits
    const rebuild = siegeBonus(bonuses, 'rebuild')?.amount ?? 0;
    if (rebuild > 0 && state.wall > 0) {
      state.wall += rebuild;
      wallGain += rebuild;
      duskEvent('walled', undefined, defenderUserId, `the city rebuilds — the wall rises by ${rebuild}, now ${state.wall}`);
    }
    // … and the DECREE OF MASONS — a wall that mends all week, for the
    // court that holds the city
    const masons = state.inForce.reduce((sum, f) => sum + (f.what === 'masons' && f.userId === defenderUserId ? f.amount : 0), 0);
    if (masons > 0 && state.wall > 0) {
      state.wall += masons;
      wallGain += masons;
      duskEvent('walled', undefined, defenderUserId, `the decree holds — the wall rises by ${masons}, now ${state.wall}`);
    }
  }

  // dusk heals — day-local wounds, freezes and buffs evaporate
  if (state.wall <= 0) state.fell = true;
  return {
    day: input.day,
    damage,
    stopped,
    wall: state.wall,
    wallGain,
    fell: state.fell,
    events,
    frozen,
    returned,
    peace,
    toll,
    inEffect,
    live,
    dayMana,
    pools: Object.fromEntries([...pools].map(([userId, pool]) => [userId, Object.fromEntries(pool)])),
    colours,
  };
}

// ── helpers the auto-pilot, the sparring partner and the API share ────────────

/** The creatures of `userId` that attack the castle at dusk: every
 *  standing one with attack above 0 — the day it joins included. Nothing
 *  is risked by attacking, so nobody is held back. */
export function siegeAttackers(state: SiegeState, userId: string): string[] {
  return state.creatures.filter((c) => !c.dead && c.userId === userId && c.attack > 0).map((c) => c.cardId);
}

/**
 * How the enemy-targeted spell `card` would stop `target` today, on its
 * PRINTED stats (today's wounds and buffs are not known to a planner):
 * `kill` — lethal damage (the city's `sharpen` counted) or a destroy it
 * qualifies for; `freeze` — it is
 * held for the day; null — neither (or not such a spell).
 */
export function siegeStops(card: SiegeCard, target: SiegeCreature, sharpen = 0, board?: SiegeBoardNow): 'kill' | 'freeze' | null {
  const role = siegeRoleOf(card);
  if (role.kind !== 'bolt') return null;
  if (board && siegeDayRefusal(card, board.day)) return null;
  if (siegePlayRefusal(role.effects, '', true, [target], undefined, board) != null) return null;
  // a SHARPENING city adds to each "Deal N damage" of its defender's
  const damage = role.damage + sharpen * role.effects.filter((e) => e.kind === 'damage').length;
  if (damage >= target.defence) return 'kill';
  // a bounce holds it for the day like a freeze (and it must be paid again)
  // … and so does a curse that binds it (for the rest of the week)
  return role.effects.some((e) => e.kind === 'freeze' || e.kind === 'bounce' || e.kind === 'bind') ? 'freeze' : null;
}

/**
 * The answers a defender's `hand` holds for `threat`, best first — the
 * one policy the league's auto-pilot and the sparring partner share: a
 * KILL while days remain (it stops every later hit too), a FREEZE on the
 * last day or where a kill is punished (deadly — and there a last-day
 * kill stops nothing at all); within a kind, the cheapest (a ranged
 * target's surcharge counted).
 */
export function siegeAnswersFor(
  hand: SiegeCard[],
  threat: SiegeCreature,
  lastDay: boolean,
  sharpen = 0,
  board?: SiegeBoardNow,
): SiegeCard[] {
  const deadly = threat.keywords.includes('deadly');
  const wanted = lastDay || deadly ? 'freeze' : 'kill';
  const price = (card: SiegeCard): number => card.cost + siegeTargetSurcharge(threat.keywords);
  return hand
    .map((card) => ({ card, how: siegeStops(card, threat, sharpen, board) }))
    .filter((a) => a.how != null && !(a.how === 'kill' && deadly && lastDay))
    .sort((a, b) => Number(b.how === wanted) - Number(a.how === wanted) || price(a.card) - price(b.card))
    .map((a) => a.card);
}

/** The attacker's creatures that will still hit the castle at this dusk
 *  — the dusk plan on their PRINTED stats (a planner does not know today's
 *  buffs), hardest hitter first. `frozen` are the ids held today. */
export function siegeThreats(state: SiegeState, attackerUserId: string, day: number, frozen: readonly string[]): SiegeCreature[] {
  const host = state.creatures.filter((c) => !c.dead && c.userId === attackerUserId);
  const hits = new Set(
    siegeDuskPlan(
      state.bonuses,
      day,
      host.map((c) => ({ cardId: c.cardId, attack: c.attack, day: c.day, keywords: c.keywords, subTypes: c.subTypes, frozen: frozen.includes(c.cardId), bound: c.bound, rested: c.head === 'use' && c.usedDay === day })),
    )
      .filter((h) => h.deals > 0)
      .map((h) => h.cardId),
  );
  return host.filter((c) => hits.has(c.cardId)).sort((a, b) => b.attack - a.attack);
}

/** The cards that are in their owner's hand once more: what a bounce sent
 *  back and was not cast again (a creature that is cast stands on the
 *  board, dead or alive) — and a cast that FIZZLED at midnight, because
 *  what the other side played unseen took its target or its mana: it was
 *  never paid, and the card is not spent. */
export function siegeBackInHand(state: SiegeState, results: readonly SiegeDayResult[]): Set<string> {
  const onBoard = new Set(state.creatures.map((c) => c.cardId));
  const fizzled = results.flatMap((r) =>
    r.events.filter((e) => e.kind === 'fizzled' && e.playedCardId != null && !state.cast[e.userId]?.includes(e.playedCardId)).map((e) => e.playedCardId!),
  );
  return new Set([...results.flatMap((r) => r.returned).filter((id) => !onBoard.has(id)), ...fizzled]);
}

/**
 * The counterspells still WAITING as the clock stands — the ones a read
 * model hides from everyone but their caster (`hidden` ones: a spell's;
 * an Arrival's is printed on its creature). An attacker's waits for what
 * the defender plays the same day; a defender's through the next day — on
 * Sunday there is none.
 */
export function siegeWaiting(state: SiegeState, attackerUserId: string, day: number, window: SiegeWindow | null): SiegeCounterspell[] {
  return state.counterspells.filter((cs) => {
    if (cs.spent || window == null) return false;
    if (window === 'done') return cs.userId !== attackerUserId && cs.day === day && day < SIEGE_LAST_DAY;
    return cs.day === day || (cs.userId !== attackerUserId && cs.day === day - 1);
  });
}

/** A refused play's reason as the API names it — read off the engine's
 *  own fizzle line, so the league week and the practice room answer alike. */
export type SiegeRefusalCode = 'unaffordable' | 'not_on_board' | 'used_today' | 'no_use' | 'wrong_day' | 'bad_target';
export function siegeRefusalCode(text: string): SiegeRefusalCode {
  if (text.includes('unaffordable')) return 'unaffordable';
  if (text.includes('not on your board')) return 'not_on_board';
  if (text.includes('already used')) return 'used_today';
  if (text.includes(SIEGE_NO_HOST) || text.includes(SIEGE_NO_RELIC)) return 'no_use';
  if (/^(only|not) on /.test(text)) return 'wrong_day';
  return 'bad_target';
}

// ── the week ──────────────────────────────────────────────────────────────────

/**
 * Resolve the week's siege: five battle days (Wed–Sun), the wall falling
 * early ends the week.
 * Returns the settled week and the final board.
 */
export function resolveSiege(
  city: SiegeCityInput,
  attackerUserId: string,
  defenderUserId: string,
  days: SiegeDayInput[], // index 0..4
): { result: SiegeWeekResult; state: SiegeState } {
  const state = siegeInitialCity(city);
  const results: SiegeDayResult[] = [];
  let fellOnDay: number | null = null;
  for (let day = 0; day < days.length; day++) {
    const result = resolveSiegeDay(state, attackerUserId, defenderUserId, days[day] ?? { day, plays: [] });
    results.push(result);
    if (result.fell) {
      fellOnDay = day;
      break;
    }
  }
  const damage = results.reduce((sum, r) => sum + r.damage, 0);
  const stopped = results.reduce((sum, r) => sum + r.stopped, 0);
  return {
    result: { damage, stopped, wall: state.wall, fell: fellOnDay != null, fellOnDay, days: results },
    state,
  };
}
