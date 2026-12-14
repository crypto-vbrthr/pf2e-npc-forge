import { MODULE_ID } from "../constants.js";

const gallery = "pf2e-tokens-characters";
const npcCore = "pf2e-tokens-npc-core";
const defaults = new Set([gallery, npcCore]);
const indexes = new WeakMap();
export const ART_SETTING = "artSources";

export function sources() {
  const game = globalThis.game;
  if (!game?.user?.isGM || !game.modules?.values) return [];
  const preferences = game.settings.get(MODULE_ID, ART_SETTING) ?? {};
  return Array.from(game.modules.values())
    .filter(mod => mod.active && (defaults.has(mod.id) || Object.keys(mod.flags?.galleryDatasheets ?? {}).length))
    .map(mod => ({ id: mod.id, title: mod.title || mod.id, enabled: preferences[mod.id] ?? defaults.has(mod.id) }));
}

let saving = Promise.resolve();
export function setSource(id, enabled) {
  async function save() {
    if (!sources().some(source => source.id === id)) return;
    const preferences = game.settings.get(MODULE_ID, ART_SETTING);
    await game.settings.set(MODULE_ID, ART_SETTING, { ...preferences, [id]: enabled });
    if (enabled) indexes.delete(game.modules.get(id));
  }
  saving = saving.then(save, save);
  return saving;
}

