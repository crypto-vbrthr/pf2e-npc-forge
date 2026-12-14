import { setSource } from "../integrations/artwork.js";
import { MODULE_ID } from "../constants.js";
import { presentNpc } from "./npc-presentation.js";

const TEMPLATE = `modules/${MODULE_ID}/templates/npc-editor-core.hbs`;

export function openArtworkPicker(dialog, options, current) {
  const grid = dialog.querySelector(".npc-forge-picker-grid");
  const input = dialog.querySelector("input");
  const output = dialog.querySelector("output");
  const doc = dialog.ownerDocument;
  const cards = options.map(option => {
    const card = doc.createElement("button");
    card.type = "button";
    card.dataset.editorAction = "chooseArt";
    card.dataset.token = option.token;
    card.setAttribute("aria-pressed", String(current === option.token));
    const images = doc.createElement("span");
    for (const src of [option.portrait, option.token]) {
      const frame = doc.createElement("span");
      const image = doc.createElement("img");
      image.alt = "";
      image.loading = "lazy";
      image.src = src;
      frame.append(image);
      images.append(frame);
    }
    if (option.scaleX) images.lastChild.firstChild.style.transform = "scale(" + option.scaleX + "," + option.scaleY + ")";
    const name = doc.createElement("strong");
    name.textContent = option.label;
    const source = doc.createElement("small");
    source.textContent = option.title;
    card.append(images, name, source);
    return card;
  });
  grid.replaceChildren(...cards);
  input.value = "";
  input.oninput = () => {
    const query = input.value.trim().toLocaleLowerCase();
    let count = 0;
    for (const card of cards) {
      card.hidden = !card.textContent.toLocaleLowerCase().includes(query);
      if (!card.hidden) count++;
    }
    output.value = String(count);
    grid.nextElementSibling.hidden = count > 0;
    grid.scrollTop = 0;
  };
  input.oninput();
  dialog.showModal();
}

function definitionOptions(values, selectedId) {
  return values.map((entry) => ({
    value: entry.id,
    labelKey: entry.labelKey,
    label: entry.label ?? entry.id,
    selected: entry.id === selectedId
  }));
}

function integrationRow(labelKey, status, { details = null } = {}) {
  let stateKey = "NPCFORGE.Integrations.StatusUnavailable";
  let stateClass = "unavailable";
  if (status?.ready) {
    stateKey = "NPCFORGE.Integrations.StatusConnected";
    stateClass = "connected";
  } else if (status?.planned && (status?.active || status?.available)) {
    stateKey = "NPCFORGE.Integrations.StatusDetectedPlanned";
    stateClass = "planned";
  } else if (status?.active) {
    stateKey = "NPCFORGE.Integrations.StatusIncomplete";
    stateClass = "incomplete";
  } else if (status?.installed) {
    stateKey = "NPCFORGE.Integrations.StatusInactive";
    stateClass = "inactive";
  }
  return {
    moduleId: status?.moduleId ?? null,
    label: game.i18n.localize(labelKey),
    statusLabel: game.i18n.localize(stateKey),
    stateClass,
    details
  };
}


async function renderTemplateCompat(path, context) {
  const renderer = globalThis.foundry?.applications?.handlebars?.renderTemplate ?? globalThis.renderTemplate;
  if (typeof renderer !== "function") throw new Error("Foundry Handlebars renderer is unavailable");
  return renderer(path, context);
}

function isElement(value) {
  if (!value) return false;
  if (globalThis.HTMLElement && value instanceof globalThis.HTMLElement) return true;
  return value.nodeType === 1 && typeof value.querySelector === "function";
}

export class NpcEditorCore {
  constructor({ session, api, mode = "embedded", actionBar = "default" } = {}) {
    this.session = session;
    this.api = api;
    this.mode = mode === "standalone" ? "standalone" : "embedded";
    this.actionBar = ["default", "host", "none"].includes(actionBar) ? actionBar : "default";
    this.mountElement = null;
    this._abortController = null;
    this._pendingUiState = null;
    this._integrationInspectionCache = null;
    this._renderToken = 0;
    this._renderPromise = Promise.resolve();
    this._actionPending = false;
  }

