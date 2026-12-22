/**
 * The card script — Fantasy Fire Siege's OWN rules vocabulary. A card's rules text
 * is written in this small, strict grammar and the text IS the definition:
 * what the player reads is exactly what the siege engine plays. There is no
 * fuzzy reading of foreign prose — a line that is not in the grammar is an
 * ISSUE (`siegeScriptOf(...).issues`), and the card set's tests keep the
 * issue count at zero (docs/feat/card-script.md).
 *
 * One ability per line. Reminder text in (parentheses) is ignored.
 *
 *   creature   Flying, Focussed strike.         keywords, comma separated
 *              Arrival: <effect>.               when it joins the board
 *              Fallen: <effect>.                when it dies
 *              Breach: <effect>.                each dusk it hits the castle
 *              Once: <effect>.                  an ABILITY — used from the
 *                                               board, free: one time,
 *              Use: <effect>.                   once a day (it does not
 *                                               attack that day), or
 *              Sacrifice: <effect>.             by dying for it
 *              Pact: <Faction>.                 a SECOND COLOUR — one mana of
 *                                               its cost must be that faction's
 *   spell      <effect>.                        one line per effect (a spell
 *                                               or an event)
 *   enchantment  Enchanted creature <lasting>.  it STAYS on the creature it is
 *                                               cast at — a boon on one of
 *                                               mine, a curse on an enemy's
 *   relic   Use: <effect>.                   the attacker's — stays on their
 *                                               board; usable once a day
 *                                               (untargeted effects — or a
 *                                               keyword for one of my creatures)
 *              Sacrifice: <effect>.             usable once — it leaves the board
 *              <effect>.                        further lines of the ONE ability
 *              Equip: Bearer <lasting>.         EQUIPMENT — cast at one of my
 *              Bearer <lasting>.                creatures, it stays on it; when
 *                                               the bearer leaves it lies loose
 *                                               and is moved for free, once a day
 *   city       <city bonus>.                    ONE line, or none: what the
 *                                               city gives its DEFENDER (a city
 *                                               without a line is just a wall)
 *
 * Keywords — the whole list: flying, ranged, deadly, overrun, focussed strike,
 * dual attack, fatigue, swarm, shifting, sanctuary, infiltrate, bodyguard,
 * indestructible, uncounterable.
 * Only the ATTACKER has creatures, so every keyword is about how a
 * creature is answered (`SIEGE_KEYWORD_RULES`).
 *
 * Effects — the whole list:
 *
 *   Deal N damage to target creature.                 (enemy)
 *   Deal N damage to target creature of yours.        (own — wakes a Wounded line)
 *   Target creature gets -X/-Y today.                 (enemy)
 *   Destroy target creature.                          (enemy)
 *   Destroy target creature with attack|defence N or less.
 *   Destroy target creature with a +1/+1 counter.
 *   Freeze target creature.                           (enemy — it does not
 *   Freeze target creature with attack N or less.      attack today)
 *   Target creature gets +X/+Y today.                 (own)
 *   Put a +X/+Y counter on target creature.           (own, permanent)
 *   Target creature gains <keyword> today.            (own)
 *   Target creature with a +1/+1 counter gains <keyword> today.  (own — dual
 *                                                      attack and focussed strike too)
 *   Your castle gains N defence.                      (the defender's wall)
 *   Deal N damage to the enemy castle.                (the attacker's reach)
 *   Deal N damage to the castle.                      (whoever casts it — a
 *                                                      defender hits their own wall)
 *   Your host gets +X/+Y today.     / Your Soldiers get +X/+Y today.
 *   Your creatures with a +1/+1 counter get +X/+Y today.  (own — the grown ones)
 *   Your host gains <keyword> today. / Your Soldiers gain <keyword> today.
 *   Put a 1/1 Soldier token onto your board.
 *   Gain N <Faction> mana today.    / Gain N mana of the battlefield's faction today.
 *   Gain N relic mana today.                       (pays for relics only)
 *   Your city gives N more mana each day.             (ramp — from tomorrow)
 *   Attackers get -X/-Y today.      / Attackers without flying get …  (defender —
 *                                                      every attacker at once)
 *   Return target creature to its owner's hand.       (enemy — a bounce)
 *   Creatures deal no damage to your castle today.    (defender — peace)
 *   Non-Merfolk creatures deal no damage to your castle today. (… for all but one tribe)
 *   Destroy all creatures.                            (defender — the wipe)
 *   Destroy all <Faction> creatures.                  (defender — a hate spell)
 *   Deal 3 damage to every creature.                  (defender — the blast)
 *   Put a token copy of target creature onto your board. (attacker)
 *   Cast only on Saturday.                            (a spell's drawback — no effect of its own)
 *   Cannot be cast on Wednesday.                      (a drawback — a creature's, or a spell's)
 *   Deal 1 damage to any target.                      (both roles — an enemy creature; or the castle, or one of my own)
 *   Wounded: I gain dual attack today.                (a creature's trigger: damaged, and alive)
 *   Breach: I die.                                    (a creature's drawback — one battle)
 *   The attacker's weakest creature dies.             (defender — the edict)
 *   Shield target creature.                           (own)
 *   Destroy every enemy enchantment on target creature.  (either — a BREAK:
 *                                                      the attacker frees one of
 *                                                      theirs of its curses, the
 *                                                      defender strips an enemy's
 *                                                      boons)
 *   Target creature gets double attack today. It dies at dusk.   (own — frenzy)
 *   Neutralise the next creature your opponent casts.  (a COUNTERSPELL — it
 *   Neutralise the next spell your opponent casts.      waits, hidden, for the
 *   Neutralise the next card your opponent casts.       opponent's next turn)
 *   Put N cards from your sideboard into your hand.   (a FETCH — the hand grows)
 *   Exchange your hand with your sideboard.           (the EXCHANGE)
 *   Your host hits the castle now.                    (attacker — the CHARGE:
 *                                                      an extra hit, before dusk)
 *   Your opponent's spells cost N more today.         (attacker — a TOLL)
 *   Your relics cost N less.                       (attacker — a FORGE; it
 *                                                      lasts: a Legendary Effect)
 *   Creatures you cast arrive with a +1/+1 counter.   (attacker — a BLESSING; it
 *                                                      lasts: a Legendary Effect)
 *   Your relics can be used again today.           (attacker — a REWIND)
 *   Cast the last spell you cast this week again, for free.   (a creature's
 *                                                      ability only — the REPEAT)
 *   Target creature hits the castle now.              (own — one creature's charge)
 *   Return target creature to your hand.              (own — it is cast again)
 *   Return target fallen creature to your hand.       (fallen — one of MY
 *                                                      dead creatures)
 *   Return target fallen creature to the board.       (fallen — it stands
 *                                                      again, unpaid)
 *
 * Lasting effects — what an attached card does for as long as it stays:
 *
 *   … gets +X/+Y.                                     (own — a boon)
 *   … has <keyword>.                                  (own — flying, ranged,
 *                                                      deadly or overrun)
 *   … gets -X/-Y.                                     (enemy — a curse; an
 *   … cannot attack.                                   enchantment only)
 *
 * PURE TypeScript. No DB, no clock, no platform imports.
 */

import type { Faction } from './core.js';

// ── keywords ──────────────────────────────────────────────────────────────────

export type SiegeKeyword =
  | 'flying'
  | 'ranged'
  | 'deadly'
  | 'overrun'
  | 'focussed strike'
  | 'dual attack'
  | 'charge'
  | 'fatigue'
  | 'swarm'
  | 'shifting'
  | 'sanctuary'
  | 'infiltrate'
  | 'bodyguard'
  | 'indestructible'
  | 'uncounterable'
  | 'afterlife'
  | 'tide'
  | 'plunder'
  | 'servant';

/** Every keyword with its one-line rule (the card's reminder text). */
export const SIEGE_KEYWORD_RULES: Record<SiegeKeyword, string> = {
  flying: 'I cannot be frozen.',
  ranged: 'A spell that targets me costs 1 more.',
  deadly: 'When a spell kills me, I deal my attack to the castle.',
  overrun: 'My attack cannot be reduced.',
  'focussed strike': 'My damage to the castle cannot be prevented.',
  'dual attack': 'The day I arrive, I deal double damage to the castle.',
  charge: 'I only attack together with another creature.',
  fatigue: 'I do not attack the day I arrive.',
  swarm: 'I get +1/+0 for each other creature in your host.',
  shifting: 'I arrive as X/X — X is rolled, 1 to 4.',
  sanctuary: 'The day after I arrive, enemy spells still cannot target me.',
  infiltrate: 'Moats, palisades, passes and thorns do not stop me.',
  bodyguard: 'While I stand, enemy spells can only target creatures with bodyguard.',
  indestructible: 'Damage and destroy do nothing to me.',
  uncounterable: 'I cannot be neutralised.',
  afterlife: 'The first time I die each week, I return to the board at dawn.',
  tide: 'At each dawn, I gain +1/+0.',
  plunder: 'Each dusk my hit lands, I gain +1/+0 for good.',
  servant: 'The first time one of your other creatures is destroyed each day, I die instead.',
};

/** Keywords that are for the day a creature ARRIVES — never granted. */
const ARRIVAL_KEYWORDS: SiegeKeyword[] = ['dual attack', 'fatigue'];
/** Keywords that are part of a creature's print — never granted. */
const PRINTED_KEYWORDS: SiegeKeyword[] = ['focussed strike', 'charge', 'swarm', 'shifting', 'sanctuary', 'infiltrate', 'bodyguard', 'indestructible', 'uncounterable', 'afterlife', 'tide', 'plunder', 'servant'];

export const SIEGE_KEYWORDS = Object.keys(SIEGE_KEYWORD_RULES) as SiegeKeyword[];

// ── effects ───────────────────────────────────────────────────────────────────

/** The colour of BATTLEFIELD mana — "mana of the battlefield's faction":
 *  the faction of the city under siege (siege.md rule 2), the same for
 *  both sides. */
