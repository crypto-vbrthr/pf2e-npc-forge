import test from "node:test";
import assert from "node:assert/strict";
import { sources, setSource, selectArtwork } from "../../scripts/integrations/artwork.js";
import { NpcEditorSession } from "../../scripts/ui/npc-editor-session.js";
import { ContentRegistry } from "../../scripts/engine/content/content-registry.js";
import { registerCoreContent } from "../../scripts/engine/content/core-content.js";
import { NpcEngine } from "../../scripts/engine/npc-engine.js";
import { Pf2eDocumentAdapter } from "../../scripts/adapters/pf2e-document-adapter.js";

const gallery = "pf2e-tokens-characters";
const core = "pf2e-tokens-npc-core";
const registry = new ContentRegistry();
registerCoreContent(registry);
const engine = new NpcEngine({ registry });
const request = { seed: "pictures", ancestry: "core.dwarf", profession: "core.guard", level: 2 };
const npc = engine.generate(request);

function setup(t, ids = [gallery]) {
  const prior = globalThis.game;
  let preferences = {};
  globalThis.game = {
    user: { isGM: true },
    settings: { get: () => preferences, set: async (_, key, value) => { preferences = value; } },
    modules: new Map(ids.map(id => [id, { id, active: true, flags: {
      galleryDatasheets: { main: { sheet: "modules/" + id + "/data/datasheet.json" } }
    } }]))
  };
  t.after(() => { globalThis.game = prior; });
  t.mock.method(globalThis, "fetch", async () => ({ ok: true, json: async () => [
    { name: "Guard", tags: { ancestry: ["elf"] }, portrait: "elf.webp", token: "elf-t.webp" },
    { name: "Guard", tags: { ancestry: ["dwarf"] }, portrait: "guard.webp", token: "guard-t.webp" },
    { name: "Smith", ancestry: "dwarf", portrait: "smith.webp", token: "smith-t.webp" }
  ] }));
}

test("active Paizo sources default on, opt-outs survive reactivation and concurrent writes", async t => {
  setup(t, [gallery, core, "extra"]);
  assert.deepEqual(sources().map(row => row.enabled), [true, true, false]);
  await Promise.all([setSource(core, false), setSource(gallery, false)]);
  game.modules.get(core).active = false;
  assert.equal(sources().length, 2);
  game.modules.get(core).active = true;
  assert.equal(await selectArtwork(npc, sources()), null);
  assert.equal(fetch.mock.callCount(), 0);
  game.user.isGM = false;
  assert.deepEqual(sources(), []);
});

test("reroll, lock, create and source removal use the same paired preview", async t => {
  setup(t);
  const adapter = new Pf2eDocumentAdapter();
  globalThis.Actor = { create: async source => source };
  t.after(() => { delete globalThis.Actor; });
  const session = new NpcEditorSession({ engine, adapter, initialRequest: request });
  await session.generate();
  const first = (await session.artworkContext()).choice;
  assert.match(first.token, /guard-t.webp$/);
  const before = session.value;
  const second = (await session.artworkContext(true)).choice;
  assert.match(second.token, /smith-t.webp$/);
  assert.deepEqual(session.value, before);
  session.setSectionLocked("artwork");
  await session.generate();
  const actor = await session.createActor();
  assert.equal(actor.img, second.portrait);
  assert.equal(actor.prototypeToken.texture.src, second.token);
  assert.equal(fetch.mock.callCount(), 1);
  await setSource(gallery, false);
  assert.equal((await session.createActor()).img, undefined);
  assert.equal(session.isSectionLocked("artwork"), false);
});

test("failed gallery loads fall back to NPC Core mapped documents", async t => {
  setup(t, [core]);
  fetch.mock.mockImplementation(async () => ({ ok: false, status: 404 }));
  const root = "modules/" + core + "/";
  game.packs = new Map([["core", {
    collection: "pf2e.npc-core", documentName: "Actor",
    getIndex: async () => [{ _id: "a", type: "npc", name: "Guard", system: { traits: { value: ["dwarf"] } } }],
    getDocument: async () => ({ img: root + "a.webp", prototypeToken: { texture: { src: root + "b.webp" } } })
  }]]);
  assert.equal((await selectArtwork(npc, sources())).token, root + "b.webp");
  assert.equal(await selectArtwork({ identity: { ancestry: { id: "core.human" } } }, sources()), null);
});

test("invalid or foreign gallery pairs never become suggestions", async t => {
  setup(t);
  fetch.mock.mockImplementation(async () => ({ ok: true, json: async () => ({
    invalid: { ancestry: "dwarf", portrait: "modules/other/a.webp", token: "b.webp" }
  }) }));
  assert.equal(await selectArtwork(npc, sources()), null);
});
 