  mount(element) {
    if (!isElement(element)) throw new Error("mount requires an HTMLElement-like host element");
    if (this.mountElement && this.mountElement !== element) this.unmount();
    this.mountElement = element;
    element.dataset.npcForgeEmbedded = this.mode === "embedded" ? "true" : "false";
    element.classList?.add?.("npc-forge-editor-host");
    this.render({ preserveUiState: false });
    return this;
  }

  unmount() {
    this._abortController?.abort?.();
    this._abortController = null;
    if (this.mountElement) {
      delete this.mountElement.dataset.npcForgeEmbedded;
      this.mountElement.classList?.remove?.("npc-forge-editor-host");
      this.mountElement.innerHTML = "";
    }
    this.mountElement = null;
    this._pendingUiState = null;
    return this;
  }

  destroy() {
    this.unmount();
    this.session = null;
    this.api = null;
  }

  captureUiState() {
    if (!this.mountElement) return null;
    const controls = this.mountElement.querySelector?.(".npc-forge-controls-scroll");
    const preview = this.mountElement.querySelector?.(".npc-forge-preview-scroll");
    const sections = {};
    for (const section of this.mountElement.querySelectorAll?.("details[data-section-id]") ?? []) {
      sections[section.dataset.sectionId] = section.open;
    }
    this._pendingUiState = {
      controlsScrollTop: controls?.scrollTop ?? 0,
      previewScrollTop: preview?.scrollTop ?? 0,
      sections
    };
    return this._pendingUiState;
  }

  async render({ preserveUiState = true } = {}) {
    if (!this.mountElement || !this.session || !this.api) return this;
    if (preserveUiState && !this._pendingUiState) this.captureUiState();
    const token = ++this._renderToken;
    this._renderPromise = (async () => {
      const context = await this._prepareContext();
      const html = await renderTemplateCompat(TEMPLATE, context);
      if (!this.mountElement || token !== this._renderToken) return;
      this._abortController?.abort?.();
      this._abortController = new AbortController();
      this.mountElement.innerHTML = html;
      this._bindEvents();
      this._restoreUiState();
    })();
    await this._renderPromise;
    return this;
  }

  whenRendered() {
    return this._renderPromise;
  }

  async _inspectIntegrations() {
    const level = Number(this.session.request.level ?? 0);
    const now = Date.now();
    const cached = this._integrationInspectionCache;
    if (cached?.level === level && now - cached.timestamp < 5000) return cached.value;
    const value = await this.api.integrations.inspect({ level });
    this._integrationInspectionCache = { level, timestamp: now, value };
    return value;
  }