export const SIEGE_BATTLEFIELD = 'battlefield';
/** The colour of EVERY-FACTION mana — "mana of every faction": a coin of
 *  each of the five factions at once (the Coin Nomad's purse). */
export const SIEGE_EVERY_FACTION = 'every faction';

export type SiegeEffect =
  /** Damage an enemy creature — a wound heals at dusk, a kill is permanent. */
  /** … `any`: ANY TARGET — the defender's hits an enemy creature; the
   *  attacker's the castle, or a creature of their own they point at. */
  | { kind: 'damage'; amount: number; any?: true; mine?: true }
  /** The creature that prints the line has a keyword for the day (a trigger). */
  | { kind: 'gain'; keyword: SiegeKeyword }
  /** An enemy creature shrinks for the day (dead at 0 defence). `it` — an
   *  `It …` line: it aims at the creature the line before it picked. */
  | { kind: 'weaken'; attack: number; defence: number; it?: true }
  /** An enemy creature dies — optionally only a small one, or
   *  (`countered`) only one that holds a +X/+Y counter. */
  | { kind: 'destroy'; maxAttack?: number; maxDefence?: number; countered?: true }
  /** An enemy creature does not attack today — optionally only a small one. */
  | { kind: 'freeze'; maxAttack?: number }
  /** One of my creatures grows for the day. `it` — an `It …` line: it aims
   *  at the creature the line before it picked. */
  | { kind: 'pump'; attack: number; defence: number; it?: true }
  /** One of my creatures grows for good. */
  | { kind: 'counter'; attack: number; defence: number }
  /** One of my creatures has a keyword for the day — `countered`: only one
   *  that holds a +X/+Y counter. `it` — an `It …` line: it aims at the
   *  creature the line before it picked. */
  | { kind: 'grant'; keyword: SiegeKeyword; countered?: true; it?: true }
  /** The defended castle's wall rises (permanent). */
  | { kind: 'wall'; defence: number }
  /** The castle's wall is hit directly — the enemy's (an attacker only),
   *  or with `whoever` THE castle, even when its own defender casts it. */
  | { kind: 'ram'; damage: number; whoever?: true }
  /** My host (or its named subtypes, or — `countered` — those that hold a
   *  +X/+Y counter) grows for the day. */
  | { kind: 'buff'; attack: number; defence: number; subTypes: string[] | null; countered?: true }
  /** My host (or its named subtypes) has a keyword for the day. */
  | { kind: 'keyword'; keyword: SiegeKeyword; subTypes: string[] | null }
  /** Tokens join my board. */
  | { kind: 'token'; count: number; attack: number; defence: number; label: string }
  /** Today's mana pool grows — in the colour the card names, or in the
   *  BATTLEFIELD's: the faction of the city under siege, whoever casts it. */
  | { kind: 'mana'; faction: Faction | typeof SIEGE_BATTLEFIELD | typeof SIEGE_EVERY_FACTION; amount: number }
  /** Today's mana pool grows by RELIC mana — it pays for casting a
   *  relic and nothing else. */
  | { kind: 'relic mana'; amount: number }
  /** RAMP — my city gives more mana every day from the next dawn, in its
   *  own colour, for the rest of the week. */
  | { kind: 'income'; amount: number }
  /** Every creature attacking the defended castle shrinks for the day
   *  (dead at 0 defence) — the defender's sweeper. */
  | { kind: 'aura'; attack: number; defence: number; exceptFlying: boolean }
  /** An enemy creature goes back to its owner's hand — counters and day
   *  effects are lost, a token is gone; the card may be cast again. */
  | { kind: 'bounce' }
  /** PEACE — creatures deal no damage to the defended castle for the rest
   *  of the day — but those of the tribe `except` names. */
  | { kind: 'peace'; except?: string }
  /** THE WIPE — every creature that stood there the day before dies; no
   *  target, so only indestructible and a shield help. With a `faction` (a HATE
   *  spell) only that faction's. */
  | { kind: 'wipe'; faction?: Faction }
  /** THE BLAST — damage to every creature that stood there the day before. */
  | { kind: 'blast'; amount: number }
  /** THE EDICT — the attacker's weakest standing creature dies; no target,
   *  so nothing protects it from being chosen. */
  | { kind: 'edict' }
  /** A COPY — a token with the body, keywords, Fallen and Breach lines of
   *  one of my creatures joins my board; `me` (a creature's trigger line) —
   *  of the creature that prints it. */
  | { kind: 'copy'; me?: true }
  /** GROWTH — the creature that prints the line (a trigger) grows for good. */
  | { kind: 'grow'; attack: number; defence: number }
  /** ONE BATTLE — the creature that prints the line dies (a `Breach:` line:
   *  once it has hit the castle). */
  | { kind: 'perish' }
  /** One of my creatures is shielded: the next spell that would kill or
   *  freeze it today does nothing. */
  | { kind: 'shield' }
  /** A BREAK — every enchantment the OPPONENT put on a creature is
   *  destroyed: the attacker frees one of theirs of its curses, the
   *  defender strips an enemy's boons. Never an equipment (a relic). */
  | { kind: 'break' }
  /** FRENZY — one of my creatures attacks for double today and dies at dusk.
   *  `it` — an `It …` line: it aims at the creature the line before it picked. */
  | { kind: 'frenzy'; it?: true }
  /** A COUNTERSPELL — it waits for the opponent's next turn: the first
   *  card of that kind they cast is paid, spent and does nothing (a
   *  `spell` is every cast that is not a creature). */
  | { kind: 'neutralise'; what: SiegeNeutralised }
  /** A FETCH — the first `count` cards of my sideboard join my hand for
   *  the week: the hand grows past its seven. */
  | { kind: 'fetch'; count: number }
  /** THE EXCHANGE — every card of my hand I have not cast goes to my
   *  sideboard, my whole sideboard comes to my hand; for the week. */
  | { kind: 'exchange' }
  /** THE CHARGE — my host hits the castle at once, as it would at dusk —
   *  and at dusk it hits again. */
  | { kind: 'charge' }
  /** A TOLL — my opponent's spells cost more for the rest of today (the
   *  attacker's: it is laid before the defender's turn). */
  | { kind: 'toll'; amount: number }
  /** A SUPPRESS — the enemy CASTLE's bonus is disabled: its one line does
   *  nothing. `for good` — for the rest of the week; else for the day (a
   *  `Breach:` line resolves at dusk, so its day is the NEXT one — that
   *  night's thorns and rebuild included). */
  | { kind: 'suppress'; forGood?: true }
  /** A FORGE — my relics cost less, for the week: a LASTING effect, so
   *  a Legendary Effect's line (like the ramp). */
  | { kind: 'forge'; amount: number }
  /** A BLESSING — every creature I cast arrives with a +N/+N counter, for
   *  the week: a LASTING effect, so a Legendary Effect's line. */
  | { kind: 'blessing'; amount: number }
  /** A WALL THAT MENDS — the defended castle gains N defence at each dusk,
   *  for the week: a LASTING effect, so a Legendary Effect's line. */
  | { kind: 'rebuildEachDusk'; amount: number }
  /** A HOST BUFF — every creature of the caster stands +N/+N bigger, for
   *  the week: a LASTING effect, so a Legendary Effect's line. */
  | { kind: 'hostBuff'; amount: number }
  /** A REWIND — my relics that were used today can be used again. */
  | { kind: 'rewind' }
  /** THE REPEAT — the last spell or event I cast this week resolves
   *  again, unpaid. A creature's `Once:` ability only. */
  | { kind: 'repeat' }
  /** One of my creatures hits the castle at once — and again at dusk. */
  | { kind: 'strike' }
  /** One of my creatures goes back to my hand, to be cast again. */
  | { kind: 'withdraw' }
  /** A fallen creature of mine (the target) is in my hand again. */
  | { kind: 'raise' }
  /** THE REVIVAL — a fallen creature of mine (the target) stands on the
   *  board again, unpaid: it does not arrive a second time, it attacks at
   *  dusk. */
  | { kind: 'revive' }
  // ── lasting effects: the card stays ATTACHED to the creature ──
  /** A boon — the creature is bigger for as long as the card is on it. */
  | { kind: 'attach'; attack: number; defence: number }
  /** A boon — the creature holds a keyword for as long as the card is on it. */
  | { kind: 'attach keyword'; keyword: SiegeKeyword }
  /** A CURSE — an enemy creature is smaller for good (dead at 0 defence). */
  | { kind: 'curse'; attack: number; defence: number }
  /** A CURSE — an enemy creature does not attack, at any dusk. */
  | { kind: 'bind' };

/** How often a creature's ability is used: one time, once a day (it does
 *  not attack that day), or by dying for it. */
export type SiegeAbilityHead = 'once' | 'use' | 'sacrifice';

/** What a counterspell catches: the next creature, the next cast that is
 *  not a creature, or the next card whatever it is. */
export type SiegeNeutralised = 'creature' | 'spell' | 'card';

/** The lasting effects — what an attached card (an enchantment, an
 *  equipment) does; they are never a spell's, a trigger's or a `Use:`'s. */
export type SiegeLastingEffect = Extract<SiegeEffect, { kind: 'attach' | 'attach keyword' | 'curse' | 'bind' }>;

export const isSiegeLasting = (effect: SiegeEffect): effect is SiegeLastingEffect =>
  effect.kind === 'attach' || effect.kind === 'attach keyword' || effect.kind === 'curse' || effect.kind === 'bind';

// ── city bonuses ──────────────────────────────────────────────────────────────

/**
 * What a city gives the player who DEFENDS with it, all week — the city
 * card's one line. A city with a high wall has none. The attacker's city
 * stays home: its line does nothing that week.
 */
