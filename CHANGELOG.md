# Changelog

## 1.5.0 - 2026-12-14 - Portraits and tokens

- Choose a portrait and token automatically or browse matching pairs by ancestry, name and source. Lock a pair to keep it when regenerating the NPC.
- Apply pack-specific texture scales and dynamic ring subjects when creating new actors. Existing actors and scene tokens are unchanged.
- Embedded editors expose the optional artwork snapshot separately from the schema 13 NPC.
- Promoted the Foundry-tested 1.5.0-rc.1 without functional changes. Character Gallery still requires a live test. Crowd Forge 0.2.0-alpha.1 does not retain the artwork snapshot.

## 1.5.0-rc.1 - Portraits and tokens

- Added automatic and manual portrait/token pairing, world source preferences, searchable previews and artwork locks. Dynamic ring subjects and scale values are preserved on actor creation.
- Fixed a locked selection being discarded after toggling another source and unlocking.
- Added the editor-artwork capability and isolated embedded commit data from changes made by hosts. NPC schema remains at 13.
- Repaired encoding in German and English strings, preview controls and documentation. Release checks now compare localization placeholders and flag encoding errors.
- NPC Core has been tested during development. Character Gallery still needs live verification. Crowd Forge 0.2.0-alpha.1 does not persist the optional artwork field.


## 1.5.0-dev.4 - Artwork selection

- Added a searchable gallery of matching portrait and token pairs, with current choice and source labels.
- Match ancestry aliases, favor individual NPCs, and rank by profession, family, role, equipment and available gender and age metadata.
- Vary automatic suggestions within a narrow score range. Preserve locks, source restrictions and dynamic ring settings.


## 1.5.0-dev.3 - Token scaling and dynamic rings

- Read nested gallery art and preserve texture and subject scales in previews and new actor prototypes.
- Use local ring subjects when present. Keep plain tokens static and leave grid dimensions unchanged. Existing actors and scene tokens are untouched.


## 1.5.0-dev.2 – Larger artwork previews

- Click either thumbnail to enlarge it. Close with Escape, the close button or a click outside the image.

## 1.5.0-dev.1 – Portrait & Token

- Added optional world art sources, ancestry matching, paired previews, rerolls and locking.
- Added static portrait and prototype token assignment to editor actor creation.

## 1.4.2 – Skills & Strike Adjustment Controls Visibility Fix

- Fixed missing `−`/`+` controls on **every Skill/Lore modifier** and **every Strike attack bonus** in the NPC preview. Within Handlebars `{{#each}}` loops, the editor's `showStatAdjustments` flag must be read from `@root`; unqualified lookups accidentally read the skill/attack row, where the flag does not exist.
- Kept the existing in-place update logic and Actor materialization unchanged; edits remain independent and survive creation of the PF2e NPC Actor.
- Added regression tests for the nested Handlebars visibility condition, the disabled-capability behavior, and live click handling for both Skills and Strikes.
- API updated to **1.4.2**; neutral NPC schema remains **13**. No migration required.


## 1.4.1 – Numeric Controls & Independent Section Locks

- Fixed invisible +/- adjustments: the click handler was locating the clicked button instead of its containing value field, so the model changed but the displayed number did not. The handler now updates the correct value element. The controls are also rendered directly in the Handlebars template instead of being injected after rendering.
- Added clearer error feedback for failed manual adjustments instead of treating them as Actor-creation failures.
- Split the Attributes and Defenses lock icons into two genuinely independent locks; the legacy public `statistics` lock still locks both for backward compatibility.
- Split Equipment and Attacks locks. Locked attacks preserve their referenced weapon objects if other gear is regenerated; locked equipment can keep its items while attack modifiers regenerate.
- Preserved existing wizard spellbook synchronization, section locks, targeted rerolls, and manual-stat Actor materialization.
- Added DOM event wiring, lock independence, and PF2e materialization regression tests.
- API version 1.4.1; neutral NPC schema remains 13. No migration required.