  async _prepareContext() {
    const request = this.session.request;
    const preview = this.session.npc;
    const localize = (key) => game.i18n.localize(key);
    const classSpecializations = this.api.registry.children("classSpecializations", request.classProfile);
    const professions = request.professionCategory
      ? this.api.registry.children("professions", request.professionCategory)
      : this.api.content.list("professions");
    const professionSpecializations = request.profession
      ? this.api.registry.children("professionSpecializations", request.profession)
      : [];
    const nameCultures = this.api.content.listNameCultures({ ancestryId: request.ancestry, locale: game.i18n.lang ?? "en" });
    const namePacks = this.api.content.listNamePacks({ ancestryId: request.ancestry, cultureId: request.identity?.nameCulture ?? null, locale: game.i18n.lang ?? "en" });
    const integrationStatus = await this._inspectIntegrations();
    const afflictionStatus = integrationStatus.afflictionForge;
    let afflictionDetails = null;
    if (afflictionStatus?.ready) {
      if (afflictionStatus.probeError) {
        afflictionDetails = game.i18n.localize("NPCFORGE.Integrations.ProbeFailed");
      } else if (Number.isInteger(afflictionStatus.injuryPoisonsInRange)) {
        afflictionDetails = game.i18n.format("NPCFORGE.Integrations.AfflictionDetails", {
          libraries: afflictionStatus.enabledLibraries ?? "?",
          poisons: afflictionStatus.injuryPoisonsInRange,
          total: afflictionStatus.injuryPoisonsTotal ?? afflictionStatus.injuryPoisonsInRange
        });
      }
    }
    const integrationRows = [
      integrationRow("NPCFORGE.Integrations.AfflictionForgeName", afflictionStatus, { details: afflictionDetails }),
      integrationRow("NPCFORGE.Integrations.ItemForgeName", integrationStatus.itemForge),
      integrationRow("NPCFORGE.Integrations.LootForgeName", integrationStatus.lootForge)
    ];
    const art = await this.session.artworkContext();
    if (!this.session) return {};
    const defaultActions = this.actionBar === "default";
    return {
      preview,
      art,
      view: presentNpc(preview, localize),
      hasPreview: Boolean(preview),
      request,
      embedded: this.mode === "embedded",
      standalone: this.mode === "standalone",
      capabilities: this.session.capabilities,
      showGenerate: defaultActions,
      showCreateActor: defaultActions && this.session.capabilities.createActor && Boolean(preview),
      showCommit: defaultActions && this.mode === "embedded",
      showCancel: defaultActions && this.mode === "embedded",
      showPreviewActions: defaultActions && ((this.session.capabilities.createActor && Boolean(preview)) || this.mode === "embedded"),
      showSectionLocks: this.session.capabilities.sectionLocks !== false,
      showSectionRerolls: this.session.capabilities.reroll !== false,
      showStatAdjustments: this.session.capabilities.adjustStats !== false,
      locks: Object.fromEntries([
        "artwork",
        "identity", "appearance", "personality", "background", "relationships",
        "socialContext", "statistics", "attributes", "defenses", "skills", "abilities", "spellcasting", "inventory", "attacks"
      ].map((id) => [id, this.session.isSectionLocked(id)])),
      ancestryOptions: definitionOptions(this.api.content.list("ancestries"), request.ancestry),
      classOptions: definitionOptions(this.api.content.list("classProfiles"), request.classProfile),
      roleOptions: definitionOptions(this.api.content.list("roles"), request.role),
      specializationOptions: definitionOptions(classSpecializations, request.classSpecialization),
      hasSpecializations: classSpecializations.length > 0,
      professionCategoryOptions: definitionOptions(this.api.content.list("professionCategories"), request.professionCategory),
      professionOptions: definitionOptions(professions, request.profession),
      professionSpecializationOptions: definitionOptions(professionSpecializations, request.professionSpecialization),
      hasProfessionSpecializations: professionSpecializations.length > 0,
      showNameCulture: nameCultures.length > 0,
      nameCultureOptions: definitionOptions(nameCultures, request.identity?.nameCulture ?? null),
      namePackOptions: definitionOptions(namePacks, request.identity?.namePack ?? null),
      genderOptions: [
        { value: "random", labelKey: "NPCFORGE.Fields.Automatic", selected: (request.identity?.gender ?? "random") === "random" },
        { value: "female", labelKey: "NPCFORGE.Identity.GenderFemale", selected: request.identity?.gender === "female" },
        { value: "male", labelKey: "NPCFORGE.Identity.GenderMale", selected: request.identity?.gender === "male" },
        { value: "nonbinary", labelKey: "NPCFORGE.Identity.GenderNonbinary", selected: request.identity?.gender === "nonbinary" }
      ],
      appearanceEnabled: request.appearance?.enabled !== false,
      appearanceAllowScars: request.appearance?.allowScars !== false,
      appearanceAllowAgeFeatures: request.appearance?.allowAgeFeatures !== false,
      appearanceAllowBodyShape: request.appearance?.allowBodyShape !== false,
      appearanceAllowPosture: request.appearance?.allowPosture !== false,
      appearanceIntensityOptions: [
        { value: "low", labelKey: "NPCFORGE.Appearance.IntensityLow", selected: (request.appearance?.intensity ?? "medium") === "low" },
        { value: "medium", labelKey: "NPCFORGE.Appearance.IntensityMedium", selected: (request.appearance?.intensity ?? "medium") === "medium" },
        { value: "high", labelKey: "NPCFORGE.Appearance.IntensityHigh", selected: (request.appearance?.intensity ?? "medium") === "high" }
      ],
      personalityEnabled: request.personality?.enabled !== false,
      personalityAllowSecrets: request.personality?.allowSecrets !== false,
      backgroundEnabled: request.background?.enabled !== false,
      backgroundAllowPrivateHooks: request.background?.allowPrivateHooks !== false,
      backgroundGenerateRelationships: request.background?.generateRelationships !== false,
      backgroundGenerateSocialContext: request.background?.generateSocialContext !== false,
      backgroundIntensityOptions: [
        { value: "low", labelKey: "NPCFORGE.Background.IntensityLow", selected: (request.background?.intensity ?? "medium") === "low" },
        { value: "medium", labelKey: "NPCFORGE.Background.IntensityMedium", selected: (request.background?.intensity ?? "medium") === "medium" },
        { value: "high", labelKey: "NPCFORGE.Background.IntensityHigh", selected: (request.background?.intensity ?? "medium") === "high" }
      ],
      relationshipCountOptions: [
        { value: "", labelKey: "NPCFORGE.Fields.Automatic", selected: request.background?.relationshipCount == null },
        ...[0,1,2,3,4,5,6].map((value) => ({ value: String(value), label: String(value), selected: request.background?.relationshipCount === value }))
      ],
      inventoryEnabled: request.inventory?.enabled !== false,
      scaleFundamentalRunesEnabled: request.inventory?.scaleFundamentalRunes !== false,
      personalItemsEnabled: request.inventory?.personalItems === true,
      poisonedWeaponsEnabled: request.inventory?.allowPoisonedWeapons === true,
      poisonPolicyOptions: [
        { value: "automatic", labelKey: "NPCFORGE.Integrations.PoisonPolicyAutomatic", selected: (request.inventory?.poisonPolicy ?? "automatic") === "automatic" },
        { value: "always", labelKey: "NPCFORGE.Integrations.PoisonPolicyAlways", selected: request.inventory?.poisonPolicy === "always" }
      ],
      integrationRows,
      personalityIntensityOptions: [
        { value: "low", labelKey: "NPCFORGE.Personality.IntensityLow", selected: (request.personality?.intensity ?? "medium") === "low" },
        { value: "medium", labelKey: "NPCFORGE.Personality.IntensityMedium", selected: (request.personality?.intensity ?? "medium") === "medium" },
        { value: "high", labelKey: "NPCFORGE.Personality.IntensityHigh", selected: (request.personality?.intensity ?? "medium") === "high" }
      ],
      ageOptions: [
        { value: "random", labelKey: "NPCFORGE.Fields.Automatic", selected: (request.identity?.ageCategory ?? "random") === "random" },
        { value: "youngAdult", labelKey: "NPCFORGE.Identity.AgeYoungAdult", selected: request.identity?.ageCategory === "youngAdult" },
        { value: "adult", labelKey: "NPCFORGE.Identity.AgeAdult", selected: request.identity?.ageCategory === "adult" },
        { value: "middleAged", labelKey: "NPCFORGE.Identity.AgeMiddleAged", selected: request.identity?.ageCategory === "middleAged" },
        { value: "elder", labelKey: "NPCFORGE.Identity.AgeElder", selected: request.identity?.ageCategory === "elder" }
      ]
    };
  }

