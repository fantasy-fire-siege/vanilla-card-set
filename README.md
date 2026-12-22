# An open source trading card game — all cards included

Printed card faces of the **Vanilla** set, its expansion **Power Creep**,
**Olive**, a set that stands alone, and **Saffron**, another:
742 cards across
five factions, built on the libre card game
[Arcmage](https://arcmage.org). Everything here is free to print, to
change and to build on.

| Set | Cards | What it is |
| --- | --- | --- |
| Vanilla | 449 | The base set: all 448 cards of Arcmage with rules texts of this project's own, and one card of its own |
| Power Creep | 55 | An expansion played with Vanilla — the strong cards with a price: five Legendary Conquerors (creatures of two colours, whose cost needs one mana of a second faction — a *Pact*), sixteen relics, three time spells, five hate spells, and more |
| Olive | 130 | Ancient Greece, a set that stands on its own — not one Arcmage card in it. Two cities and a god per faction, each faction answering in its own way, and the new *suppress* rule: a breach can switch the defender's city bonus off for a day (`The enemy castle's bonus is disabled today.`) — the Siege-Breaker, for good. Finished: all 130 cards |
| Saffron | 108 | Ancient Egypt under the Two Pharaohs — a king of the day and a king of the night who claim to be gods and are not: no god cards, only claims, beasts and relics. The set grew rules of its own: *Afterlife* (the first death each week is answered at dawn), *Tide* (the river rises all week), *Plunder* (each landed hit fattens the raider), *Servant* (the clay answer for their masters) and the *Decree* (a Legendary Effect in the court's words) |

Every face carries the name of its set, beside its faction's.

## The sets on paper

| | |
| --- | --- |
| <a href="docs/vanilla-card-set.pdf"><img src="docs/pages/vanilla-card-set-1.png" alt="Vanilla: an open source trading card game — all 449 cards included" width="420"></a> | <a href="docs/power-creep.pdf"><img src="docs/pages/power-creep-1.png" alt="Power Creep: five Conquerors and the price of power" width="420"></a> |
| **[Vanilla](docs/vanilla-card-set.pdf)** — two pages on what is open, how a card is made and where it comes from. | **[Power Creep](docs/power-creep.pdf)** — three pages: the Conquerors, the Pact rule, and the rest of the set. |
| <a href="docs/olive.pdf"><img src="docs/pages/olive-1.png" alt="Olive: ancient Greece, finished — all 130 cards" width="420"></a> | <a href="docs/saffron.pdf"><img src="docs/pages/saffron-1.png" alt="Saffron: ancient Egypt, and one great river — all 108 cards" width="420"></a> |
| **[Olive](docs/olive.pdf)** — twelve pages: how its cards are made, its five factions, and all 130 of them, finished. | **[Saffron](docs/saffron.pdf)** — ten pages: ancient Egypt under the Two Pharaohs, its keywords, and all 108 cards. |

Every page of the four PDFs is also in [`docs/pages/`](docs/pages) as a
picture (PNG, 1588×2246).

## Find a card

**The finished faces are in [`print/`](print), one folder per set:**

- [`print/vanilla/`](print/vanilla) — the 449 cards of the base set
- [`print/power-creep/`](print/power-creep) — the 55 cards of the expansion
- [`print/olive/`](print/olive) — the 130 cards of Olive
- [`print/saffron/`](print/saffron) — the 108 cards of Saffron

A card is two files named by its id: `<id>.webp` is the full face,
`<id>.s.webp` the small tile. To find a card by name, look it up in
[`CARDS.md`](CARDS.md) — every card with its set, faction, type and artist,
and a link to its face — or in `cards.json`, which holds the same list for
programs (`set`, `file` and `tile` give the folder and the two files;
`own` says whether the card is one of this project's).

Each card is one picture, drawn by code from the card's data and its
artwork: the name, the cost, the type line, the rules text, attack and
defence (or a city's wall), and the artist and licence credit.

## What is here

| Path | What it holds |
| --- | --- |
| `print/<set>/<id>.webp` | The full card face, 630×880 — `<set>` is `vanilla`, `power-creep`, `olive` or `saffron` |
| `print/<set>/<id>.s.webp` | The small tile, 252×352 |
| `print/manifest.json` | A hash per card, used to tell which faces are out of date |
| `cards.json`, `CARDS.md` | The card index: every card's id, name, set, faction, type, cost, artist and artwork source, and where its face is |
| `art/` | The artwork of each card, without the frame |
| `backdrops/` | The parchment behind cut-out artwork, one per faction |
| `data/` | The card data: the Arcmage snapshot, this project's rules texts, its own cards, and the sets |
| `rules/` | The rules reader: the card script and the engine that says whether a card is playable |
| `game.ts` | The game definition the pipeline reads: the set, the factions, the face, the designer's brief and the gate |
| `proposals/` | Where new card designs land for review |
| `docs/vanilla-table-rules.pdf` | A rule set for playing the cards at a table — a first draft |
| `docs/vanilla-card-set.pdf`, `docs/power-creep.pdf`, `docs/olive.pdf`, `docs/saffron.pdf` | The sets on paper |
| `docs/pages/` | Every page of the PDFs as a picture (PNG, 1588×2246) |

The whole `print` folder — every set — is also attached to each release as
one download, `print.zip`.

## Play at a table

[`docs/vanilla-table-rules.pdf`](docs/vanilla-table-rules.pdf) is a rule set
for two players with printed cards: each player has one city, the city is
their life total and gives their mana — one more every turn — and creatures
attack the other city while the other side blocks. The PDF also shows what
changed from the official [Arcmage rules](https://arcmage.org/rules/) and
how to read the words printed on the faces.

It is **draft 0.1 and has not been playtested**: the deck size, the hand
size and the mana cap are first guesses. If you play it, open an issue and
say what broke.

## Make cards

This repository is not only an archive of pictures. It holds everything
needed to print the cards again, to give a card a new rules text, and to
turn a new picture into a new card.

The tool that does this is
[card-pipeline](https://github.com/addiinnocent/card-pipeline). It follows
one rule: **a model proposes, the rules reader checks, a person approves.**
A model never draws a card and never decides what goes into the set.

### Set up

You need [Node.js](https://nodejs.org) 22 or newer.

```bash
git clone https://github.com/fantasy-fire-siege/vanilla-card-set
cd vanilla-card-set
npm install
```

### The easy way: let an AI agent do it

The pipeline is made to be driven by a coding agent such as Claude Code.
Open this folder with your agent and say what you want in plain words:

- "Make a new card from `my-dragon.png` for the Red Banner — something
  aggressive."
- "Give Mounted Eagle a different rules text, more defensive."
- "Re-print all card faces."

The agent runs the commands below, shows you the candidates as finished
card faces, and waits for your choice. It cannot get a card past the rules
reader, and nothing changes in the set until you say so.

### By hand: four things you can do

**1. Make a new card from a picture.** Any picture works: your own
artwork, a freely licensed one, or an AI-generated image. Put the file
anywhere in this folder, then:

```bash
npm run design -- --art my-dragon.png --faction redBanner --prompt "something aggressive"
npm run render -- --proposal new-my-dragon
```

The first command asks a model for three different cards that fit the
picture: name, type, cost, stats and rules text. The second prints each
variant as a card face (`proposals/new-my-dragon.1.png`, `.2.png`,
`.3.png`) so you can look at them side by side. `--faction` and `--prompt`
are optional; without them the picture decides. The factions are `gaian`,
`darkLegion`, `redBanner`, `houseOfNobles` and `empire`; a relic
belongs to none.

**2. Give an existing card a new rules text.**

```bash
npm run design -- --card "Mounted Eagle" --prompt "more defensive"
npm run render -- --proposal mounted-eagle
```

The card keeps its name, artwork and faction; only the text (and, for a
creature, possibly its stats) is proposed anew.

**3. Check a design against the rules.**

```bash
npx card-pipeline check --game game.ts --proposal mounted-eagle
```

This reads a proposal's stored text with the rules reader and prints the
verdict — `ok`, `ok, check` or `REJECTED` — without asking a model. With
`--card "<name>"` it checks a card of the set; with `--set` the whole set.

**4. Print the faces.**

```bash
npm run render
```

This draws every face that is missing or out of date from the card's data
and artwork. Run it twice and the second run prints nothing, because
nothing changed. A picture that arrived after its face was printed does
not count as a change: print that card again by name,
`npm run render -- --card "<name>"`.

### What it costs, and how to try it for free

A `design` run sends the picture and the designer's brief to Anthropic's
Claude API and is billed to your own account. Sign in with
`ant auth login`, or set `ANTHROPIC_API_KEY`.

Add `--dry-run` to any `design` command to see exactly what would be sent,
without sending or paying for anything:

```bash
npm run design -- --card "Mounted Eagle" --dry-run
```

`render` and `check` need no account and cost nothing.

### What the rules reader checks

Every proposed text is read by the same code the game uses to play its
cards (`rules/`). A text it cannot play is rejected and sent back to the
model with the reason, at most twice. What you get to choose from is marked
`ok`, `ok, check` (playable, but look twice at its strength) or `REJECTED`.

### How a card gets into the set

A proposal is a file in `proposals/` and stays one until somebody approves
it. To suggest a card, open an issue or a pull request with the proposal
file, the picture, and where the picture comes from (the artist and
licence, or that it is AI-generated). That credit is printed on the card.

The card data (`data/`), the rules reader (`rules/`) and `game.ts` are
copies: they are exported from the game this set belongs to. Accepted
cards are added there and exported here again, so a pull request that
edits those files directly is read as a proposal, not merged as it is.

## Where the cards come from

- **Names, artwork and stats** of the Vanilla cards come from Arcmage, by
  the [wtactics.org](https://wtactics.org) open-source card game project.
- **Rules texts** are this project's own, written in a small strict
  vocabulary that a rules engine reads directly. They replace the Arcmage
  rules prose.
- **294 cards are this project's own** and are not Arcmage cards:
  Reinforcements in Vanilla, all 55 of Power Creep, all 130 of Olive and
  all 108 of Saffron. In `cards.json` they carry `"own": true`.
- **The faces** are printed with
  [card-pipeline](https://github.com/addiinnocent/card-pipeline).

## Licence

The card faces are derivative works of Arcmage content and are shared under
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) — see
`LICENSE`. If you use them, credit Arcmage and the artist named on the card,
and share what you make under the same licence.

The code in `rules/` and `game.ts` is MIT licensed — see `LICENSE-CODE`.

The table rules and the PDFs in `docs/` are shared under CC BY-SA 4.0 as
well.

The artwork inside each face keeps its own licence, recorded per card in
`cards.json` and credited on the face. See `ATTRIBUTION.md` for the
sources.