## 1.4.0 – Manual NPC Statistic Adjustments

- Added compact, keyboard-accessible +/- buttons to all six attribute modifiers, AC, HP, Perception, saves, Speed, each skill/Lore modifier, and each NPC Strike attack modifier.
- Changes apply to the neutral NPC model immediately and are carried into generated PF2e Actor documents, including the embedded Strike Items.
- Added `NpcEditorSession.adjustStat(kind, key, delta, { render })`, `adjustStats` editor capability, and `editor-manual-stat-adjustments` public capability.
- Kept creature NPC statistics independent: changing an ability modifier does not silently modify skills, saves, or attack bonuses. Damage and weapon references remain unchanged.
- Enforced HP/AC minimum 1, Speed minimum 0 and 5-foot Speed steps; validated target keys and adjustment values.
- In-place value updates preserve preview scroll and button focus. Existing section locks and selective rerolls govern when manual tweaks survive generation.
- Added neutral-model, session lifecycle, Actor materialization, validation, lock/reroll, and preview wiring regression tests.
- API updated to **1.4.0**; NPC schema remains **13** (no migration).

## 1.3.0 – Section Locks & One-Click Rerolls

- Added accessible lock and refresh controls in the NPC preview for individual generated sections, with localized DE/EN titles and labels.
- Locked sections survive subsequent **Generate** operations; the refresh icon uses the existing public `rerollSection()` pipeline.
- Added editor-session lock API: `getLockedSections()`, `isSectionLocked()`, `setSectionLocked()`, `toggleSectionLock()`, and `clearSectionLocks()`.
- Split background locking into biography, relationships, and social context; preserved independent appearance when rerolling identity.
- Coupled equipment with attacks and synchronized wizard spellbooks with selected spells on full generation and section rerolls.
- Added safeguards against incompatible ancestry/build changes while sections are locked; editor state stays scoped to each session.
- Improved repeated fixed-seed editor generations with deterministic indexed variants, without changing the underlying NPC engine or request seed.
- Preserved editor scroll positions and expanded sections during lock and reroll actions.
- Added regression tests for locks, generation, rerolls, concurrency safeguards, embedded session controls, and spellbook/attack consistency.
- API updated to **1.3.0**; neutral NPC schema remains **13** (no migration).

## 1.2.0 – Custom Name Cultures & Homebrew Name Parts

- Added a GM-only **Custom Names** tab in the standalone NPC Forge window for homebrew cultures and gender-aware name packs.
- Added persistent world-level storage, validation, ancestry assignment, automatic/manual culture selection, CRUD management and JSON export/import.
- Added male/female/neutral given-name pools, optional composed given-name prefixes/suffixes per gender, composed family names, regular surnames and epithets.
- Registered custom world entries under the reserved `pf2e-npc-forge.user.*` namespace without mutating other content providers.
- Updated live Culture/Name Pack selectors automatically when the world library changes.
- Added GM permission checks and real NPC-engine regression tests for deterministic custom names, gendered composition, persistence and deletion.
- Schema remains **13**; existing packs remain fully supported.

## 1.1.3 – PF2e Passive Ability Materialization Fix

- Fixed generated passive NPC abilities using `system.category: "passive"`, which is invalid for current PF2e `AbilityItemPF2e` documents.
- Passive abilities now correctly use `system.actionType.value: "passive"` with the nullable `system.category` set to `null`.
- Active/reaction/free generated abilities retain the existing `offensive` NPC action-category default.
- Prevents Foundry/PF2e validation errors during Actor creation while preserving the generated ability Items on the NPC.
- Added adapter regression coverage for passive and active ability materialization.
- Neutral NPC schema remains 13; no migration is required.

## 1.1.2 – Name Pool Deduplication Fix