test("nested Paizo gallery scales both layers without changing grid size", async t => {
  setup(t, [core]);
  const root = "modules/" + core + "/assets/";
  const art = { portrait: root + "portraits/a.webp", token: root + "tokens/a.webp",
    subject: root + "subjects/a.webp", scale: 2 };
  fetch.mock.mockImplementation(async () => ({ ok: true, json: async () => [
    { label: "Guard", art, tags: { ancestry: ["dwarf"] } }
  ] }));
  const artwork = await selectArtwork(npc, sources());
  const actor = await new Pf2eDocumentAdapter().toActorSourceAsync(npc, { artwork });
  assert.deepEqual(actor.prototypeToken, {
    texture: { src: art.token, scaleX: 2, scaleY: 2 },
    ring: { enabled: true, subject: { texture: art.subject, scale: 2 } }
  });
  assert.equal(actor.img, art.portrait);
  const small = { ...npc, identity: { ...npc.identity, size: "sm" } };
  const other = await new Pf2eDocumentAdapter().toActorSourceAsync(small, { artwork });
  assert.equal(other.prototypeToken.texture.scaleX, 1.6);
  assert.equal(other.prototypeToken.texture.scaleY, 1.6);
  assert.equal(other.prototypeToken.ring.subject.scale, 2);
  assert.equal(other.system.traits.size.value, "sm");
});

test("plain tokens and foreign subjects keep static rendering", async t => {
  setup(t);
  fetch.mock.mockImplementation(async () => ({ ok: true, json: async () => [
    { ancestry: "dwarf", art: { portrait: "a.webp", token: "b.webp", subject: "modules/other/c.webp", scale: -2 } }
  ] }));
  const artwork = await selectArtwork(npc, sources());
  const actor = await new Pf2eDocumentAdapter().toActorSourceAsync(npc, { artwork });
  assert.deepEqual(actor.prototypeToken, { texture: { src: "modules/" + gallery + "/b.webp" }, ring: { enabled: false } });
});

test("compendium preserves distinct texture and ring correction values", async t => {
  setup(t, [core]);
  fetch.mock.mockImplementation(async () => ({ ok: false, status: 404 }));
  const root = "modules/" + core + "/";
  const prototypeToken = { texture: { src: root + "b.webp", scaleX: 1.5, scaleY: 1.5 },
    ring: { enabled: true, subject: { texture: root + "c.webp", scale: 2 } } };
  game.packs = new Map([["core", { collection: "pf2e.npc-core", documentName: "Actor",
    getIndex: async () => [{ _id: "a", type: "npc", name: "Guard", system: { traits: { value: ["dwarf"] } },
      img: root + "a.webp", prototypeToken: { ...prototypeToken, width: 3 } }]
  }]]);
  const artwork = await selectArtwork(npc, sources());
  const actor = await new Pf2eDocumentAdapter().toActorSourceAsync(npc, { artwork });
  assert.deepEqual(actor.prototypeToken, prototypeToken);
});

test("manual selection survives actor creation, respects locks and source changes", async t => {
  setup(t);
  const session = new NpcEditorSession({ engine, adapter: { createActor: async (_, data) => data }, initialRequest: request });
  await session.generate();
  await session.artworkContext();
  const options = await session.artworkOptions();
  assert.deepEqual(options.map(x => x.label), ["Guard", "Smith"]);
  assert.equal(session.chooseArtwork("unlisted.webp"), false);
  assert.equal(session.chooseArtwork(options[1].token), true);
  assert.deepEqual((await session.createActor()).artwork, options[1]);
  session.setSectionLocked("artwork");
  assert.equal(session.chooseArtwork(options[0].token), false);
  assert.deepEqual(await session.artworkOptions(), []);
  await session.generate();
  assert.deepEqual((await session.artworkContext()).choice, options[1]);
  session.setSectionLocked("artwork", false);
  await setSource(gallery, false);
  assert.equal(session.chooseArtwork(options[1].token), false);
  assert.equal((await session.createActor()).artwork, undefined);
});

test("ancestry aliases, metadata, equipment groups and family influence ranking", async t => {
  setup(t);
  const { listArtwork } = await import("../../scripts/integrations/artwork.js");
  const rows = [
    ["A", {}], ["B", { family: ["warrior"] }], ["C", { equipment: ["shield"] }],
    ["D", { gender: ["female"], age: ["youngAdult"] }], ["Guard", { ancestry: ["elf"] }]
  ].map(([label, tags]) => ({ label, tags: { ancestry: ["amurrun"], ...tags },
    art: { portrait: label + ".webp", token: label + "-t.webp", scale: 2, subject: label + "-s.webp" } }));
  rows.push(rows[1], { label: "Guard", tags: { family: ["catfolk"] }, portrait: "x.webp", token: "y.webp" });
  fetch.mock.mockImplementation(async () => ({ ok: true, json: async () => rows }));
  const target = { identity: { ancestry: { id: "core.catfolk" }, gender: "female", age: { category: "youngAdult" } },
    build: { profession: { id: "core.guard" } }, inventory: [{ name: "steel-shield" }] };
  const options = await listArtwork(target, sources());
  assert.deepEqual(options.map(option => option.label), ["D", "B", "C", "A"]);
  assert.equal(options[0].subjectScale, 2);
  assert.equal((await selectArtwork(target, sources(), options[0])).label, "B");
});