export type SiegeCityBonus =
  /** The city gives its defender more mana every day, from Wednesday. */
  | { kind: 'income'; amount: number }
  /** The wall is rebuilt a little after every dusk it survives. */
  | { kind: 'rebuild'; amount: number }
  /** A creature does not attack the day it arrives (a dual attacker's double hit is lost). */
  | { kind: 'moat' }
  /** A creature that hits the castle takes damage for it — dead at 0. */
  | { kind: 'thorns'; amount: number }
  /** Small creatures deal nothing to the castle. */
  | { kind: 'palisade'; maxAttack: number }
  /** Only so many creatures reach the castle a day — the hardest hitters. */
  | { kind: 'pass'; limit: number }
  /** The defender's first spell each day is cheaper. */
  | { kind: 'discount'; amount: number }
  /** The defender's damage spells hit harder. */
  | { kind: 'sharpen'; amount: number }
  /** The attacker's first creature each day is dearer. */
  | { kind: 'tax'; amount: number }
  /** Nothing damages the castle on the first day. */
  | { kind: 'calm' }
  /** Only creatures at dusk damage the castle — no castle strikes, no
   *  charge, no deadly death blows — but a focussed striker's. */
  | { kind: 'warded' };

/** Every city bonus as text — one canonical example each, with what it
 *  does. The docs, the design prompt and the tests read this list. */
export const SIEGE_CITY_TEMPLATES: { text: string; note: string }[] = [
  { text: 'Your city gives 1 more mana each day.', note: 'the defender\'s mana is 2 … 6 — a mana ahead of the attacker\'s' },
  { text: 'Each dusk your castle gains 1 defence.', note: 'after the day\'s hits, while the wall stands' },
  { text: 'Creatures do not attack the day they arrive.', note: 'every creature loses its first hit — and a dual attacker its double one' },
  { text: 'A creature that hits your castle takes 1 damage.', note: 'at dusk, after its hit — it dies at 0 defence; wounds heal overnight' },
  { text: 'Creatures with attack 1 or less deal no damage to your castle.', note: 'reads today\'s attack — a buff gets a small creature through' },
  { text: 'At most 3 creatures hit your castle each day.', note: 'the hardest hitters get through; the rest find no room' },
  { text: 'The first spell you cast each day costs 1 less.', note: 'the defender\'s' },
  { text: 'Your spells deal 1 more damage.', note: '"Deal N damage to target creature" only' },
  { text: 'The first creature the attacker casts each day costs 1 more.', note: '' },
  { text: 'Your castle takes no damage on Wednesday.', note: 'from anything' },
  { text: 'Only creatures at dusk damage your castle.', note: 'no castle strikes, no charge, no deadly death blow — but a focussed striker\'s' },
];

/** One city line (lowercase, no trailing period) → the bonus, or null. */
function parseCityBonus(t: string): SiegeCityBonus | null {
  let m = t.match(new RegExp(`^your city gives ${NUM} more mana each day$`));
  if (m) return { kind: 'income', amount: num(m[1]!) };
  m = t.match(/^each dusk your castle gains (\d+) defence$/);
  if (m) return { kind: 'rebuild', amount: Number(m[1]) };
  if (t === 'creatures do not attack the day they arrive') return { kind: 'moat' };
  m = t.match(/^a creature that hits your castle takes (\d+) damage$/);
  if (m) return { kind: 'thorns', amount: Number(m[1]) };
  m = t.match(/^creatures with attack (\d+) or less deal no damage to your castle$/);
  if (m) return { kind: 'palisade', maxAttack: Number(m[1]) };
  m = t.match(/^at most (\d+) creatures hit your castle each day$/);
  if (m) return { kind: 'pass', limit: Number(m[1]) };
  m = t.match(/^the first spell you cast each day costs (\d+) less$/);
  if (m) return { kind: 'discount', amount: Number(m[1]) };
  m = t.match(/^your spells deal (\d+) more damage$/);
  if (m) return { kind: 'sharpen', amount: Number(m[1]) };
  m = t.match(/^the first creature the attacker casts each day costs (\d+) more$/);
  if (m) return { kind: 'tax', amount: Number(m[1]) };
  if (t === 'your castle takes no damage on wednesday') return { kind: 'calm' };
  if (t === 'only creatures at dusk damage your castle') return { kind: 'warded' };
  return null;
}

/** Whom an effect needs pointed at: an enemy creature, one of mine — both
 *  STANDING — or `fallen`, one of my DEAD creatures (the skull on the
 *  board; never a token, which has no card). Only an effect that says
 *  `fallen` here can point at the dead. `either` is a creature of the
 *  host whoever casts it: mine when I attack, an enemy's when I defend;
 *  `any` the same, but the attacker may leave it out — it hits the castle. */
export type SiegeTarget = 'foe' | 'own' | 'either' | 'any' | 'fallen' | 'none';

/** An `It …` line — it shares the creature the targeted line before it
 *  picked ("Target creature gets +2/+0 today. / It gains flying today."):
 *  one target for both lines. */
export const siegeEffectIsIt = (effect: SiegeEffect): boolean =>
  (effect as { it?: true }).it === true;

export function siegeEffectTarget(effect: SiegeEffect): SiegeTarget {
  switch (effect.kind) {
    case 'damage':
      return effect.any ? 'any' : effect.mine ? 'own' : 'foe';
    case 'weaken':
    case 'destroy':
    case 'freeze':
    case 'bounce':
    case 'curse':
    case 'bind':
      return 'foe';
    case 'attach':
    case 'attach keyword':
    case 'pump':
    case 'counter':
    case 'grant':
    case 'shield':
    case 'frenzy':
    case 'strike':
    case 'withdraw':
      return 'own';
    case 'copy':
      return effect.me ? 'none' : 'own';
    case 'break':
      return 'either';
    case 'raise':
    case 'revive':
      return 'fallen';
    default:
      return 'none';
  }
}

/**
 * The vocabulary as text — one canonical example per effect with what it
 * does. The one list the docs, the card-design pipeline's prompt and the
 * tests read (every `text` here must parse — siege-script.test.ts).
 */