- Deduplicated the final eligible given-name pool before random selection.
- A name present in both a gender-specific pool and `neutral`/`any` no longer receives accidental extra weight.
- Deduplicated fallback aggregation across gender-specific pools as well.
- Preserved first-occurrence ordering so seeded selection remains deterministic for the normalized pool.
- Added the `deduplicated-name-pools` capability.
- Added regression coverage for preferred/neutral/any overlap and fallback gender-pool overlap.
- Kept the Neutral NPC Model at schema 13; no migration is required.

## 1.1.1 – Cultural Resolution Fix

- Added optional `automaticAncestryIds` to name-culture definitions so providers can separate cultures that are selectable from cultures eligible for automatic resolution.
- Preserved 1.1.0 provider compatibility: omitting `automaticAncestryIds` keeps all compatible `ancestryIds` eligible for automatic selection.
- An explicit empty `automaticAncestryIds: []` now marks a culture as manual/host-selected only.
- Automatic culture resolution now filters by the selected ancestry's automatic eligibility instead of treating every registered regional culture as mandatory.
- When no culture resolves, universal ancestry name packs are preferred before any regional same-ancestry pack.
- Added `automaticOnly` filtering to `listNameCultures()` for hosts that need to inspect automatic candidates separately from selectable cultures.
- Added registry validation requiring `automaticAncestryIds` to be an array and, when `ancestryIds` is constrained, a subset of those ancestries.
- Added the `scoped-name-culture-automation` capability.
- Neutral NPC schema remains 13; no model migration is required.
- Added regression coverage for explicit-only regional cultures, ancestry-scoped automatic cultures, legacy 1.1.0 providers, universal-pack preservation, and the public discovery contract; 140 tests now pass.

## 1.1.0 – Cultural Name Provider Support

- Added the `nameCultures` content-registry type with provider namespace enforcement.
- Added public `registerNameCulture()` and `listNameCultures()` APIs.
- Added optional `cultureIds` on name packs and culture-aware pack discovery.
- Added `identity.nameCulture` generation input and resolved culture metadata in the neutral NPC model.
- Added deterministic weighted automatic culture selection and explicit fixed-culture requests for external hosts.
- Added safe fallback order from a requested culture to universal ancestry packs and then other same-ancestry packs without crossing ancestry boundaries.
- Added an optional Name Culture selector to the shared standalone/embedded editor; it appears only when compatible cultures are registered.
- Added resolved culture display in the Identity preview and culture/name-pack provenance in Actor flags.
- Added optional semantic component-based name generators for large combinatorial name pools, including localized name components.
- Existing name packs remain backward-compatible universal fallbacks.
- Added `name-culture-registration`, `cultural-name-generation`, and `compositional-name-generation` capabilities.
- Bumped the public API to 1.1.0 and neutral NPC schema to 13.
- Expanded regression coverage to 134 tests.

## 1.0.0 – Final Release

- Promoted the validated 1.0.0-rc.1 build to the first stable release after successful Foundry live smoke testing.
- Kept the release-candidate feature set and public contracts unchanged; no neutral-model schema migration is required.
- Public API version is now 1.0.0; neutral NPC schema remains 12.
- Updated manifest, documentation, release metadata, and API contract tests for the final version.

## 1.0.0-rc.1 – Release Candidate & Final Integration Review

- Froze the 0.9.1 feature set for final Foundry validation; neutral NPC schema remains 12.
- Completed a full architecture/API/integration review across Engine, PF2e adapter, shared editor, content registry, spellcasting, equipment/runes, social data, and optional Forge bridges.
- Added deterministic cross-product generation-matrix regression coverage across all core ancestries and class profiles at representative levels, rotating professions and roles.
- Added release-contract checks for manifest download/version consistency and README/API/schema metadata consistency.
- Removed the last hard-coded startup version string; initialization logging now follows the exported API/module version automatically.
- Refreshed release-candidate documentation and removed stale version-specific wording from integration documentation.
- No neutral-model schema migration is required from 0.9.1.

## 0.9.1 – Level-Scaled Equipment & Fundamental Runes