function slug(value) {
  return String(value ?? "").replace(/^core\./, "").replace(/([a-z])([A-Z])/g, "$1-$2")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function labels(value) {
  if (!value) return [];
  if (typeof value === "object") {
    return Object.entries(value).flatMap(([key, item]) => labels(item === true ? key : item));
  }
  return String(value).split(/[,;|]/).map(tag => slug(tag.split(":").pop())).filter(Boolean);
}

function localPath(id, value) {
  const path = typeof value === "string" ? value : value?.texture?.src ?? value?.src ?? value?.path;
  if (typeof path !== "string" || /\.\.|[\\:*?]|%2e/i.test(path)) return null;
  const relative = path.replace(/^\//, "");
  const root = "modules/" + id + "/";
  if (/^(icons|systems|worlds)\//.test(relative)) return null;
  if (relative.startsWith("modules/")) return relative.startsWith(root) ? relative : null;
  return root + relative;
}

function image(id, value) {
  const path = localPath(id, value);
  return /\.(webp|png|jpe?g|avif|gif)$/i.test(path) ? path : null;
}

function validScale(value) {
  return Number.isFinite(value) && value > 0 && value <= 3 ? value : undefined;
}

// Only forward presentation data. Size, linkage and other actor defaults stay with PF2e.
function presentation(id, art, token) {
  const scale = validScale(art.scale ?? token?.scale);
  const x = validScale(token?.texture?.scaleX) ?? scale;
  const y = validScale(token?.texture?.scaleY) ?? scale;
  const ring = token?.ring ?? art.ring;
  const subject = image(id, ring?.subject?.texture ?? art.subject);
  const correction = validScale(ring?.subject?.scale ?? art.subject?.scale) ?? scale;
  return {
    ...(scale && !token?.texture?.scaleX && !token?.texture?.scaleY ? { galleryScale: true } : {}),
    ...(x && y ? { scaleX: x, scaleY: y } : {}),
    ...(subject && ring?.enabled !== false ? { subject, subjectScale: correction ?? 1 } : {})
  };
}

export function artworkTokenSource(artwork, size) {
  const { token, scaleX, scaleY, subject, subjectScale } = artwork;
  const texture = { src: token };
  // Paizo galleries supply a base scale. PF2e Small uses 80% of it.
  // Explicit compendium texture scales already include the adjustment.
  const factor = artwork.galleryScale && defaults.has(artwork.id) && size === "sm" ? 0.8 : 1;
  if (validScale(scaleX) && validScale(scaleY)) {
    texture.scaleX = scaleX * factor;
    texture.scaleY = scaleY * factor;
  }
  const ring = subject && artwork.id && image(artwork.id, subject) === subject
    ? { enabled: true, subject: { texture: subject, scale: validScale(subjectScale) ?? 1 } }
    : { enabled: false };
  return { texture, ring };
}

function pair(id, entry, key) {
  const art = entry.images ?? entry.paths ?? entry.assets ?? (entry.art && typeof entry.art === "object" ? entry.art : entry);
  const portrait = image(id, art.portrait ?? art.actor ?? art.art ?? art.artwork ?? art.img ?? art.image ?? art.portraitPath);
  const value = art.token ?? art.tokenImage ?? art.prototypeToken ?? art.tokenPath;
  const token = image(id, value);
  const display = presentation(id, art, value);
  const tags = entry.tags ?? entry.metadata ?? {};
  const ancestry = entry.ancestry ?? entry.ancestries ?? tags.ancestry ?? tags.ancestries;
  const traits = new Set(labels([tags, entry.equipment, entry.armor, entry.gender, entry.age,
    entry.profession, entry.role, entry.class, entry.heritage]));
  const name = slug(entry.name ?? entry.label ?? key);
  const label = String(entry.label ?? entry.name ?? token?.split("/").pop()?.replace(/\.[^.]+$/, "") ?? key);
  const fallback = Array.isArray(tags) || typeof tags === "string" ? tags : [];
  return { id, portrait, token, display, name, label, traits, key,
    gender: labels(entry.gender ?? tags.gender), age: labels(entry.age ?? tags.age),
    ancestry: new Set(labels(ancestry ?? fallback).map(ancestryKey)) };
}

function records(id, data) {
  const rows = Array.isArray(data) ? data : data.entries ?? data.images ?? data.imagesets ?? data.artworks ?? data.data ?? data.characters ?? data;
  return Object.entries(rows).filter(([, row]) => row && typeof row === "object")
    .map(([key, row]) => pair(id, row, row.slug ?? row.filename ?? row.id ?? key));
}

async function readSheet(id, path) {
  const url = localPath(id, path);
  if (!url || !url.endsWith(".json")) throw new Error("Invalid gallery sheet path");
  const route = globalThis.foundry?.utils?.getRoute?.(url) ?? url;
  const response = await fetch(route, { signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error("Gallery HTTP " + response.status);
  return records(id, await response.json());
}

// Some sheets identify art by filename stem. Only use pairs found on disk.
async function resolveFiles(id, rows) {
  const picker = globalThis.foundry?.applications?.apps?.FilePicker?.implementation ?? globalThis.FilePicker;
  if (!picker?.browse) return;
  async function files(folder) {
    const listing = await picker.browse("data", "modules/" + id + "/assets/" + folder);
    return new Map(listing.files.map(file => [slug(file.split("/").pop().replace(/\.[^.]+$/, "")), image(id, file)]));
  }
  const tokens = await files("tokens");
  let portraits = await files("art").catch(() => null);
  if (!portraits?.size) portraits = await files("portraits");
  for (const row of rows) {
    for (const stem of [slug(row.key), row.name]) {
      if (!tokens.has(stem) || !portraits.has(stem)) continue;
      row.token = tokens.get(stem);
      row.portrait = portraits.get(stem);
      break;
    }
  }
}

async function coreIndex() {
  const packs = Array.from(game.packs?.values?.() ?? []).filter(pack =>
    pack.documentName === "Actor" && /npc[-_ ]?core/i.test(pack.collection));
  const result = [];
  for (const pack of packs) {
    const index = await pack.getIndex({ fields: ["system.traits.value", "prototypeToken.texture.src", "prototypeToken.texture.scaleX", "prototypeToken.texture.scaleY", "prototypeToken.ring"] });
    for (const actor of index.values()) {
      if (actor.type !== "npc") continue;
      const row = pair(npcCore, { name: actor.name, ancestry: actor.system?.traits?.value,
        img: actor.img, token: actor.prototypeToken }, actor._id);
      if (!row.portrait || !row.token) row.resolve = async () => {
        const document = await pack.getDocument(actor._id);
        return pair(npcCore, { img: document?.img, token: document?.prototypeToken }, actor._id);
      };
      result.push(row);
    }
  }
  return result;
}

async function load(mod) {
  const paths = Object.values(mod.flags?.galleryDatasheets ?? {}).map(item => item?.sheet).filter(Boolean);
  if (!paths.length && mod.id === gallery) paths.push("data/datasheet.json");
  const sheets = await Promise.allSettled(paths.map(path => readSheet(mod.id, path)));
  const rows = sheets.flatMap(sheet => sheet.status === "fulfilled" ? sheet.value : []);
  const incomplete = rows.filter(row => !row.token || !row.portrait);
  if (incomplete.length && defaults.has(mod.id)) {
    await resolveFiles(mod.id, incomplete).catch(error => console.warn("NPC Forge | Gallery files", mod.id, error));
  }
  const complete = rows.filter(row => row.token && row.portrait && row.ancestry.size);
  if (!complete.length && mod.id === npcCore) return coreIndex();
  return complete;
}

async function catalog(source) {
  const mod = game.modules.get(source.id);
  if (!indexes.has(mod)) indexes.set(mod, load(mod).catch(error => {
    console.warn("NPC Forge | Artwork", source.id, error);
    return [];
  }));
  const rows = await indexes.get(mod);
  source.count = rows.length;
  source.failed = !rows.length;
  return rows;
}

function ancestryKey(key) {
  return new Map([["amurrun", "catfolk"], ["iruxi", "lizardfolk"], ["ysoki", "ratfolk"]]).get(key) ?? key;
}

const families = {
  guard: ["warrior", "officer"], soldier: ["warrior", "mercenary"], sailor: ["seafarer"],
  smith: ["artisan"], blacksmith: ["artisan"], carpenter: ["artisan"], farmer: ["worker", "laborer"],
  innkeeper: ["publican"], merchant: ["tradeperson", "tradesperson"], priest: ["mystic", "healer"],
  thief: ["criminal"], bandit: ["criminal"], hunter: ["forester"], wizard: ["magic", "scholar"],
  bard: ["music", "performer"], alchemist: ["alchemy"], fighter: ["warrior"]
};
const equipment = [
  [/shield/, "shield"], [/sword|rapier|scimitar|falchion/, "sword"], [/dagger|knife/, "knife"],
  [/crossbow/, "crossbow"], [/bow$/, "bow"], [/axe|hatchet/, "axe"], [/spear|glaive|halberd/, "polearm"],
  [/hammer|mace|club|staff/, "bludgeon"], [/chain-shirt|leather-armor|padded-armor/, "light"],
  [/chain-mail|scale-mail|breastplate|hide-armor/, "medium"], [/plate|splint-mail/, "heavy"]
];

function score(row, npc) {
  const build = npc.build ?? {};
  const match = key => key && (row.traits.has(key) || ("-" + row.name + "-").includes("-" + key + "-"));
  // Keep group illustrations available, but prefer individuals for generated NPCs.
  let points = /\btroop\b/i.test(row.label) || row.traits.has("troop") ? -100 : 0;
  for (const [field, weight] of [["profession", 12], ["professionSpecialization", 9], ["classProfile", 6], ["role", 5]]) {
    const key = slug(build[field]?.id);
    if (match(key)) points += weight;
    else if (Object.hasOwn(families, key) && families[key].some(match)) points += Math.ceil(weight / 2);
  }
  const seen = new Set();
  for (const item of npc.inventory ?? []) {
    if (item.equipped === false) continue;
    const key = slug(item.compendium?.slug ?? item.name);
    const group = equipment.find(([pattern]) => pattern.test(key))?.[1] ?? key;
    if (seen.has(group)) continue;
    seen.add(group);
    if (match(key) || match(group)) points += 3;
  }
  if (row.gender.includes(slug(npc.identity.gender))) points += 4;
  if (row.age.includes(slug(npc.identity.age?.category))) points += 3;
  return points;
}

async function* candidates(npc, available, randomize) {
  const ancestry = ancestryKey(slug(npc?.identity?.ancestry?.id));
  if (!ancestry) return;
  const catalogs = await Promise.all(available.filter(source => source.enabled).map(catalog));
  const ranked = catalogs.flat().filter(row => row.ancestry.has(ancestry)).map(row => ({
    row, rank: score(row, npc) + (randomize ? Math.random() * 3 : 0)
  }));
  ranked.sort((a, b) => b.rank - a.rank || a.row.label.localeCompare(b.row.label));
  const seen = new Set();
  for (const { row } of ranked) {
    const art = row.resolve ? await row.resolve().catch(() => null) : row;
    if (!art?.portrait || !art.token || seen.has(art.token)) continue;
    seen.add(art.token);
    yield { id: row.id, portrait: art.portrait, token: art.token, ...art.display, ancestry, label: row.label };
  }
}

export async function listArtwork(npc, available) {
  const result = [];
  for await (const choice of candidates(npc, available, false)) {
    result.push({ ...choice, title: available.find(source => source.id === choice.id)?.title });
  }
  return result;
}

export async function selectArtwork(npc, available, previous = null) {
  let repeat = null;
  for await (const choice of candidates(npc, available, true)) {
    if (choice.token !== previous?.token) return choice;
    repeat = choice;
  }
  return repeat;
}
