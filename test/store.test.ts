import { readFileSync } from "fs";
import { describe, expect, it } from "vitest";
import { TTRPG_PACK } from "../src/presets/ttrpg";
import { addShortcut, shiftShortcut, deleteGroup, duplicateShortcut, grouped, importPack, isPack, moveGroup, moveShortcut, normalize, removeShortcut, renameGroup, toPack } from "../src/store";
import { DEFAULT_SETTINGS, type Settings } from "../src/types";

const fresh = (): Settings => structuredClone(DEFAULT_SETTINGS);
const all = { toolbar: true, menu: true, sidebar: true };
const cmd = (id: string) => ({ type: "command" as const, id });
const names = (s: Settings, place?: "toolbar" | "menu" | "sidebar") => grouped(s, place).map((g) => `${g.group}: ${g.items.map((i) => i.name).join(",")}`);

function sample() {
	const s = fresh();
	addShortcut(s, { name: "Map", icon: "map", group: "Maps", places: all, action: cmd("zoom-map:insert-new-map") });
	addShortcut(s, { name: "Statblock", icon: "skull", group: "Combat", places: { ...all, toolbar: false }, action: cmd("a:b") });
	addShortcut(s, { name: "Encounter", icon: "swords", group: "Combat", places: all, action: cmd("a:c") });
	addShortcut(s, { name: "Region", icon: "map-pin", group: "Maps", places: all, action: cmd("a:d") });
	return s;
}

describe("grouping and places", () => {
	it("keeps groups together in display order", () => {
		expect(names(sample())).toEqual(["Maps: Map,Region", "Combat: Statblock,Encounter"]);
	});
	it("filters by place and drops empty groups", () => {
		const s = sample();
		s.shortcuts.find((x) => x.name === "Encounter")!.places.toolbar = false;
		expect(names(s, "toolbar")).toEqual(["Maps: Map,Region"]);
		expect(names(s, "menu")).toEqual(["Maps: Map,Region", "Combat: Statblock,Encounter"]);
	});
});

describe("editing", () => {
	it("drag-and-drop: move before another button, across groups", () => {
		const s = sample();
		const enc = s.shortcuts.find((x) => x.name === "Encounter")!;
		const region = s.shortcuts.find((x) => x.name === "Region")!;
		moveShortcut(s, enc.id, "Maps", region.id);
		expect(names(s)).toEqual(["Maps: Map,Encounter,Region", "Combat: Statblock"]);
	});
	it("drag-and-drop: drop on a group's empty space goes to its end", () => {
		const s = sample();
		moveShortcut(s, s.shortcuts[0].id, "Combat");
		expect(names(s)).toEqual(["Maps: Region", "Combat: Statblock,Encounter,Map"]);
	});
	it("dropping onto itself does nothing", () => {
		const s = sample();
		const before = JSON.stringify(s);
		moveShortcut(s, s.shortcuts[0].id, "Maps", s.shortcuts[0].id);
		expect(JSON.stringify(s)).toBe(before);
	});
	it("moves groups, renames (merging), deletes", () => {
		const s = sample();
		moveGroup(s, "Combat", -1);
		expect(grouped(s).map((g) => g.group)).toEqual(["Combat", "Maps"]);
		renameGroup(s, "Combat", "Maps");
		expect(names(s)).toEqual(["Maps: Map,Region,Statblock,Encounter"]);
		const t = sample();
		deleteGroup(t, "Maps");
		expect(names(t)).toEqual(["Combat: Map,Region,Statblock,Encounter"]);
	});
	it("settings arrows: move up/down within a group only", () => {
		const s = sample();
		const enc = s.shortcuts.find((x) => x.name === "Encounter")!;
		shiftShortcut(s, enc.id, -1);
		expect(names(s)).toEqual(["Maps: Map,Region", "Combat: Encounter,Statblock"]);
		shiftShortcut(s, enc.id, -1); // already first in its group
		expect(names(s)).toEqual(["Maps: Map,Region", "Combat: Encounter,Statblock"]);
		const region = s.shortcuts.find((x) => x.name === "Region")!;
		shiftShortcut(s, region.id, 1); // already last in Maps; doesn't jump groups
		expect(names(s)).toEqual(["Maps: Map,Region", "Combat: Encounter,Statblock"]);
	});
	it("duplicate sits next to the original; remove deletes", () => {
		const s = sample();
		const copy = duplicateShortcut(s, s.shortcuts[0].id)!;
		expect(s.shortcuts[1].id).toBe(copy.id);
		expect(copy.name).toBe("Map (copy)");
		removeShortcut(s, copy.id);
		expect(s.shortcuts).toHaveLength(4);
	});
});

describe("packs", () => {
	it("export → import round-trips and never duplicates", () => {
		const s = sample();
		const pack = JSON.parse(JSON.stringify(toPack(s, "Mine")));
		expect(isPack(pack)).toBe(true);
		const t = fresh();
		expect(importPack(t, pack, "merge")).toBe(4);
		expect(names(t)).toEqual(names(s));
		expect(importPack(t, pack, "merge")).toBe(0);
		expect(importPack(t, pack, "replace")).toBe(4);
		expect(t.shortcuts).toHaveLength(4);
	});
	it("rejects things that aren't packs", () => {
		expect(isPack({ kind: "other" })).toBe(false);
		expect(isPack({ kind: "shortcut-bar-pack", shortcuts: [{ name: "x" }] })).toBe(false);
	});
	it("normalize repairs partial stored data", () => {
		const s = normalize({ shortcuts: [{ name: "x", icon: "", action: cmd("a:b") } as never] }, DEFAULT_SETTINGS);
		expect(s.shortcuts[0].id).toBeTruthy();
		expect(s.shortcuts[0].places).toEqual(all);
		expect(s.groups).toEqual(["Shortcuts"]);
		expect(s.menu.title).toBe("Shortcuts");
	});
});

describe("TTRPG pack", () => {
	const vault = new Set(readFileSync(new URL("./fixtures/vault-templates.txt", import.meta.url), "utf8").trim().split("\n"));
	it("every template path exists in the Obsidian TTRPG Tutorials vault", () => {
		for (const sc of TTRPG_PACK.shortcuts) if (sc.action.type !== "command") expect(vault.has(sc.action.path), sc.action.path).toBe(true);
	});
	it("includes the four shortcuts Josh asked for", () => {
		const n = TTRPG_PACK.shortcuts.map((x) => x.name);
		expect(n).toEqual(expect.arrayContaining(["Insert New Map", "Right-hand Callout", "Insert Statblock", "Insert Encounter"]));
		expect(TTRPG_PACK.shortcuts.find((x) => x.name === "Insert New Map")!.action).toEqual({ type: "command", id: "zoom-map:insert-new-map" });
	});
	it("keeps the toolbar short: up to ~12 buttons, the rest in menu/sidebar", () => {
		const t = fresh();
		importPack(t, TTRPG_PACK, "merge");
		expect(t.shortcuts.filter((x) => x.places.toolbar).length).toBeLessThanOrEqual(12);
		expect(t.shortcuts.every((x) => x.places.menu && x.places.sidebar)).toBe(true);
	});
});