- Added automatic PF2e Remaster fundamental-rune progression for generated weapons and armor based on NPC level.
- Added reinforcing-rune progression for generated shields.
- Stored rune selection as neutral `inventory[].fundamentalRunes` metadata and materialized it through the PF2e Document Adapter onto real compendium-backed Items.
- Added an Equipment editor toggle to disable level-scaled fundamental runes for intentionally mundane loadouts.
- Added compact rune summaries to the equipment preview.
- Kept NPC Strike attack/damage formulas fully creature-benchmark owned so potency/striking runes never double-scale generated NPC attacks.
- Added `level-scaled-fundamental-runes` and `shield-reinforcing-runes` public capabilities.
- Bumped the public API to 0.9.1 and neutral NPC schema to 12.
- Expanded regression coverage to 125 tests.

## 0.9.0 – Background, Relationships & Social Context

- Added structured biography generation with origin, formative experience, current situation, current problem, and optional GM-only hooks.
- Added structured social context with standing, community role, and reputation.
- Added deterministic NPC relationships with visibility, attitude, reciprocal relationship type IDs, and unresolved target constraints for future Crowd/Encounter graph resolution.
- Added public `registerBackgroundPack()` and `registerRelationshipPack()` provider APIs and enforced namespace ownership for nested narrative-pack entries.
- Added editor controls for narrative detail, social context, relationships, relationship count, and private hooks.
- Added Creature-Forge-aligned background/social/relationship preview sections with explicit GM-only presentation.
- Added `background`, `relationships`, and `socialContext` section rerolls to the public editor session API.
- Materialized public narrative data to PF2e public notes and private hooks/relationships to GM private notes while retaining structured semantic data in Actor flags.
- Bumped the neutral NPC schema to 11 and public API to 0.9.0.
- Updated README, API, architecture, content-provider, model, embedded-editor, and testing documentation.
- Expanded regression coverage to 120 tests.

## 0.8.5 – Embedded Editor Core & Public UI API

- Replaced the embedded-editor placeholder with the complete NPC Forge controls and preview.
- Extracted a shared `NpcEditorCore`; the standalone `ApplicationV2` window is now only a shell around the same public editor session used by external hosts.
- Promoted `api.ui.createEditor()` / `NpcEditorSession` to the public API and now advertise `embedded-editor`, `editor-session-api`, `editor-section-reroll`, `host-action-bar`, and `shared-editor-core`.
- Added production mount/unmount/remount/destroy lifecycle with isolated per-session state and no global current-NPC state.
- Added `whenRendered()`, `setNpc()`, host callbacks, Actor-creation defaults, and top-level callback options alongside the existing callback-object form.
- Added capability-gated Actor creation, section rerolls, and inventory editing.
- Added `actionBar: "host"` / `"none"` so Encounter Forge, Crowd Forge, and other hosts can own their surrounding action controls.
- Added deterministic `rerollSection()` support for identity, appearance, personality, skills, abilities, spellcasting, inventory/equipment, attacks, combat, and complete rerolls, with provenance stored in `generation.rerolls`.
- Preserved the existing controls/preview scroll positions and disclosure-state behavior inside the shared editor core.
- Updated README/API/architecture/embedded-editor/testing documentation for the production UI contract.
- Expanded regression coverage to 112 tests.

## 0.8.4 – Architecture & Contract Hardening

- Enforced content-provider namespace ownership: core content owns `core.*`, while external modules must register definitions under their own module namespace.
- Corrected capability reporting: the placeholder editor session is now advertised as `experimental-editor-session`; the production `embedded-editor` capability is reserved for the real shared editor core.
- Added Role selection to the standalone editor and included the resolved role in preview/Actor identity presentation.
- Preserved automatic class specialization semantics across regeneration instead of silently converting the generated specialization into fixed input.
- Hardened integration readiness so inactive modules cannot report ready.
- Marked Loot Forge detection as a planned integration rather than a completed connection.
- Corrected Item Forge context matching for scholarly, religious, mercantile, class-profile, and specialization tags.
- Made Item Forge failure metadata safely serializable.
- Restricted injury-poison application to manufactured piercing/slashing weapon attacks by default; intrinsic natural attacks are no longer selected accidentally.
- Added complete PF2e size presentation for Tiny through Gargantuan.
- Added a per-adapter PF2e compendium resolver cache for pack indexes and resolved documents, improving batch/Crowd materialization performance.
- Updated public documentation to API 0.8.4 / neutral schema 10 and explicitly separated Public, Experimental, and Internal surfaces.
- Added `npm run check:release` and `npm run check` for syntax, JSON, localization parity, version, and content-hierarchy validation.
- Expanded regression coverage to 105 tests.

