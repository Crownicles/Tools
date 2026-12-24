# Réécriture des big events

Before / after viewer for the big events of Crownicles. It compares two branches of `Crownicles/Crownicles`, loaded from GitHub in the browser (`github.js`), and shows each changed event side by side: introduction, choices and outcomes. Each outcome shows its conditions, its text and its consequences (health, money, time, karma, alteration, item, materials, destination…).

Open `index.html`: it compares `master` with `develop`, or the last two branches chosen. Changing a branch reloads the comparison. The address is shareable: `index.html?base=develop&head=feat/3327-relecture-events#30` (the hash is the event id), with `&all=1` to include the unchanged events.

- "Avant" is the base branch, read at the point where the compared branch left it (like a pull request, so commits added to the base since then don't show up as reverted); "Après" is the compared branch. The number of commits ahead is under the title, the time of reading at the end of the list.
- Only the events whose texts (`Lang/fr/events.json`) or mechanics (`Core/resources/events/<id>.json`) differ are listed, unless "Voir aussi les events identiques" is checked.
- Names, icons and cities are read from the "Après" branch. Neighbours, pet rarities and pet abilities load in the background.
- A comparison uses 3 GitHub API calls (the merge base and the files of each side), plus 2 for the list of branches (shared with the other tools and kept 10 min). Unauthenticated, GitHub allows 60 calls per hour. Files come from `raw.githubusercontent.com`, which is not counted, and are kept while the page is open: reload the page to see a new push.

## Features

- The list can be searched (place, id, or words of the texts, before or after) and filtered: to review, reviewed, new, removed, unchanged. A tick marks the events of `reviewed.json` (`write-event-texts` skill). The previous / next buttons follow the filtered list.
- An outcome that exists on both sides is shown face to face, with a badge telling whether its text or its effects changed; the new ones follow, in two columns.
- An outcome hidden from a pet of the hunted or cooked species (`excludedPetTypeIds`) gets a separate "sauf familier" tag and still counts as a general outcome, as in the `validate.mjs` script of the skill.
- A field the page does not know (condition or consequence) is shown raw rather than hidden: add it to `conditionParts` or `consequences` in `app.js`.
- The health and money chips tell in their tooltip the range the game draws them in (20 % at most, `OutcomeVariation.ts`), on the branches that have it.
- Traces: the intro variants (`introVariants` in `Lang/fr/events.json`) are listed under the introduction, each with the outcomes that leave it, the ones that remove it and the other events that read it. A variant without text, that no outcome leaves or that no outcome removes is flagged in red.
- Under the title, the event's appearance conditions in words: its place, the date window, the minimum level (the game wants a level strictly above the trigger's), how often, the quest steps, and the events whose outcomes lead to it (`nextEvent`). When they changed, the old ones follow.
- **Le lieu** (folded): game description, neighbours and travel times, services, shops and inns of a city.
- **Tester avec un joueur** (folded): describe a player to grey out the outcomes they cannot get, with the reason, and see the odds of the others (the game picks uniformly among them). The profile is saved in `localStorage`.
- On a small screen the list folds, and before and after follow each other in a single column.

## Writing the events

The rules, the briefs given to the writers and the scripts that prepare, validate and apply a rewrite live in the Crownicles repository, in the `write-event-texts` skill (`.github/skills/write-event-texts/`). Review the result here once the branch is pushed.