export const SIEGE_EFFECT_TEMPLATES: { text: string; target: SiegeTarget; note: string }[] = [
  { text: 'Deal 2 damage to target creature.', target: 'foe', note: 'a wound heals at dusk, a kill is permanent' },
  { text: 'Deal 1 damage to target creature of yours.', target: 'own', note: 'a wound on ONE OF MY OWN creatures — to set off its Wounded line (the Yeti\'s), never to hurt the enemy; a creature\'s ability may carry it' },
  { text: 'Deal 1 damage to any target.', target: 'any', note: 'BOTH roles: the defender hits an enemy creature, the attacker the castle — or one of their own creatures, to set off its Wounded line. Never dead in a hand: a little dearer than damage to a creature alone' },
  { text: 'Target creature gets -2/-1 today.', target: 'foe', note: 'dies at 0 defence' },
  { text: 'Destroy target creature.', target: 'foe', note: 'unconditional removal — expensive' },
  { text: 'Destroy target creature with attack 2 or less.', target: 'foe', note: 'reads printed stats; also "with defence N or less"' },
  { text: 'Destroy target creature with a +1/+1 counter.', target: 'foe', note: 'a kill for a creature that has GROWN (any +X/+Y counter) — dead against a host without counters, so cheap for a kill: 2 mana, 3 with an untargeted second line' },
  { text: 'Freeze target creature.', target: 'foe', note: 'it does not attack today — cheap, and as good as a kill on Sunday; not on a flyer' },
  { text: 'Freeze target creature with attack 2 or less.', target: 'foe', note: 'reads printed stats' },
  { text: 'Target creature gets +2/+2 today.', target: 'own', note: 'until dusk' },
  { text: 'Put a +1/+1 counter on target creature.', target: 'own', note: 'permanent' },
  { text: 'Target creature gains flying today.', target: 'own', note: 'flying, ranged, deadly or overrun — every other keyword is printed only' },
  { text: 'Target creature with a +1/+1 counter gains dual attack today.', target: 'own', note: 'the same for a creature that has GROWN (any +X/+Y counter) — and it may give dual attack (double damage to the castle that day, on any day) or focussed strike as well. The one line a relic may aim: "Use: Target creature with a +1/+1 counter gains dual attack today." Nothing without a source of counters' },
  { text: 'Your castle gains 2 defence.', target: 'none', note: 'permanent wall; does nothing while attacking' },
  { text: 'Deal 2 damage to the enemy castle.', target: 'none', note: 'does nothing while defending' },
  { text: 'Deal 2 damage to the castle.', target: 'none', note: 'hits the defended castle whoever casts it — a price for the defender, a gift for the attacker' },
  { text: 'Your host gets +1/+1 today.', target: 'none', note: 'all my creatures; or a subtype: "Your Soldiers get +1/+1 today."' },
  { text: 'Your creatures with a +1/+1 counter get +2/+0 today.', target: 'none', note: 'the host buff for those that have GROWN (any +X/+Y counter) — refused with none' },
  { text: 'Your host gains overrun today.', target: 'none', note: 'or a subtype: "Your Knights gain flying today."' },
  { text: 'Put a 1/1 Soldier token onto your board.', target: 'none', note: 'counts: a, two, three; any A/D and label' },
  { text: 'Gain 1 Empire mana today.', target: 'none', note: 'factions: Gaian, Dark Legion, Red Banner, House of Nobles, Empire' },
  { text: 'Gain 1 mana of the battlefield\'s faction today.', target: 'none', note: 'BATTLEFIELD mana — the faction of the city under siege, whoever casts it: plain ramp for the defender, and for the attacker a second colour the opponent\'s city chooses' },
  { text: 'Gain 1 mana of every faction today.', target: 'none', note: 'ALL five factions at once — a coin of every colour in one hand; the nomads carry them mixed' },
  { text: 'Gain 2 relic mana today.', target: 'none', note: 'narrow mana — it pays for casting a relic and nothing else' },
  { text: 'Your city gives 1 more mana each day.', target: 'none', note: 'RAMP — from tomorrow, in the city\'s colour, for the rest of the week; only worth it on a cheap card (cost 1–2) cast early' },
  { text: 'Attackers get -1/-0 today.', target: 'none', note: 'defender only — every attacker at once, dead at 0 defence; or "Attackers without flying get -1/-1 today."' },
  { text: 'Return target creature to its owner\'s hand.', target: 'foe', note: 'a bounce — counters and buffs are lost, a token is gone for good; the attacker may cast it again (and pay again). It answers a flyer and an indestructible creature' },
  { text: 'Creatures deal no damage to your castle today.', target: 'none', note: 'defender only — PEACE: from the cast to dusk, whatever stands or arrives. One day bought, and the strongest answer per mana: cost 2 at the very least, 3 as a rule; at most two cards a faction, because they add up over the week' },
  { text: 'Non-Merfolk creatures deal no damage to your castle today.', target: 'none', note: 'defender only — PEACE with a hole: one tribe still hits. A little cheaper than the whole Peace' },
  { text: 'Put a token copy of target creature onto your board.', target: 'own', note: 'attacker only — a COPY: the body as it stands (counters yes; attached cards and one-day effects no), its keywords, Fallen and Breach lines. It does not repeat the Arrival and has no ability. Worth as much as the best creature beside it: cost 3 or more' },
  { text: 'Destroy all creatures.', target: 'none', note: 'defender only — the WIPE: every creature that stood there the day before. No target, so ranged, sanctuary and a bodyguard do not help; an indestructible one survives, a shield is spent instead. Today\'s arrivals survive. Cost 4, or 5 with a second line — never 6, no city pays it' },
  { text: 'Destroy all Gaian creatures.', target: 'none', note: 'defender only — a HATE spell: the wipe for ONE faction (a token has its maker\'s; a relic\'s token has none). Dead against four factions of five, a whole army gone against the fifth: a sideboard card, and dear — cost 6, which wants ramp' },
  { text: 'Deal 3 damage to every creature.', target: 'none', note: 'defender only — the BLAST: every creature that stood there the day before. The big ones live through it, and a Wounded line goes off. Between a sweeper and the wipe' },
  { text: 'The attacker\'s weakest creature dies.', target: 'none', note: 'defender only — the edict: lowest attack today (then lowest defence). No target, so ranged, sanctuary, a bodyguard and indestructible do not help; a token can take the fall' },
  { text: 'Shield target creature.', target: 'own', note: 'the next spell that would kill or freeze it today does nothing' },
  { text: 'Destroy every enemy enchantment on target creature.', target: 'either', note: 'both roles — a BREAK: the attacker frees one of their creatures of its curses ("cannot attack", -X/-Y), the defender strips an enemy creature of its boons. Never an equipment. Refused without such an enchantment, so it is a narrow card: cost 1, or on a creature\'s "Once:"' },
  { text: 'Target creature gets double attack today. It dies at dusk.', target: 'own', note: 'frenzy — one line; the death at dusk is certain' },
  { text: 'Put three cards from your sideboard into your hand.', target: 'none', note: 'a FETCH, both roles — the first N cards of the sideboard, as it lists them; the hand grows past seven, for this week only. Real card advantage (the free exchange only swaps one for one): rare, House of Nobles. Nothing without a sideboard' },
  { text: 'Exchange your hand with your sideboard.', target: 'none', note: 'the EXCHANGE, both roles — every card of the hand not cast yet goes to the sideboard, the whole sideboard comes to hand; for this week only. Card advantage when the hand is nearly empty. One card in the set; nothing without a sideboard' },
  { text: 'Your host hits the castle now.', target: 'none', note: 'attacker only — the CHARGE: every creature that would hit at dusk hits at once (the city\'s moat, pass, palisade, calm and ward apply), and again at dusk. No Breach, no thorns. A second dusk: rare, and never cheap for what it does' },
  { text: 'Your opponent\'s spells cost 1 more today.', target: 'none', note: 'attacker only — a TOLL: every spell the defender casts for the rest of the day costs N more (tolls add up; never a creature or a relic). A relic\'s line' },
  { text: 'The enemy castle\'s bonus is disabled today.', target: 'none', note: 'attacker only — a SUPPRESS: the city\'s ONE line (a moat, a palisade, thorns, the income …) does nothing. From a cast or an ability: to dusk. From a Breach: line — it resolves at dusk, so it holds through the whole NEXT day, to its dusk, that night\'s thorns and rebuild included. "… for good": the rest of the week. Refused, unpaid, against a city with no line, or with it already off' },
  { text: 'Your relics cost 1 less.', target: 'none', note: 'attacker only — a FORGE: it LASTS, so it is a Legendary Effect\'s line (the caster\'s one slot — instead of a ramp, never beside one). Every relic and equipment I cast costs N less, from the cast on' },
  { text: 'Creatures you cast arrive with a +1/+1 counter.', target: 'none', note: 'attacker only — a BLESSING: it LASTS, so it is a Legendary Effect\'s line (the caster\'s one slot — instead of a ramp, never beside one). Creatures that are CAST, never a token, a copy or a revived one; the counter is for good' },
  { text: 'Each dusk your castle gains 1 defence.', target: 'none', note: 'a WALL THAT MENDS: it LASTS, so it is a Legendary Effect\'s line (the caster\'s one slot). The defended castle is mended at each dusk, after the day\'s hits, while it stands' },
  { text: 'Your host gets +1/+1.', target: 'none', note: 'a HOST BUFF: it LASTS, so it is a Legendary Effect\'s line (the caster\'s one slot) — every creature of the caster\'s stands +N/+N bigger for the week, standing or joining. attacker only in practice — the defender fields no host' },
  { text: 'Your relics can be used again today.', target: 'none', note: 'attacker only — a REWIND: every relic of mine that was used today is ready again (not equipment, not a creature\'s ability). One more use, once: a spell line or a relic\'s "Sacrifice:"' },
  { text: 'Target creature hits the castle now.', target: 'own', note: 'attacker only — the charge for ONE creature: it hits at once as it would at dusk, and again at dusk. Strong on a big body: an ability used once, or a dear spell' },
  { text: 'Return target creature to your hand.', target: 'own', note: 'attacker only — one of MY creatures comes back with its card, to be cast (and paid) again: its Arrival once more, or out of a sweeper\'s way. Counters and attached enchantments are lost' },
  { text: 'Return target fallen creature to your hand.', target: 'fallen', note: 'attacker only — it aims at one of MY DEAD creatures on the board (never a token): its card is in hand again, to be cast and paid once more' },
  { text: 'Return target fallen creature to the board.', target: 'fallen', note: 'attacker only — the REVIVAL: it aims at one of MY DEAD creatures on the board (never a token), which stands again where it fell, unpaid, with its counters and healed; it does not ARRIVE again (no Arrival line, no dual attack) and attacks at dusk. A whole creature for the price of the spell — strongest on the dearest body' },
  { text: 'Neutralise the next creature your opponent casts.', target: 'none', note: 'a COUNTERSPELL, defender only — it waits, hidden, for the attacker\'s next turn: their first creature is paid, spent and never lands. Also "the next spell" (every cast that is not a creature — both roles) and "the next card" (both roles). Not an uncounterable creature. House of Nobles; a spell line or an Arrival only' },
];

/**
 * A creature's ABILITIES as text — one canonical example each, as the
 * creature prints it (a `Once:` line). The docs, the design prompt and the
 * tests read this list (every `text` must parse on a Creature).
 */
export const SIEGE_ABILITY_TEMPLATES: { text: string; note: string }[] = [
  { text: 'Once: Cast the last spell you cast this week again, for free.', note: 'the REPEAT — an ability only; the repeated spell asks for its target again. Spells and events only. As strong as the best spell beside it — on a small body the defender can kill first' },
  { text: 'Once: Deal 3 damage to the enemy castle.', note: 'ONE time — any attacker effect from the list above that is untargeted or aims at one of MY creatures, standing or fallen (never an enemy creature, a counterspell, the exchange or the host\'s charge). It costs no attack' },
  { text: 'Use: Target creature gets +1/+0 today.', note: 'once a DAY — and the creature that uses it does NOT attack that day (it is busy). So it belongs on a small body, or must be worth more than the creature\'s own hit' },
  { text: 'Breach: Put a +1/+1 counter on me.', note: 'GROWTH — a trigger line only (Arrival, Breach): the creature that prints it grows for good, each dusk it gets through' },
  { text: 'Wounded: I gain dual attack today.', note: 'a trigger — when the creature is dealt DAMAGE and lives (an enemy\'s spell that fell short, or one of my own at it): dual attack, focussed strike, overrun, flying, ranged or deadly for the day. Wants 2 defence or more' },
  { text: 'Breach: I die.', note: 'a DRAWBACK — one battle: it dies once it has hit the castle. A mercenary\'s line: a body well past its cost' },
  { text: 'Breach: Put a token copy of me onto your board.', note: 'a COPY of the creature that prints it — a trigger line only (Arrival, Breach). The copies do not copy again' },
  { text: 'Sacrifice: Gain 1 Red Banner mana today.', note: 'the creature DIES for it (its Fallen line resolves) — one time, at any point of my turn' },
];

/**
 * The lasting effects as text — one canonical example each, as an
 * enchantment prints it ("Enchanted creature …"); an equipment prints the
 * boons as "Equip: Bearer …". The docs, the design prompt and the tests
 * read this list (every `text` must parse on an Enchantment).
 */
export const SIEGE_LASTING_TEMPLATES: { text: string; target: SiegeTarget; note: string }[] = [
  { text: 'Enchanted creature gets +2/+2.', target: 'own', note: 'a boon — for as long as the card stays on it; on an equipment: "Equip: Bearer gets +2/+2."' },
  { text: 'Enchanted creature has flying.', target: 'own', note: 'a boon — flying, ranged, deadly or overrun; on an equipment: "Bearer has flying."' },
  { text: 'Enchanted creature gets -1/-1.', target: 'foe', note: 'a curse, defender only — for good; it dies at 0 defence. An enchantment only' },
  { text: 'Enchanted creature cannot attack.', target: 'foe', note: 'a curse, defender only — held at every dusk; not on a flyer. A kill for the price of a freeze: cost 4 or more' },
];

const NUMBER_WORDS: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5 };
const num = (raw: string): number => NUMBER_WORDS[raw] ?? Number(raw);
const NUM = '(\\d+|an?|one|two|three|four|five)';
const KEYWORD = `(${SIEGE_KEYWORDS.join('|')})`;