## 0.8.3 – External Integration Diagnostics & Poison Reliability

- Added a dedicated External Integrations editor section showing whether Affliction Forge, Item Forge, and Loot Forge are connected, incomplete, inactive, or unavailable.
- Affliction Forge status now reports enabled library count and discovered injury-poison availability for the current NPC level.
- Added a UI poison policy selector: contextual automatic selection or force a poison whenever a compatible injury poison is available.
- Added explicit Actor-creation notifications explaining whether a poison was applied or skipped because of chance, integration availability, attack eligibility, or missing content.
- Hardened injury-poison discovery: if the preferred level window contains no compatible injury poison, NPC Forge widens the enabled-library search and chooses the nearest available injury poison instead of silently giving up.
- Integration status now distinguishes installed, active, API-available, and ready states.
- Added public async `api.integrations.inspect({ level })` diagnostics while retaining synchronous `api.integrations.status()`.
- Added regression coverage for widened poison discovery and integration diagnostics.

## 0.8.2 – Stable Controls Scroll Restoration

- Fixed the controls pane drifting to the middle of the editor after clicking Generate.
- Restores collapsible section state before restoring scroll positions so browser scroll anchoring cannot offset the saved controls position.
- Defers controls and preview scroll restoration until after Foundry/browser post-render layout and focus work using a double animation-frame restore.
- Preserves the existing stable section-state and preview-scroll behavior.
- Added regression coverage for post-layout scroll restoration ordering.

## 0.8.1 – Editor UI State Preservation Fix

- Fixed the controls pane jumping back to the top after generating or rerendering an NPC.
- Preserved the scroll position of both the controls and preview panes across editor rerenders.
- Preserved the open/closed state of all collapsible editor sections across rerenders.
- Added stable `data-section-id` identifiers so section state survives future layout changes.
- Applied state preservation centrally to generation and dependency-driven rerenders rather than patching individual controls.
- Added regression coverage for controls scroll and section expansion-state preservation.

## 0.8.0 – External Forge Integrations

- Added dynamic, capability-aware integration services for Affliction Forge and Item Forge.
- Added optional injury-poison generation for eligible slashing/piercing NPC attacks through the Affliction Forge public reference API.
- Poison selection searches enabled Affliction libraries, validates injury-poison delivery, uses level-aware selection, and preserves Affliction Forge charge/runtime semantics.
- Added optional personal valuables and art objects through Item Forge treasure generation.
- Personal treasures are generated as creation-ready Item Forge sources and embedded as personal NPC inventory.
- Added Equipment controls for personal valuables and poisoned weapons with live integration-availability hints.
- Added graceful degradation when either Forge is missing, not ready, or has no matching content.
- Added public `api.integrations.status()` reporting and new integration capabilities.
- Neutral schema bumped to 10; integration intent remains engine-side while materialization stays in the async PF2e Document Adapter.
- Added external integration regression tests.

## 0.7.1 – Spell List Materialization Fix

- Fixed generated spells appearing in the preview but not in PF2e NPC spell lists.
- Added stable embedded IDs for generated spell documents.
- Prepared spellcasting now populates `system.slots.slotN.prepared` with references to embedded spells.
- Spontaneous spellcasting now materializes populated spell-rank slots.
- Preserved spell-to-spellcasting-entry location references.
- Added heightening data only when a spell is materialized above its base rank.
- Added regression coverage for prepared and spontaneous spell materialization.