  _restoreUiState() {
    if (!this._pendingUiState || !this.mountElement) return;
    const state = this._pendingUiState;
    this._pendingUiState = null;

    for (const section of this.mountElement.querySelectorAll?.("details[data-section-id]") ?? []) {
      if (Object.hasOwn(state.sections, section.dataset.sectionId)) section.open = state.sections[section.dataset.sectionId];
    }

    const restoreScroll = () => {
      if (!this.mountElement) return;
      const controls = this.mountElement.querySelector?.(".npc-forge-controls-scroll");
      const preview = this.mountElement.querySelector?.(".npc-forge-preview-scroll");
      if (controls) controls.scrollTop = state.controlsScrollTop;
      if (preview) preview.scrollTop = state.previewScrollTop;
    };

    const raf = globalThis.requestAnimationFrame ?? ((callback) => setTimeout(callback, 0));
    raf(() => raf(restoreScroll));
  }

  // One-number adjustments do not need a full Handlebars rerender.
  // Keeping the existing DOM also preserves the user's scroll and button focus.
  _updateStatDisplay(container, kind, key) {
    const valueNode = container?.querySelector?.("strong");
    if (!valueNode) return;
    const view = presentNpc(this.session.npc, (id) => game.i18n.localize(id));
    let value;
    if (kind === "attribute") value = view.statistics.attributes[key];
    else if (kind === "save") value = view.statistics.saves[key];
    else if (kind === "defense") {
      value = view.statistics[key];
      if (key === "speed") value = `${value} ${game.i18n.localize("NPCFORGE.Units.Feet")}`;
    } else if (kind === "skill") value = view.skills.find((entry) => entry.slug === key)?.displayModifier;
    else if (kind === "attack") value = view.attacks.find((entry) => entry.id === key)?.displayModifier;
    if (value != null) valueNode.textContent = String(value);
  }

