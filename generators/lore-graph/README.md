# Graphe du lore

Interactive graph of every named character in Crownicles, plus the places and relations between them. It is meant as a reference when rewriting the story and designing quests.

Open `index.html` directly (no server needed). The data lives in `lore-data.js`.

## Features

- The row of categories is both the legend and a filter: royalty, NPCs, merchants, deities, spirits, legends, bosses, pets, factions, pop-culture references, staff (hidden by default) and places.
- Unique roles without a proper name ("le Roi", "la Sorcière"…) are hollow shapes.
- Links are green (close), red (opposed), gold (power and service) or grey (the rest).
- Clicking a node, or a row of the list, opens its sheet: role, description, quotes, clickable links and sources (`file:key` in `Lang/fr`, linked to GitHub at the extracted commit; `branch/file:key` links to that branch, or to the one it was merged into, see `MERGED_BRANCHES` in `app.js`). Its direct links are highlighted and the address gets `#id`, so a sheet can be shared.
- Double-clicking a node, or "Isoler ses liens", keeps only its surroundings, up to 1, 2 or 3 links away. The filters still apply.
- Names keep the same size on screen, the most linked first, and never overlap; the others appear when zooming in.
- The layout is the same at every visit and still once computed. Links to places and to the player are weak, so they do not pull the clusters together.
- The player is shown by default in the proposal, where it is the hub of the quest lines, and hidden in the current lore, where its many links would swamp the graph.
- The list shows what is in the graph, or with **"À relier"** the named characters with no link to any other character: good candidates for new quests. The search looks through everything, by name, alias, role and description.
- "Réglages et export" holds the relation filters and the PNG and JSON exports.

## Data

`extract/*.json` holds characters, relations and places in this shape:

```json
{"characters": [{"id", "name", "aliases", "named", "category", "role", "description", "locations", "sources", "quotes"}],
 "relations": [{"from", "to", "type", "label", "source"}],
 "places": [{"id", "name", "description", "sources"}]}
```

| File | Content |
|---|---|
| `A.json`, `B.json` | `Lang/fr/events.json` (big events 1-45 and 46-89) |
| `C1.json`, `C2.json` | `Lang/fr/smallEvents.json` |
| `D1.json` | `commands.json` → `report.city` (inns, blacksmiths, enchanter, notary, guild domain…) |
| `D2.json` | `models.json` (map locations, missions, PvE stories, monsters, items), `advices.json`, other `commands.json` keys |
| `E_cities.json` | Links between inns and shops and their city (`Core/resources/cities/*.json`) |
| `F_manual.json` | Links added by hand (castle rooms, mysterious islands, travelling-merchant names) |
| `G_karma_branch.json` | Names introduced by the rewritten events of the `outcomerequirements` branch (PR #3329), since merged into `develop` |

The first six files were extracted by reading the French text of the `develop` branch (commit `d23ffe883`). Descriptions are summaries, so check the source keys before relying on a detail.

To fix or enrich the data:

1. Edit or add a file in `extract/`, then merge duplicates in `aliases.json` (`"normalized-id": "canonical-id"`).
2. Regenerate the data:

```bash
python3 build.py --commit <sha-crownicles>
```

`build.py` merges entries that share an id, name or alias, and turns each character's `locations` into "se trouve à" links.

## Proposition de refonte

The header selector switches to `?dataset=proposition`. This dataset visualizes the lore rewrite proposal (no structured religion), described in [`documents/crownicles-lore-proposition.md`](../../documents/crownicles-lore-proposition.md). Its data lives in `proposal/proposition.json`.

```bash
python3 build.py proposal --commit proposition --out lore-proposal-data.js --var LORE_PROPOSAL
```

## Canon des lieux

`canon.py` writes appendix A of the lore proposal: for each place, what the game already says about it (description, neighbours and trip durations, city inn and shops, pet expedition zones, big events triggered there) plus the characters attached to it in `lore-data.js`. It reads the files with `git show` from a Crownicles checkout, so no checkout of the ref is needed, and replaces the block between `<!-- canon:start -->` and `<!-- canon:end -->`.

```bash
git -C ../../../Crownicles fetch origin develop
python3 canon.py --repo ../../../Crownicles --ref origin/develop
```