## 0.7.0 – Spellcasting

- Added class-aware prepared and spontaneous NPC spellcasting.
- Added GM Core spell DC and spell attack benchmarks for levels -1 through 24.
- Added compendium-backed spell materialization from `pf2e.spells-srd`.
- Added wizard spellbooks with known-spell metadata and prepared/known separation.
- Added automatic traditions/themes for cleric, druid, bard, witch, oracle, sorcerer, and wizard profiles.
- Added public spellcasting-profile and spell-theme registration APIs.
- Added localized spellcasting preview.

## 0.6.1 – Level-scaled Strike Damage & Combat Benchmarks

- Replaced low fixed weapon damage scaling with level-based PF2e GM Core strike damage benchmarks.
- Added attack and damage tiers to generated strike profiles.
- Preserved the compendium weapon's die size and traits while scaling NPC strike damage toward the selected benchmark.
- Added differentiated combat profiles, including higher-damage martial configurations and reduced damage for agile attacks.
- Kept compendium weapon items unchanged so item value, traits, and runes remain valid loot data.
- Added benchmark diagnostics to neutral attack data and regression coverage across levels and representative classes.

## 0.6.0 – Personality & Roleplaying

- Added structured, deterministic personality generation.
- Added demeanor, traits, motivation, weakness, quirk, and optional secret.
- Added a table-facing roleplaying kit for first impression, conversation, pressure behavior, and driving goal.
- Added context-aware personality weighting using existing ancestry, profession, class, role, and age metadata.
- Added external personality pack registration through the public content API.
- Added standalone editor controls and Creature-Forge-aligned personality preview.
- Added PF2e adapter persistence; secrets are stored in private GM notes.
- Added EN/DE localization and regression tests.

## 0.5.4 – Appearance & Physical Traits

- Added deterministic, optional physical appearance generation to the neutral NPC Engine.
- Added low/medium/high trait intensity and independent switches for body shape, scars, age features, and posture/movement.
- Added weighted core physical traits including build, facial features, complexion, aging signs, scars, hands, and posture.
- Appearance weighting can react to ancestry, age, profession/class tags, and content-pack requirements.
- Added an Appearance section to the standalone/embedded-ready preview and localized DE/EN physical-trait labels.
- Generated appearance is persisted as structured semantic trait IDs and written to PF2e Actor notes/flags by the Document Adapter.
- External modules can register appearance packs through `api.content.registerAppearancePack()`.
- Added appearance capabilities and regression coverage for determinism, opt-out/category switches, external packs, localization, and preview markup.

## 0.5.3 – Persistent Action Bars Layout Fix

- Moved **Generate** into a dedicated non-scrolling action bar beneath the controls pane so it remains visible while form sections scroll.
- Moved **Create Actor** into a dedicated non-scrolling action bar beneath the preview pane.
- Action bars now occupy their own layout row instead of using sticky overlays, so they no longer cover controls or preview content.
- Split both editor columns into an independently scrolling content area plus a persistent footer.
- Updated preview scroll preservation to track the new preview scroll container.
- Added regression coverage for persistent, non-overlay action bars.

## 0.5.2 – Names & Localization

- Replaced flat core name lists with ancestry-aware, gender-aware name packs.
- Added semantic generated-name parts so speaking surnames can render differently per locale without changing the generated identity or seed.
- Added localized family-name components such as `Ironhand` / `Eisenhand`, `Stonehelm` / `Steinhelm`, and equivalent human, halfling, and gnome components.
- Added a Name Pack selector to the standalone editor, filtered by ancestry and current Foundry locale.
- Preserved manually entered names verbatim and excluded them from localization transforms.
- Added public `registerNamePack()` capability metadata and `listNamePacks()` discovery with ancestry/locale filtering.
- Added backwards compatibility for simple third-party name packs that still provide flat `given` string arrays.
- Advanced neutral NPC schema to version 5 and public API version to 0.5.2.
- Added regression tests for semantic localization, gender-aware pools, external name packs, manual-name preservation, API discovery, and existing preview scroll behavior.