  _bindEvents() {
    if (!this.mountElement) return;
    const signal = this._abortController?.signal;
    const form = this.mountElement.querySelector("form[data-npc-forge-request]");
    form?.addEventListener("input", () => this._onFormInput(form), { signal });
    this.mountElement.addEventListener("click", (event) => this._onClick(event), { signal });
  }

  _onFormInput(form) {
    const data = new FormData(form);
    const current = this.session.request;
    const nextClass = String(data.get("classProfile") ?? "core.fighter");
    const classChanged = nextClass !== current.classProfile;
    const nextAncestry = String(data.get("ancestry") ?? "core.human");
    const ancestryChanged = nextAncestry !== current.ancestry;
    const nextCulture = ancestryChanged ? null : (String(data.get("identityNameCulture") ?? "") || null);
    const cultureChanged = nextCulture !== (current.identity?.nameCulture ?? null);
    const nextCategory = String(data.get("professionCategory") ?? "") || null;
    const categoryChanged = nextCategory !== current.professionCategory;
    const nextProfession = categoryChanged ? null : (String(data.get("profession") ?? "") || null);
    const professionChanged = nextProfession !== current.profession;
    const nextRequest = {
      ...current,
      level: Number(data.get("level") ?? 3),
      ancestry: nextAncestry,
      classProfile: nextClass,
      role: String(data.get("role") ?? "core.ordinary"),
      classSpecialization: classChanged ? null : (String(data.get("classSpecialization") ?? "") || null),
      professionCategory: nextCategory,
      profession: nextProfession,
      professionSpecialization: (categoryChanged || professionChanged) ? null : (String(data.get("professionSpecialization") ?? "") || null),
      identity: {
        ...(current.identity ?? {}),
        name: String(data.get("identityName") ?? "").trim() || null,
        generateName: !String(data.get("identityName") ?? "").trim(),
        gender: String(data.get("identityGender") ?? "random"),
        ageCategory: String(data.get("identityAgeCategory") ?? "random"),
        nameCulture: nextCulture,
        namePack: (ancestryChanged || cultureChanged) ? null : (String(data.get("identityNamePack") ?? "") || null),
        nameLocale: game.i18n.lang ?? "en"
      },
      appearance: {
        ...(current.appearance ?? {}),
        enabled: data.get("appearanceEnabled") === "on",
        intensity: String(data.get("appearanceIntensity") ?? "medium"),
        allowScars: data.get("appearanceAllowScars") === "on",
        allowAgeFeatures: data.get("appearanceAllowAgeFeatures") === "on",
        allowBodyShape: data.get("appearanceAllowBodyShape") === "on",
        allowPosture: data.get("appearanceAllowPosture") === "on"
      },
      personality: {
        ...(current.personality ?? {}),
        enabled: data.get("personalityEnabled") === "on",
        intensity: String(data.get("personalityIntensity") ?? "medium"),
        allowSecrets: data.get("personalityAllowSecrets") === "on"
      },
      background: {
        ...(current.background ?? {}),
        enabled: data.get("backgroundEnabled") === "on",
        intensity: String(data.get("backgroundIntensity") ?? "medium"),
        allowPrivateHooks: data.get("backgroundAllowPrivateHooks") === "on",
        generateRelationships: data.get("backgroundGenerateRelationships") === "on",
        generateSocialContext: data.get("backgroundGenerateSocialContext") === "on",
        relationshipCount: String(data.get("backgroundRelationshipCount") ?? "") === "" ? null : Number(data.get("backgroundRelationshipCount"))
      },
      inventory: this.session.capabilities.editInventory ? {
        ...(current.inventory ?? {}),
        enabled: data.get("inventoryEnabled") === "on",
        scaleFundamentalRunes: data.get("scaleFundamentalRunes") === "on",
        personalItems: data.get("personalItems") === "on",
        allowPoisonedWeapons: data.get("allowPoisonedWeapons") === "on",
        poisonPolicy: String(data.get("poisonPolicy") ?? "automatic") === "always" ? "always" : "automatic"
      } : { ...(current.inventory ?? {}) }
    };
    this.session.setRequest(nextRequest, { render: false, notify: true });
    if (classChanged || categoryChanged || professionChanged || ancestryChanged || cultureChanged) {
      this.captureUiState();
      this.render({ preserveUiState: false });
    }
  }