const FACTION_NAMES: Record<string, Faction> = {
  gaian: 'gaian',
  'dark legion': 'darkLegion',
  'red banner': 'redBanner',
  'house of nobles': 'houseOfNobles',
  empire: 'empire',
};

export const SIEGE_FACTION_LABEL: Partial<Record<Faction, string>> = {
  gaian: 'Gaian',
  darkLegion: 'Dark Legion',
  redBanner: 'Red Banner',
  houseOfNobles: 'House of Nobles',
  empire: 'Empire',
};

/** "soldiers" / "flowers and trees" → lowercase singular subtypes. */
function subTypesOf(raw: string): string[] | null {
  if (raw === 'host') return null;
  return raw
    .split(/\s+and\s+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => (s.length > 3 && s.endsWith('s') && !s.endsWith('ss') ? s.slice(0, -1) : s));
}

const WHO = '(host|[a-z]+(?: and [a-z]+)?)';

/** One effect clause (lowercase, no trailing period) → the effect, or null
 *  when the clause is not in the vocabulary. */
function parseEffect(t: string): SiegeEffect | null {
  let m = t.match(/^deal (\d+) damage to target creature$/);
  if (m) return { kind: 'damage', amount: Number(m[1]) };
  m = t.match(/^deal (\d+) damage to target creature of yours$/);
  if (m) return { kind: 'damage', amount: Number(m[1]), mine: true };
  m = t.match(/^target creature gets -(\d+)\/-(\d+) today$/);
  if (m) return { kind: 'weaken', attack: Number(m[1]), defence: Number(m[2]) };
  if (t === 'destroy target creature with a +1/+1 counter') return { kind: 'destroy', countered: true };
  m = t.match(/^destroy target creature(?: with (attack|defence) (\d+) or less)?$/);
  if (m) {
    if (!m[1]) return { kind: 'destroy' };
    return m[1] === 'attack' ? { kind: 'destroy', maxAttack: Number(m[2]) } : { kind: 'destroy', maxDefence: Number(m[2]) };
  }
  m = t.match(/^freeze target creature(?: with attack (\d+) or less)?$/);
  if (m) return m[1] ? { kind: 'freeze', maxAttack: Number(m[1]) } : { kind: 'freeze' };
  m = t.match(/^target creature gets \+(\d+)\/\+(\d+) today$/);
  if (m) return { kind: 'pump', attack: Number(m[1]), defence: Number(m[2]) };
  m = t.match(/^put a \+(\d+)\/\+(\d+) counter on target creature$/);
  if (m) return { kind: 'counter', attack: Number(m[1]), defence: Number(m[2]) };
  m = t.match(new RegExp(`^target creature gains ${KEYWORD} today$`));
  if (m) return { kind: 'grant', keyword: m[1] as SiegeKeyword };
  m = t.match(new RegExp(`^target creature with a \\+1/\\+1 counter gains ${KEYWORD} today$`));
  if (m) return { kind: 'grant', keyword: m[1] as SiegeKeyword, countered: true };
  m = t.match(/^your castle gains (\d+) defence$/);
  if (m) return { kind: 'wall', defence: Number(m[1]) };
  m = t.match(/^deal (\d+) damage to the enemy castle$/);
  if (m) return { kind: 'ram', damage: Number(m[1]) };
  m = t.match(/^deal (\d+) damage to the castle$/);
  if (m) return { kind: 'ram', damage: Number(m[1]), whoever: true };
  m = t.match(new RegExp(`^your ${WHO} gets? \\+(\\d+)\\/\\+(\\d+) today$`));
  if (m) return { kind: 'buff', attack: Number(m[2]), defence: Number(m[3]), subTypes: subTypesOf(m[1]!) };
  m = t.match(new RegExp(`^your ${WHO} gains? ${KEYWORD} today$`));
  if (m) return { kind: 'keyword', keyword: m[2] as SiegeKeyword, subTypes: subTypesOf(m[1]!) };
  m = t.match(new RegExp(`^put ${NUM} (\\d+)\\/(\\d+) ([a-z][a-z ]*?) tokens? onto your board$`));
  if (m) {
    return {
      kind: 'token',
      count: num(m[1]!),
      attack: Number(m[2]),
      defence: Number(m[3]),
      label: m[4]!.replace(/\b\w/g, (ch) => ch.toUpperCase()),
    };
  }
  m = t.match(new RegExp(`^gain ${NUM} (${Object.keys(FACTION_NAMES).join('|')}) mana today$`));
  if (m) return { kind: 'mana', faction: FACTION_NAMES[m[2]!]!, amount: num(m[1]!) };
  m = t.match(new RegExp(`^gain ${NUM} mana of the battlefield's faction today$`));
  if (m) return { kind: 'mana', faction: SIEGE_BATTLEFIELD, amount: num(m[1]!) };
  m = t.match(new RegExp(`^gain ${NUM} mana of every faction today$`));
  if (m) return { kind: 'mana', faction: SIEGE_EVERY_FACTION, amount: num(m[1]!) };
  m = t.match(new RegExp(`^gain ${NUM} relic mana today$`));
  if (m) return { kind: 'relic mana', amount: num(m[1]!) };
  m = t.match(new RegExp(`^your city gives ${NUM} more mana each day$`));
  if (m) return { kind: 'income', amount: num(m[1]!) };
  m = t.match(/^attackers (without flying )?get -(\d+)\/-(\d+) today$/);
  if (m) return { kind: 'aura', attack: Number(m[2]), defence: Number(m[3]), exceptFlying: !!m[1] };
  if (/^return target creature to its owner['’]s hand$/.test(t)) return { kind: 'bounce' };
  if (t === 'creatures deal no damage to your castle today') return { kind: 'peace' };
  m = t.match(/^non-([a-z]+) creatures deal no damage to your castle today$/);
  if (m) return { kind: 'peace', except: m[1]!.replace(/^./, (ch) => ch.toUpperCase()) };
  if (t === 'destroy all creatures') return { kind: 'wipe' };
  // a HATE spell — the wipe that reads the creature's faction
  m = t.match(new RegExp(`^destroy all (${Object.keys(FACTION_NAMES).join('|')}) creatures$`));
  if (m) return { kind: 'wipe', faction: FACTION_NAMES[m[1]!]! };
  m = t.match(/^deal (\d+) damage to every creature$/);
  if (m) return { kind: 'blast', amount: Number(m[1]) };
  if (t === 'put a token copy of target creature onto your board') return { kind: 'copy' };
  if (t === 'put a token copy of me onto your board') return { kind: 'copy', me: true };
  if (t === 'i die') return { kind: 'perish' };
  m = t.match(new RegExp(`^i gain ${KEYWORD} today$`));
  if (m) return { kind: 'gain', keyword: m[1] as SiegeKeyword };
  m = t.match(/^deal (\d+) damage to any target$/);
  if (m) return { kind: 'damage', amount: Number(m[1]), any: true };
  m = t.match(/^put a \+(\d+)\/\+(\d+) counter on me$/);
  if (m) return { kind: 'grow', attack: Number(m[1]), defence: Number(m[2]) };
  if (/^the attacker['’]s weakest creature dies$/.test(t)) return { kind: 'edict' };
  if (t === 'shield target creature') return { kind: 'shield' };
  if (t === 'destroy every enemy enchantment on target creature') return { kind: 'break' };
  if (t === 'target creature gets double attack today. it dies at dusk') return { kind: 'frenzy' };
  m = t.match(/^neutralise the next (creature|spell|card) your opponent casts$/);
  if (m) return { kind: 'neutralise', what: m[1] as SiegeNeutralised };
  m = t.match(new RegExp(`^put ${NUM} cards? from your sideboard into your hand$`));
  if (m) return { kind: 'fetch', count: num(m[1]!) };
  if (t === 'exchange your hand with your sideboard') return { kind: 'exchange' };
  if (t === 'your host hits the castle now') return { kind: 'charge' };
  m = t.match(/^your opponent['’]s spells cost (\d+) more today$/);
  if (m) return { kind: 'toll', amount: Number(m[1]) };
  if (t === 'the enemy castle\'s bonus is disabled today') return { kind: 'suppress' };
  if (t === 'the enemy castle\'s bonus is disabled for good') return { kind: 'suppress', forGood: true };
  m = t.match(/^your creatures with a \+1\/\+1 counter get \+(\d+)\/\+(\d+) today$/);
  if (m) return { kind: 'buff', attack: Number(m[1]), defence: Number(m[2]), subTypes: null, countered: true };
  m = t.match(/^creatures you cast arrive with a \+(\d+)\/\+\1 counter$/);
  if (m) return { kind: 'blessing', amount: Number(m[1]) };
  m = t.match(/^each dusk your castle gains (\d+) defence$/);
  if (m) return { kind: 'rebuildEachDusk', amount: Number(m[1]) };
  m = t.match(/^your host gets \+(\d+)\/\+\1$/);
  if (m) return { kind: 'hostBuff', amount: Number(m[1]) };
  m = t.match(/^your relics cost (\d+) less$/);
  if (m) return { kind: 'forge', amount: Number(m[1]) };
  if (t === 'your relics can be used again today') return { kind: 'rewind' };
  if (t === 'cast the last spell you cast this week again, for free') return { kind: 'repeat' };
  if (t === 'target creature hits the castle now') return { kind: 'strike' };
  if (t === 'return target creature to your hand') return { kind: 'withdraw' };
  if (t === 'return target fallen creature to your hand') return { kind: 'raise' };
  if (t === 'return target fallen creature to the board') return { kind: 'revive' };
  return null;
}

/** One lasting clause, its subject taken off ("gets +2/+2", "has flying",
 *  "cannot attack") → the effect, or null. */
function parseLasting(t: string): SiegeLastingEffect | null {
  let m = t.match(/^gets \+(\d+)\/\+(\d+)$/);
  if (m) return { kind: 'attach', attack: Number(m[1]), defence: Number(m[2]) };
  m = t.match(new RegExp(`^has ${KEYWORD}$`));
  if (m) return { kind: 'attach keyword', keyword: m[1] as SiegeKeyword };
  m = t.match(/^gets -(\d+)\/-(\d+)$/);
  if (m) return { kind: 'curse', attack: Number(m[1]), defence: Number(m[2]) };
  if (t === 'cannot attack') return { kind: 'bind' };
  return null;
}

/** Why a parsed effect is not allowed on any card (null = it is). */
function effectIssue(effect: SiegeEffect): string | null {
  if (effect.kind !== 'grant' && effect.kind !== 'keyword' && effect.kind !== 'attach keyword') return null;
  // a creature that has GROWN may be given what a creature may gain by itself
  if (effect.kind === 'grant' && effect.countered && GAINABLE.includes(effect.keyword)) return null;
  if (PRINTED_KEYWORDS.includes(effect.keyword)) return `${effect.keyword} is printed on a creature — it cannot be granted`;
  if (ARRIVAL_KEYWORDS.includes(effect.keyword)) return `${effect.keyword} is for the day a creature arrives — it cannot be granted`;
  return null;
}

/** A fetch, the exchange and the charge are a SPELL's — never a
 *  creature's trigger or a relic's ability (no second dusk every day,
 *  no hand that refills itself). */
const isSpellOnly = (effect: SiegeEffect): boolean => effect.kind === 'fetch' || effect.kind === 'exchange' || effect.kind === 'charge';
const SPELL_ONLY = 'a fetch, the exchange and the charge are cast — a spell line only';
/** A RELIC may hold a fetch (a card a day is its whole use) and — by
 *  `Sacrifice:` alone — the charge: one extra hit, never one every day. */
const CHARGE_ONCE = 'a relic charges once — the charge is a "Sacrifice:" line, never a "Use:"';
/** A FORGE lasts — it is a Legendary Effect's line, never a creature's or
 *  a relic's. */
const FORGE_ONLY = 'cheaper relics last — a Legendary Effect\'s line only';
/** … and so does a wall that mends itself, each dusk, for a week. */
const REBUILD_LASTS = 'a wall that mends lasts — a Legendary Effect\'s line only';
/** … and so does a host buff (Saffron's conscription decree). */
const HOSTBUFF_LASTS = 'a host buff lasts — a Legendary Effect\'s line only';
/** … and so does a BLESSING. */
const BLESSING_ONLY = 'a blessing lasts — a Legendary Effect\'s line only';
/** A REWIND is one more use, once: a spell's line or a relic's
 *  `Sacrifice:` — never a `Use:` (two uses every day) or a creature's. */
const REWIND_ONCE = 'a rewind is one more use, once — a spell line or a relic\'s "Sacrifice:" only';

/** "… me" is the creature that prints the line — as it arrives or hits; a
 *  dead one (Fallen) leaves no body to copy or to grow. */
const ofMe = (effect: SiegeEffect): boolean => effect.kind === 'grow' || effect.kind === 'perish' || effect.kind === 'gain' || (effect.kind === 'copy' && !!effect.me);
const ME_ONLY = '"me" is the creature that prints the line — an Arrival, a Wounded or a Breach line only';
/** What a creature may gain for the day by its own line — or be given once
 *  it has grown. */
const GAINABLE: SiegeKeyword[] = ['dual attack', 'focussed strike', 'overrun', 'flying', 'ranged', 'deadly'];

const REPEAT_ONLY = 'the repeat is a creature\'s ability — a "Once:", "Use:" or "Sacrifice:" line only';

/** One line for ladders, pills and the play-by-play. */
export function siegeEffectSummary(effect: SiegeEffect): string {
  const plural = (s: string) => {
    const cap = s.charAt(0).toUpperCase() + s.slice(1);
    return /dead$/.test(s) ? cap : `${cap}s`;
  };
  const who = (subTypes: string[] | null) => (subTypes ? `your ${subTypes.map(plural).join(' & ')}` : 'your host');
  switch (effect.kind) {
    case 'damage':
      return `${effect.amount} damage to ${effect.any ? 'any target' : effect.mine ? 'a creature of yours' : 'a creature'}`;
    case 'gain':
      return `it gains ${effect.keyword} today`;
    case 'weaken':
      return `a creature gets −${effect.attack}/−${effect.defence} today`;
    case 'destroy':
      return effect.countered
        ? 'destroy a creature with a +1/+1 counter'
        : effect.maxAttack != null
        ? `destroy a creature with attack ${effect.maxAttack} or less`
        : effect.maxDefence != null
          ? `destroy a creature with defence ${effect.maxDefence} or less`
          : 'destroy a creature';
    case 'freeze':
      return effect.maxAttack != null ? `freeze a creature with attack ${effect.maxAttack} or less` : 'freeze a creature';
    case 'pump':
      return `a creature gets +${effect.attack}/+${effect.defence} today`;
    case 'counter':
      return `+${effect.attack}/+${effect.defence} counter`;
    case 'grant':
      return `a creature${effect.countered ? ' with a +1/+1 counter' : ''} gains ${effect.keyword} today`;
    case 'wall':
      return `castle wall +${effect.defence}`;
    case 'ram':
      return effect.whoever ? `${effect.damage} damage to the castle` : `${effect.damage} damage to the enemy castle`;
    case 'buff':
      return `${effect.countered ? 'your creatures with a +1/+1 counter' : who(effect.subTypes)} +${effect.attack}/+${effect.defence} today`;
    case 'keyword':
      return `${who(effect.subTypes)} ${effect.subTypes ? 'gain' : 'gains'} ${effect.keyword} today`;
    case 'token':
      return `${effect.count > 1 ? `${effect.count}× ` : ''}${effect.attack}/${effect.defence} ${effect.label} token`;
    case 'mana':
      return effect.faction === SIEGE_BATTLEFIELD
        ? `+${effect.amount} mana of the battlefield's faction today`
        : effect.faction === SIEGE_EVERY_FACTION
          ? `+${effect.amount} mana of every faction today`
          : `+${effect.amount} ${SIEGE_FACTION_LABEL[effect.faction] ?? effect.faction} mana today`;
    case 'relic mana':
      return `+${effect.amount} relic mana today`;
    case 'income':
      return `your city gives +${effect.amount} mana each day`;
    case 'rebuildEachDusk':
      return `the castle gains +${effect.amount} defence at each dusk`;
    case 'hostBuff':
      return `your host stands +${effect.amount}/+${effect.amount} bigger`;
    case 'aura':
      return `attackers${effect.exceptFlying ? ' without flying' : ''} −${effect.attack}/−${effect.defence}`;
    case 'bounce':
      return 'return a creature to its owner’s hand';
    case 'peace':
      return `peace — ${effect.except ? `non-${effect.except} ` : ''}creatures deal no damage to the castle today`;
    case 'wipe':
      return `every ${effect.faction ? `${SIEGE_FACTION_LABEL[effect.faction] ?? effect.faction} ` : ''}creature that stood there yesterday dies`;
    case 'blast':
      return `${effect.amount} damage to every creature that stood there yesterday`;
    case 'edict':
      return 'the attacker’s weakest creature dies';
    case 'copy':
      return effect.me ? 'a token copy of itself' : 'a token copy of a creature';
    case 'perish':
      return 'it dies';
    case 'grow':
      return `+${effect.attack}/+${effect.defence} counter on itself`;
    case 'shield':
      return 'shield a creature — the next kill or freeze does nothing';
    case 'break':
      return 'every enemy enchantment on a creature is destroyed';
    case 'frenzy':
      return 'a creature attacks for double today and dies at dusk';
    case 'neutralise':
      return `neutralise the next ${effect.what} the opponent casts`;
    case 'fetch':
      return effect.count === 1 ? 'a card comes from your sideboard into your hand' : `${effect.count} cards come from your sideboard into your hand`;
    case 'exchange':
      return 'your hand and your sideboard change places';
    case 'charge':
      return 'your host hits the castle now';
    case 'toll':
      return `the opponent's spells cost ${effect.amount} more today`;
    case 'suppress':
      return effect.forGood ? 'the enemy castle\'s bonus is disabled, for good' : 'the enemy castle\'s bonus is disabled today';
    case 'forge':
      return `your relics cost ${effect.amount} less`;
    case 'blessing':
      return `creatures you cast arrive with a +${effect.amount}/+${effect.amount} counter`;
    case 'rewind':
      return 'your relics can be used again today';
    case 'repeat':
      return 'the last spell you cast is cast again, for free';
    case 'strike':
      return 'a creature hits the castle now';
    case 'withdraw':
      return 'a creature of yours returns to your hand';
    case 'raise':
      return 'a fallen creature of yours returns to your hand';
    case 'revive':
      return 'a fallen creature of yours stands on the board again';
    case 'attach':
      return `attached: +${effect.attack}/+${effect.defence}`;
    case 'attach keyword':
      return `attached: ${effect.keyword}`;
    case 'curse':
      return `cursed: −${effect.attack}/−${effect.defence} for good`;
    case 'bind':
      return 'cursed: it cannot attack';
  }
}

// ── the script ────────────────────────────────────────────────────────────────

/** A card's rules text, read. */
export interface SiegeScript {
  keywords: SiegeKeyword[];
  /** Effects that resolve when the creature joins the board. */
  arrival: SiegeEffect[];
  /** Effects that resolve when the creature dies (`Fallen:`). */
  fallen: SiegeEffect[];
  /** Effects that resolve when the creature is dealt damage and lives
   *  (`Wounded:`). */
  wounded: SiegeEffect[];
  /** Effects that resolve each dusk the creature hits the castle (`Breach:`). */
  breach: SiegeEffect[];
  /** A creature's ABILITY — its ONE line, used from the board; `head`
   *  says how often: `once` (one time), `use` (once a day — the creature
   *  does not attack that day), `sacrifice` (it dies for it). */
  ability: SiegeEffect[];
  head: SiegeAbilityHead | null;
  /** A PACT — the creature's second colour: one mana of its cost must be
   *  this faction's, beside the one of its own (`siegePay`). */
  pact: Faction | null;
  /** A spell's effects, in printed order — an ENCHANTMENT's are lasting
   *  ones (`isSiegeLasting`): the card stays on its target. */
  effects: SiegeEffect[];
  /** A spell's DRAWBACK — the one battle day it can be cast on (0 =
   *  Wednesday … 4 = Sunday); null: any day. */
  castDay: number | null;
  /** A DRAWBACK — the one battle day the card cannot be cast on (a
   *  creature's, or a spell's); null: none. */
  notDay: number | null;
  /** An EQUIPMENT's boons (`Equip:`) — what its bearer gets. */
  equip: SiegeLastingEffect[];
  /** A relic's ONE ability — what resolves when it is used on the board. */
  use: SiegeEffect[];
  /** A city's bonus for its defender (none, or one). */
  city: SiegeCityBonus[];
  /** The relic leaves the board when used (`Sacrifice:`), else it is
   *  usable once a day (`Use:`). */
  sacrifice: boolean;
  /** Every line the vocabulary does not cover, with the reason. Empty for
   *  a card of our own set. */
  issues: string[];
}

/** The battle days, in order — what a day-bound spell names. */
export const SIEGE_DAYS = ['Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;

/** Why `card` cannot be cast on battle day `day` — "Cast only on Saturday."
 *  on any other; null: the day is not in its way. */
export function siegeDayRefusal(card: { types: string[]; ruleText: string }, day: number): string | null {
  const { castDay, notDay } = siegeScriptOf(card);
  if (notDay === day) return `not on ${SIEGE_DAYS[day]}`;
  return castDay == null || castDay === day ? null : `only on ${SIEGE_DAYS[castDay]}`;
}

const cache = new Map<string, SiegeScript>();

/** The sub-type of a LEGENDARY EFFECT — a spell whose effect stays in
 *  force for its caster. A player has ONE at a time: a new one replaces it. */
export const SIEGE_LEGENDARY = 'Legendary Effect';
/** Its reminder, as a card face prints it. */
export const SIEGE_LEGENDARY_RULE = 'It stays in force for the week. You have one at a time: a new one replaces it.';

/** Is this card a Legendary Effect? */
export function isSiegeLegendary(card: { types: string[]; subTypes: string[] }): boolean {
  return card.subTypes.includes(SIEGE_LEGENDARY) && !card.types.includes('Creature') && !card.types.includes('City') && !card.types.includes('Relic');
}

/** The lasting effects a Legendary Effect may carry: the ramp, the forge
 *  (cheaper relics), the blessing (counters on what I cast) and the wall
 *  that mends (card-script.md 0.64 — the Decrees). */
export const isSiegeLegendaryEffect = (effect: SiegeEffect): boolean => effect.kind === 'income' || effect.kind === 'forge' || effect.kind === 'blessing' || effect.kind === 'rebuildEachDusk' || effect.kind === 'hostBuff';

/** What is wrong with a card as a Legendary Effect, or as a spell that is
 *  none: a lasting ramp on a spell IS a Legendary Effect, and a Legendary
 *  Effect carries nothing else. Null — fine. */
export function siegeLegendaryIssue(card: { types: string[]; subTypes: string[]; ruleText: string }): string | null {
  if (card.types.includes('Creature') || card.types.includes('City') || card.types.includes('Relic')) {
    return card.subTypes.includes(SIEGE_LEGENDARY) ? 'only a spell is a Legendary Effect' : null;
  }
  const { effects } = siegeScriptOf(card);
  const lasting = effects.filter(isSiegeLegendaryEffect);
  if (isSiegeLegendary(card)) {
    return effects.length > 0 && lasting.length === effects.length ? null : 'a Legendary Effect carries only lasting effects ("Your city gives N more mana each day.", "Each dusk your castle gains N defence.", "Your relics cost N less.", "Creatures you cast arrive with a +N/+N counter.")';
  }
  return lasting.length > 0 ? 'a spell whose effect lasts is a Legendary Effect' : null;
}

/** A PACT's reminder, as a card face prints it. */
export const siegePactRule = (pact: Faction): string => `One mana of my cost must be ${SIEGE_FACTION_LABEL[pact] ?? pact} mana.`;

/** What is wrong with a card's pact — null when it has none, or a sound
 *  one: another faction than its own, on a cost that holds both colours. */
export function siegePactIssue(card: { types: string[]; factions: Faction[]; cost: number; ruleText: string }): string | null {
  const { pact } = siegeScriptOf(card);
  if (!pact) return null;
  if (card.factions.includes(pact)) return 'a pact names ANOTHER faction than the card\'s own';
  if (card.cost < 2) return 'a pact card costs at least 2 — one mana of each colour';
  return null;
}

/** Read a card's rules text. `types` picks the line forms that are legal. */
export function siegeScriptOf(card: { types: string[]; ruleText: string }): SiegeScript {
  const isCity = card.types.includes('City');
  const isCreature = card.types.includes('Creature');
  const isRelic = !isCity && !isCreature && card.types.includes('Relic');
  const isEnchantment = !isCity && !isCreature && !isRelic && card.types.includes('Enchantment');
  const key = `${isCity ? 'city' : isCreature ? 'creature' : isRelic ? 'relic' : isEnchantment ? 'enchantment' : 'spell'}\u0000${card.ruleText}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const script: SiegeScript = { keywords: [], arrival: [], fallen: [], wounded: [], breach: [], ability: [], head: null, pact: null, effects: [], castDay: null, notDay: null, equip: [], use: [], city: [], sacrifice: false, issues: [] };
  let headed = false; // a relic's ability has had its `Use:` / `Sacrifice:` / `Equip:` line
  let equipping = false; // … and it was `Equip:` — the lines that follow are the bearer's
  const lines = card.ruleText
    .replace(/\([^)]*\)/g, '')
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  for (const line of lines) {
    const bare = line.replace(/\.$/, '').trim();
    const t = bare.toLowerCase();
    const issue = (why: string) => script.issues.push(`${why}: "${line}"`);

    // the DAY a creature or a spell cannot be cast on — a drawback, no effect
    const never = t.match(/^cannot be cast on ([a-z]+)$/);
    if (never && !isCity && !isRelic && !isEnchantment) {
      const off = SIEGE_DAYS.findIndex((d) => d.toLowerCase() === never[1]);
      if (off < 0) issue('a battle day is Wednesday to Sunday');
      else if (script.notDay != null || script.castDay != null) issue('a card names one day');
      else script.notDay = off;
      continue;
    }

    if (isCity) {
      // ONE line: what the city gives its defender
      const bonus = parseCityBonus(t);
      if (!bonus) issue('not a city bonus');
      else if (script.city.length > 0) issue('a city has one bonus');
      else script.city.push(bonus);
      continue;
    }

    if (isCreature) {
      // a trigger line: when it arrives, when it dies, when it hits the castle
      // an ABILITY line: used from the board — it may aim at one of my
      // own creatures (there is no enemy creature to aim at)
      const able = t.match(/^(once|use|sacrifice): (.+)$/);
      if (able) {
        const effect = parseEffect(able[2]!);
        if (!effect) issue('unknown effect');
        else if (effectIssue(effect)) issue(effectIssue(effect)!);
        else if (siegeEffectTarget(effect) === 'any') issue('damage to any target is a spell\'s line');
        else if (siegeEffectTarget(effect) === 'foe') issue('a creature\'s ability cannot target an enemy creature — only the attacker has creatures');
        else if (effect.kind === 'neutralise') issue('a counterspell is cast — a spell line or an Arrival');
        else if (effect.kind === 'exchange' || effect.kind === 'charge') issue(SPELL_ONLY);
        else if (ofMe(effect)) issue(ME_ONLY);
        else if (effect.kind === 'forge' || effect.kind === 'rebuildEachDusk' || effect.kind === 'hostBuff') issue(effect.kind === 'forge' ? FORGE_ONLY : effect.kind === 'hostBuff' ? HOSTBUFF_LASTS : REBUILD_LASTS);
        else if (effect.kind === 'blessing') issue(BLESSING_ONLY);
        else if (effect.kind === 'rewind') issue(REWIND_ONCE);
        else if (script.head) issue('a creature has one ability');
        else {
          script.ability.push(effect);
          script.head = able[1] as SiegeAbilityHead;
        }
        continue;
      }
      // a PACT line: the second colour of the cost
      const pact = t.match(/^pact: (.+)$/);
      if (pact) {
        const faction = FACTION_NAMES[pact[1]!];
        if (!faction) issue('a pact names a faction');
        else if (script.pact) issue('a creature has one pact');
        else script.pact = faction;
        continue;
      }
      const trigger = t.match(/^(arrival|fallen|wounded|breach): (.+)$/);
      if (trigger) {
        const when = trigger[1] as 'arrival' | 'fallen' | 'wounded' | 'breach';
        const effect = parseEffect(trigger[2]!);
        if (!effect) issue('unknown effect');
        else if (effectIssue(effect)) issue(effectIssue(effect)!);
        else if (siegeEffectTarget(effect) !== 'none') issue(when === 'arrival' ? 'an arrival cannot target' : `a ${when} line cannot target`);
        else if (effect.kind === 'neutralise' && when !== 'arrival') issue('a counterspell is cast — a spell line or an Arrival');
        else if (isSpellOnly(effect)) issue(SPELL_ONLY);
        else if (effect.kind === 'forge' || effect.kind === 'rebuildEachDusk' || effect.kind === 'hostBuff') issue(effect.kind === 'forge' ? FORGE_ONLY : effect.kind === 'hostBuff' ? HOSTBUFF_LASTS : REBUILD_LASTS);
        else if (effect.kind === 'blessing') issue(BLESSING_ONLY);
        else if (effect.kind === 'rewind') issue(REWIND_ONCE);
        else if (effect.kind === 'repeat') issue(REPEAT_ONLY);
        else if (ofMe(effect) && when === 'fallen') issue(ME_ONLY);
        else if (effect.kind === 'gain' && !GAINABLE.includes(effect.keyword)) issue(`${effect.keyword} cannot be gained for a day`);
        else if (effect.kind === 'perish' && when !== 'breach') issue('"I die" is a Breach line — after one battle');
        else script[when].push(effect);
        continue;
      }
      const words = t.split(/\s*,\s*/);
      if (words.every((w) => (SIEGE_KEYWORDS as string[]).includes(w))) {
        for (const w of words) if (!script.keywords.includes(w as SiegeKeyword)) script.keywords.push(w as SiegeKeyword);
        if (script.keywords.includes('dual attack') && script.keywords.includes('fatigue')) {
          issue('fatigue holds the one hit a dual attack doubles');
        }
        continue;
      }
      issue('not a keyword line, an Arrival / Fallen / Breach line, an ability (Once / Use / Sacrifice) or a Pact');
      continue;
    }

    if (isRelic) {
      // ONE ability: a `Use:`, `Sacrifice:` or `Equip:` line, then plain lines
      const head = t.match(/^(use|sacrifice|equip): (.+)$/);
      if (head && headed) {
        issue('a relic has one ability');
        continue;
      }
      if (!head && !headed) {
        issue('a relic stays on the board — its ability starts with "Use:", "Sacrifice:" or "Equip:"');
        continue;
      }
      if (head) {
        headed = true;
        script.sacrifice = head[1] === 'sacrifice';
        equipping = head[1] === 'equip';
      }
      if (equipping) {
        // EQUIPMENT — every line is a boon for its bearer
        const clause = (head ? head[2]! : t).match(/^bearer (.+)$/);
        const boon = clause ? parseLasting(clause[1]!) : null;
        if (!boon) issue('an equipment line reads "Bearer gets +X/+Y" or "Bearer has <keyword>"');
        else if (effectIssue(boon)) issue(effectIssue(boon)!);
        else if (siegeEffectTarget(boon) !== 'own') issue('an equipment is carried by my own creature — a curse is an enchantment');
        else script.equip.push(boon);
        continue;
      }
      const effect = parseEffect(head ? head[2]! : t);
      if (!effect) issue('unknown effect');
      else if (effectIssue(effect)) issue(effectIssue(effect)!);
      else if (siegeEffectTarget(effect) !== 'none' && effect.kind !== 'grant') issue('a relic cannot target — but to give one of my creatures a keyword');
      else if (ofMe(effect)) issue(ME_ONLY);
      else if (effect.kind === 'neutralise') issue('a counterspell is cast — a spell line or an Arrival');
      else if (effect.kind === 'exchange') issue(SPELL_ONLY);
      else if (effect.kind === 'charge' && !script.sacrifice) issue(CHARGE_ONCE);
      else if (effect.kind === 'forge' || effect.kind === 'rebuildEachDusk' || effect.kind === 'hostBuff') issue(effect.kind === 'forge' ? FORGE_ONLY : effect.kind === 'hostBuff' ? HOSTBUFF_LASTS : REBUILD_LASTS);
      else if (effect.kind === 'blessing') issue(BLESSING_ONLY);
      else if (effect.kind === 'rewind' && !script.sacrifice) issue(REWIND_ONCE);
      else if (effect.kind === 'repeat') issue(REPEAT_ONLY);
      else script.use.push(effect);
      continue;
    }

    if (isEnchantment) {
      // it STAYS on the creature it is cast at: every line is a lasting effect
      const clause = t.match(/^enchanted creature (.+)$/);
      const lasting = clause ? parseLasting(clause[1]!) : null;
      if (!lasting) issue('an enchantment stays on a creature — its lines read "Enchanted creature …"');
      else if (effectIssue(lasting)) issue(effectIssue(lasting)!);
      else script.effects.push(lasting);
      continue;
    }

    // the DAY a spell is bound to — a drawback, no effect
    const bound = t.match(/^cast only on ([a-z]+)$/);
    if (bound) {
      const on = SIEGE_DAYS.findIndex((d) => d.toLowerCase() === bound[1]);
      if (on < 0) issue('a battle day is Wednesday to Sunday');
      else if (script.castDay != null || script.notDay != null) issue('a card names one day');
      else script.castDay = on;
      continue;
    }

    // an IT line — it stays on the creature the targeted line before it
    // picked ("Target creature gets +2/+0 today. / It gains flying today."):
    // ONE creature for both lines, where a second "Target creature" line
    // asks for its own pick
    const it = t.match(/^(?:it|that creature) (.+)$/);
    const effect = parseEffect(it ? `target creature ${it[1]}` : t);
    if (!effect) {
      issue('unknown effect');
      continue;
    }
    if (ofMe(effect)) {
      issue(ME_ONLY);
      continue;
    }
    if (effectIssue(effect)) {
      issue(effectIssue(effect)!);
      continue;
    }
    if (effect.kind === 'repeat') {
      issue(REPEAT_ONLY);
      continue;
    }
    if (it) {
      const aim = siegeEffectTarget(effect);
      const before = script.effects[script.effects.length - 1];
      if (aim === 'none' || aim === 'any' || aim === 'either') {
        issue('an "It" line aims at the creature the targeted line before it picked');
      } else if (!before || isSiegeLasting(before) || siegeEffectIsIt(before) || siegeEffectTarget(before) === 'none') {
        issue('an "It" line needs a targeted line before it');
      } else {
        (effect as { it?: true }).it = true;
        script.effects.push(effect);
      }
      continue;
    }
    script.effects.push(effect);
  }

  if (!isCity && !isCreature && !isRelic) {
    const targets = new Set(script.effects.map(siegeEffectTarget));
    if (targets.has('foe') && targets.has('own')) {
      script.issues.push(isEnchantment ? 'an enchantment is a boon or a curse — not both' : 'a spell cannot target both sides');
    }
    // a BREAK points at my creature or an enemy's, by the role that casts it
    if (targets.has('either') && (targets.has('foe') || targets.has('own') || targets.has('fallen'))) {
      script.issues.push('a break aims alone — no other line of the card may target');
    }
    // … and so does damage to any target
    if (targets.has('any') && (targets.has('foe') || targets.has('own') || targets.has('fallen') || targets.has('either'))) {
      script.issues.push('damage to any target aims alone — no other line of the card may target');
    }
    // one target a card: a fallen creature is not a standing one
    if (targets.has('fallen') && (targets.has('foe') || targets.has('own'))) {
      script.issues.push('a spell cannot target a fallen creature and a standing one');
    }
  }
  cache.set(key, script);
  return script;
}

// ── the card face ─────────────────────────────────────────────────────────────

/** One printed ability line: a bold head and, for keywords, its rule. */
export interface SiegeTextLine {
  head: string;
  rule: string;
}

/** A `Wounded:` line's reminder — when it goes off, and what the keyword
 *  it gives does that day. */
const GAINED_RULE: Partial<Record<SiegeKeyword, string>> = {
  'dual attack': 'I deal double damage to the castle that day.',
  'focussed strike': 'My damage to the castle cannot be prevented that day.',
  overrun: 'My attack cannot be reduced that day.',
};
const woundedRule = (line: string): string => {
  const gained = line.match(/^wounded: i gain ([a-z ]+) today\.?$/i)?.[1]?.toLowerCase() as SiegeKeyword | undefined;
  if (!/^wounded:/i.test(line)) return '';
  return `When I am dealt damage and live.${gained && GAINED_RULE[gained] ? ` ${GAINED_RULE[gained]}` : ''}`;
};

/** What a keyword given to a GROWN creature does that day — its print's
 *  rule speaks of the day a creature arrives. */
const GRANTED_RULE: Partial<Record<SiegeKeyword, string>> = {
  'dual attack': 'It deals double damage to the castle that day.',
  'focussed strike': 'Its damage to the castle cannot be prevented that day.',
};
const grantedRule = (line: string): string => {
  const keyword = line.match(/with a \+1\/\+1 counter gains ([a-z ]+) today\.?$/i)?.[1]?.toLowerCase() as SiegeKeyword | undefined;
  return (keyword && GRANTED_RULE[keyword]) ?? '';
};

/**
 * A card's rules text as it is PRINTED — on the rendered card and in the
 * card popover alike: every keyword on its own line with its one-line
 * rule, then the card's other lines as written. `extraKeywords` adds what
 * a creature holds beyond its print (granted on the board today).
 */
export function siegeTextLines(card: { types: string[]; subTypes?: string[]; ruleText: string }, extraKeywords: string[] = []): SiegeTextLine[] {
  const script = siegeScriptOf(card);
  const keywords = new Set<string>([...script.keywords, ...extraKeywords]);
  const isCreature = card.types.includes('Creature');
  const isKeywordLine = (line: string): boolean =>
    line
      .replace(/\.$/, '')
      .toLowerCase()
      .split(/\s*,\s*/)
      .every((w) => w in SIEGE_KEYWORD_RULES);
  const rest = card.ruleText
    .replace(/\([^)]*\)/g, '')
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter((line) => line && !(isCreature && isKeywordLine(line)));
  const isPactLine = (line: string): boolean => isCreature && /^pact:/i.test(line);
  return [
    // a PACT is part of the cost — it is read first, with what it asks
    ...(script.pact ? [{ head: `Pact: ${SIEGE_FACTION_LABEL[script.pact] ?? script.pact}`, rule: siegePactRule(script.pact) }] : []),
    // a Legendary Effect says what it is before what it does
    ...(isSiegeLegendary({ types: card.types, subTypes: card.subTypes ?? [] }) ? [{ head: SIEGE_LEGENDARY, rule: SIEGE_LEGENDARY_RULE }] : []),
    ...[...keywords].map((k) => ({
      head: k.charAt(0).toUpperCase() + k.slice(1),
      rule: SIEGE_KEYWORD_RULES[k as SiegeKeyword] ?? '',
    })),
    ...rest.filter((line) => !isPactLine(line)).map((line) => ({ head: line, rule: (isCreature ? woundedRule(line) : '') || grantedRule(line) })),
  ];
}