## 0.5.1 – Localization Namespace Hotfix

- Fixed a localization namespace collision introduced in 0.5.0 by mixing flat dotted keys with a nested `NPCFORGE` object in the same language file.
- Normalized both English and German localization catalogs to one flat dotted-key format.
- Restored localization for the application title, form labels, statistics, skills, abilities, equipment, ancestry identity fields, senses, languages, and controls.
- Added regression coverage that rejects nested localization objects and verifies representative DE/EN keys.

## 0.5.0 – Ancestries & Identity

- Expanded core ancestry content to the 16 ancestries from Player Core and Player Core 2.
- Added ancestry size, Speed, traits, languages, senses, age ranges, and selected intrinsic natural attacks.
- Added generated gender and ancestry-aware age identity data.
- Added Identity controls and preview presentation.
- Added public `registerAncestry()` API and ancestry-related capabilities.
- Materializes ancestry traits, size, languages, and senses on generated PF2e NPC actor sources.
- Bumped neutral NPC schema to v4.

## 0.4.0 – Profession System & Inventory

- Expanded the built-in profession catalog to eleven broad categories and more than twenty concrete professions.
- Added hierarchical category-based profession generation so callers can request a general criminal, artisan, soldier-type NPC, and similar broad concepts without choosing a specific profession.
- Added profession specializations such as pickpocket, burglar, weaponsmith, armorsmith, infantry, and archer.
- Profession specializations can contribute skill and attribute biases.
- Added reusable `equipmentProfiles` and connected core professions to appropriate armor, shields, tools, and general gear.
- Extended the PF2e document adapter to resolve non-weapon inventory entries against the regular `pf2e.equipment-srd` compendium while preserving normal PF2e item data and value.
- Kept weapon-to-strike linkage and NPC-level combat scaling intact.
- Added level gates (`minLevel` / `maxLevel`) to equipment profile entries for future scalable inventory packages.
- Added profession category and profession specialization controls to the standalone editor.
- Added an inventory section to the Creature Forge-aligned preview.
- Added German and English localization for new profession categories, professions, specializations, Lore entries, and inventory labels.
- Added capabilities `profession-specializations`, `hierarchical-professions`, `equipment-profile-generation`, and `profession-equipment`.
- Advanced the neutral NPC schema to version 3 and the public API version to 0.4.0.
- Expanded regression coverage for profession breadth, category resolution, specialization behavior, external equipment profiles, profession inventory, and non-weapon compendium cloning.

## 0.3.5 – Preview Scroll Preservation Fix

- Preserved the NPC preview scroll position when changing the selected class profile.
- Applied the same preservation path to full preview regeneration so future partial/full preview refreshes do not unexpectedly jump to the top.
- Centralized preview scroll capture/restore in the standalone editor application instead of patching individual class options.
- Added regression coverage for the scroll-preservation hooks.

## 0.3.4 – Core Class Profile Expansion

- Expanded the built-in class-profile catalog to all sixteen remastered Player Core / Player Core 2 classes.
- Added Bard, Druid, Witch, Alchemist, Barbarian, Investigator, Swashbuckler, Monk, Oracle, Champion, and Sorcerer profiles.
- Added representative, weighted class specializations such as bard muses, druid orders, witch patrons, alchemist research fields, barbarian instincts, investigator methodologies, swashbuckler styles, monk stances, oracle mysteries, champion causes, and sorcerer bloodlines.
- Added NPC-facing signature abilities for every new class profile and specialization.
- Kept spellcasting-oriented abilities deliberately descriptive until the dedicated spellcasting engine is implemented.
- Added class-aware baseline weapon choices for monks, swashbucklers, barbarians, and champions while preserving compendium-backed equipment where applicable.
- Added complete German and English localization for all new class, specialization, ability, and weapon labels.
- Added capability `core-class-profile-expansion`.
- Added regression tests covering full core-class registration, representative specializations, deterministic automatic specialization, and representative class abilities.