test("automatic selection varies close matches but never crosses ancestry", async t => {
  setup(t);
  const rows = ["a","b","c"].map((name, i) => ({ name, portrait: name + ".webp", token: name + "-t.webp",
    ancestry: i === 2 ? "elf" : "dwarf", tags: i ? { gender: ["male"] } : { age: ["adult"] } }));
  fetch.mock.mockImplementation(async () => ({ ok: true, json: async () => rows }));
  const target = { identity: { ancestry: { id: "dwarf" }, gender: "male", age: { category: "adult" } } };
  const values = [0.99, 0, 0, 0.99];
  t.mock.method(Math, "random", () => values.shift() ?? 0);
  assert.equal((await selectArtwork(target, sources())).label, "a");
  assert.equal((await selectArtwork(target, sources())).label, "b");
});

test("picker displays paired artwork, highlights current choice and filters by label or source", async () => {
  const { openArtworkPicker } = await import("../../scripts/ui/npc-editor-core.js");
  class Element {
    children = [];
    style = {};
    dataset = {};
    append(...items) { this.children.push(...items); }
    replaceChildren(...items) { this.children = items; }
    setAttribute(key, value) { this[key] = value; }
    get firstChild() { return this.children[0]; }
    get lastChild() { return this.children.at(-1); }
    get textContent() { return this.text ?? this.children.map(child => child.textContent).join(""); }
    set textContent(value) { this.text = value; }
  }
  const grid = new Element();
  grid.nextElementSibling = {};
  const input = {}, output = {};
  const dialog = { ownerDocument: { createElement: () => new Element() },
    querySelector: key => ({ input, output, ".npc-forge-picker-grid": grid })[key],
    showModal() { this.open = true; } };
  const options = ["Guard", "Scout"].map((label, i) => ({ label, token: label, portrait: label + ".webp",
    title: i ? "Gallery" : "Core", scaleX: 2, scaleY: 2 }));
  openArtworkPicker(dialog, options, "Scout");
  assert.equal(dialog.open, true);
  assert.equal(grid.children[1]["aria-pressed"], "true");
  assert.equal(grid.firstChild.firstChild.lastChild.firstChild.style.transform, "scale(2,2)");
  for (const [query, expected] of [["guard", ["Guard"]], ["GALLERY", ["Scout"]], ["zzz", []], ["", ["Guard", "Scout"]]]) {
    input.value = query;
    input.oninput();
    assert.deepEqual(grid.children.filter(card => !card.hidden).map(card => card.dataset.token), expected);
    assert.equal(output.value, String(expected.length));
    assert.equal(grid.nextElementSibling.hidden, expected.length > 0);
  }
});

test("troops stay selectable but individual NPC art ranks first", async t => {
  setup(t);
  const { listArtwork } = await import("../../scripts/integrations/artwork.js");
  fetch.mock.mockImplementation(async () => ({ ok: true, json: async () => [
    { label: "Guard (Troop)", ancestry: "dwarf", portrait: "a.webp", token: "b.webp" },
    { label: "Scout", ancestry: "dwarf", portrait: "c.webp", token: "d.webp" }
  ] }));
  assert.deepEqual((await listArtwork(npc, sources())).map(x => x.label), ["Scout", "Guard (Troop)"]);
  assert.equal((await selectArtwork(npc, sources())).label, "Scout");
});

test("embedded commit isolates artwork from host edits and keeps schema data clean", async t => {
  setup(t);
  let payload;
  const session = new NpcEditorSession({ engine, initialRequest: request,
    onCommit: data => { payload = data; } });
  await session.generate();
  const options = await session.artworkOptions();
  assert.ok(session.chooseArtwork(options[1].token));
  await session.commit();
  assert.deepEqual(payload.artwork, options[1]);
  assert.equal(Object.hasOwn(payload.npc, "artwork"), false);
  payload.artwork.token = "changed";
  assert.equal((await session.artworkContext()).choice.token, options[1].token);
  await setSource(gallery, false);
  await session.commit();
  assert.equal(Object.hasOwn(payload, "artwork"), false);
});

test("changing an unrelated source while locked does not discard a manual selection on unlock", async t => {
  setup(t, [gallery, core]);
  await setSource(core, false);
  const session = new NpcEditorSession({ engine, initialRequest: request });
  await session.generate();
  const options = await session.artworkOptions();
  assert.ok(session.chooseArtwork(options[1].token));
  session.setSectionLocked("artwork");
  await setSource(core, true);
  await session.artworkContext();
  session.setSectionLocked("artwork", false);
  assert.equal((await session.artworkContext()).choice.token, options[1].token);
});