  async _onClick(event) {
    if (event.target?.matches?.("dialog.npc-forge-art-dialog")) {
      event.target.close();
      return;
    }
    const button = event.target?.closest?.("[data-editor-action]");
    if (!button || !this.mountElement?.contains?.(button) || this._actionPending) return;
    const action = button.dataset.editorAction;
    const section = button.dataset.editorSection;
    // Prevent Foundry's window handlers and other host actions from treating
    // these in-preview value controls as generic app button clicks.
    if (action === "adjustStat") {
      event.preventDefault?.();
      event.stopPropagation?.();
    }
    this._actionPending = true;
    try {
      if (action === "browseArt") {
        const session = this.session;
        const options = await session.artworkOptions();
        if (this.session !== session || !this.mountElement?.contains(button)) return;
        const dialog = this.mountElement.querySelector(".npc-forge-picker");
        openArtworkPicker(dialog, options, session.artState?.choice?.token);
      } else if (action === "chooseArt") {
        const changed = this.session.chooseArtwork(button.dataset.token);
        button.closest("dialog").close();
        if (changed) await this.render();
      } else if (action === "zoomArt") {
        const thumbnail = button.querySelector("img");
        const dialog = this.mountElement.querySelector(".npc-forge-art-dialog");
        const image = dialog.querySelector("img");
        image.src = thumbnail.currentSrc || thumbnail.src;
        image.alt = thumbnail.alt;
        image.style.transform = thumbnail.style.transform;
        dialog.setAttribute("aria-label", thumbnail.alt);
        dialog.showModal();
      } else if (action === "closeArt") {
        button.closest("dialog").close();
      } else if (action === "artSource") {
        await setSource(button.dataset.sourceId, button.checked);
        await this.render();
      } else if (action === "rerollArt") {
        if (!this.session.capabilities.reroll) return;
        await this.session.artworkContext(true);
        await this.render();
      } else if (action === "generate") {
        this.captureUiState();
        await this.session.generate();
      } else if (action === "lockSection") {
        if (!this.session.capabilities.sectionLocks) return;
        this.captureUiState();
        this.session.toggleSectionLock(section, { render: false });
        await this.render({ preserveUiState: false });
      } else if (action === "rerollSection") {
        if (!this.session.capabilities.reroll || this.session.isSectionLocked(section)) return;
        this.captureUiState();
        await this.session.rerollSection(section);
      } else if (action === "adjustStat") {
        if (!this.session.capabilities.adjustStats) return;
        const kind = button.dataset.statKind;
        const key = button.dataset.statKey;
        const delta = Number(button.dataset.statDelta);
        if (delta !== -1 && delta !== 1) throw new Error(`Invalid statistic adjustment step: ${delta}`);
        await this.session.adjustStat(kind, key, delta, { render: false });
        // The controls are rendered as part of the template, not injected
        // later. Updating only <strong> keeps scroll/focus stable.
        this._updateStatDisplay(button.closest(".npc-forge-adjustable"), kind, key);
      } else if (action === "createActor") {
        await this.session.createActor();
      } else if (action === "commit") {
        await this.session.commit();
      } else if (action === "cancel") {
        await this.session.cancel();
      }
    } catch (error) {
      if (action === "artSource") await this.render();
      await this.session.reportError(action, error);
    } finally {
      this._actionPending = false;
    }
  }
}