## 0.3.3 – Compendium-backed Equipment & Strikes

- Weapons in generated NPC loadouts now carry semantic PF2e equipment-compendium references.
- The PF2e document adapter resolves those references against `pf2e.equipment-srd` when creating actors.
- Resolved weapons are cloned from the regular PF2e compendium, preserving system data such as price, group, base item, traits, descriptions, and other item metadata.
- Matching NPC strikes derive their visible name, traits, and damage type from the resolved compendium weapon while keeping NPC attack and damage scaling owned by the NPC Engine.
- Added `toActorSourceAsync()` for callers that need fully compendium-backed actor sources before document creation.
- `createActor()` and `createActors()` now use asynchronous compendium-backed source generation automatically.
- Missing or unavailable equipment compendia degrade gracefully to the generated fallback weapon source.
- Added public capabilities `compendium-backed-equipment` and `compendium-derived-strikes`.
- Added regression coverage for compendium cloning, preserved item value, strike derivation, and fallback behavior.

## 0.3.2 – Generated Item & Strike Localization

- Added semantic localization keys to baseline generated weapons and matching attacks.
- PF2e actor creation now localizes generated weapon and melee-action names using the active Foundry locale.
- Localized generated profession/class labels and Lore heading in actor notes.
- Preview damage formulas now use localized die notation (`1W6` in German, `1d6` in English).
- Presentation model now exposes localized inventory names for upcoming inventory preview work.

## 0.3.1 – Creature Forge Preview Alignment

- Restyled the NPC preview to visually align with the established Creature Forge preview language.
- Added a prominent identity header with the NPC level anchored to the upper-right.
- Replaced generic collapsible preview cards with strong Pathfinder-style section headings and bordered stat tiles.
- Reorganized defenses into a dedicated grid for AC, HP, Perception, Fortitude, Reflex, Will, and Speed.
- Reworked attributes, skills, abilities, and attacks into consistent visual panels that remain readable as later NPC data is added.
- Kept the editor controls and embedded/public contracts unchanged; this release is presentation-only.
- Added preview markup regression coverage.

## 0.3.0 – Class Profiles & Abilities

- Added data-driven class profiles and class specializations.
- Added Fighter, Rogue, Ranger, Cleric, and Wizard class profiles with weighted specialization support.
- Added generated active/passive class abilities and level-aware ability scaling.
- Added public registration APIs for class profiles, class specializations, and abilities.
- Added localized ability presentation and PF2e Action item materialization.
- Added regression coverage for specialization resolution, ability scaling, external registration, and actor-source materialization.

## 0.2.1 – Localization & Preview UX

- Added a dedicated presentation/localization layer so neutral engine IDs are not exposed as UI labels.
- Localized generated statistics, skills, Lore, attacks, damage labels, professions, and class profiles in English and German.
- Reworked the preview into structured, compact sections for identity, core statistics, attributes, skills, and attacks.
- Added collapsible and responsive preview/editor sections suitable for later embedded use.
- Preserved current editor selections after generation.
- Added localization and presentation regression coverage.

## 0.2.0 – Core Statistics & Skills

- Replaced placeholder statistics with PF2e GM Core benchmark tables for levels -1 through 24.
- Added tier-driven ability modifiers, Perception, AC, HP, saves, and ancestry speed.
- Added class-profile statistic preferences and profession attribute biases.
- Added relevant standard-skill generation and profession Lore generation.
- Added role-level narrow statistic and skill adjustments.
- Updated the PF2e document adapter to emit ability modifiers and standard skill bases.
- Added Lore summaries to generated NPC notes.
- Added core-statistics, skill, benchmark-table, and adapter regression tests.
- Neutral NPC schema advanced to version 2; API advanced to 0.2.0.

## 0.1.0 – Architecture Baseline

- Initial engine/API/adapter/editor architecture.
