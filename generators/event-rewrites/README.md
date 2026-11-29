# Réécriture des big events

Before / after viewer for the big events of Crownicles. It compares two branches of `Crownicles/Crownicles`, loaded from GitHub in the browser (`github.js`), and shows each changed event side by side: introduction, choice labels and outcomes. Each outcome shows its text, its conditions and its consequences (health, money, time, karma, status effect, item, materials, destination…).

Open `index.html` directly (no server needed). The comparison is shareable: `index.html?base=develop&head=outcomerequirements#30` (the hash is the event id).

- "Avant" is the base branch, read at the point where the compared branch left it (like a pull request, so commits added to the base since then don't show up as reverted); "Après" is the compared branch.
- Only the events whose texts (`Lang/fr/events.json`) or mechanics (`Core/resources/events/<id>.json`) differ are listed, unless "Inclure les events identiques" is checked. Changed outcomes and intros get a "modifiée" badge, added ones a "nouvelle" badge.
- Place names, city menus, pet and class names and event icons are read from the "Après" branch. Neighbours and pet rarities load in the background.
- The subtitle shows how many commits the compared branch is ahead of the base one, to tell at a glance which iteration is displayed.
- Each comparison uses 5 GitHub API calls (the merge base and folder listings), plus 2 for the branch list (cached 10 min). Unauthenticated, GitHub allows 60 calls per hour. Files come from `raw.githubusercontent.com`, which is not counted.

## Features

- By default only the texts are shown: introduction, then for each choice its label and its outcomes, each with a short condition tag and one line of consequences. Outcomes with the same id sit on the same row.
- An outcome hidden from a pet of the hunted or cooked species (`excludedPetTypeIds`) gets a separate "sauf familier" tag and still counts as a general outcome, as in the `validate.mjs` script of the skill. An outcome where the player sleeps in a bed (`useBed`) shows the "lit disponible" condition and the 🛏️ consequence (the 24 h cooldown shared by every bed). Pet tag labels come from `Lang/fr/models.json`.
- An outcome that leaves a trace (`introVariant`) shows a 🔁 chip, and the intro variants (`introVariants` in `Lang/fr/events.json`) are listed under the introduction, each with the outcomes that leave it and the ones that remove it (`removeIntroVariant`, 🧹 chip); a variant without text, that no outcome leaves, or that no outcome removes, is flagged. An outcome reserved to the occurrence that shows a variant (`requirements.introVariant`) gets a "si trace" tag, an outcome hidden while the intro shows a variant (`requirements.excludedIntroVariants`) a "sauf trace" tag, and the player profile has a "Trace" field to switch between both scenes. An outcome can also read the trace of another event (`requirements.traces`, `requirements.excludedTraces`, as `{ eventId, introVariant }`): it shows the event and the variant, the profile has a "Traces d'autres events" field, and each intro variant lists the loaded events that read it. The love points an outcome gives or takes from the player's pet (`petLove`) show as 💕 or 😿.
- Under the title, the event's appearance conditions in words (its triggers, any of which fires it): the place or map attribute, the date window, the minimum level (the game wants a level strictly above the trigger's), once per day, week or year, and the loaded events whose outcomes force it next (`nextEvent`). A "déclencheurs modifiés" badge shows the old triggers when they changed.
- The place context is folded, with a one-line summary: game description, neighbours and travel times, city menu, triggers.
- The sidebar lists the events with their status (modified / new / removed), outcome counts before → after and the share of conditional outcomes.
- **Profil de joueur** (sidebar, folded): set level, karma, stats, class, pet, cooking level, a full or empty material bag, the upgrade level and enchantment of the weapon and armor, the coins carried, the weapon type, whether a bed is available and the in-game badges to grey out the outcomes this player cannot get. Possible outcomes show their odds (the game picks uniformly among them). The profile is saved in `localStorage`.
- Below 1000 px the before/after columns are interleaved in a single column.

## Writing the events

The rules, the briefs given to the writers and the scripts that prepare, validate and apply a rewrite live in the Crownicles repository, in the `write-event-texts` skill (`.github/skills/write-event-texts/`). Review the result here once the branch is pushed.
