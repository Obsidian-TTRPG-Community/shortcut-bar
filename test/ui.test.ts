// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import { Menu, TFile } from "./mocks/obsidian";
import { importPack } from "../src/store";
import { TTRPG_PACK } from "../src/presets/ttrpg";
import { DEFAULT_SETTINGS } from "../src/types";
import { renderStrip, renderStripControls } from "../src/ui/strip";
import { addEditorMenu } from "../src/ui/places";
import { ShortcutEditor } from "../src/ui/editor-modal";
import { ShortcutSettingsTab } from "../src/ui/settings";

/** A fake app where templates exist, Templater is on, and TTRPG Tools - Maps is installed but OFF. */
function makePlugin() {
	const files = new Map(TTRPG_PACK.shortcuts.filter((s) => s.action.type !== "command").map((s) => [(s.action as { path: string }).path, new TFile((s.action as { path: string }).path)]));
	const app: any = {
		vault: { getAbstractFileByPath: (p: string) => files.get(p) ?? null, getMarkdownFiles: () => [...files.values()] },
		plugins: { enabledPlugins: new Set(["templater-obsidian"]), manifests: { "zoom-map": { name: "TTRPG Tools - Maps" }, "templater-obsidian": { name: "Templater" } }, plugins: {} },
		internalPlugins: { plugins: {}, getPluginById: () => ({ enabled: false }) },
		commands: { commands: {}, listCommands: () => [] },
	};
	const conf = structuredClone(DEFAULT_SETTINGS);
	importPack(conf, TTRPG_PACK, "merge");
	const plugin: any = { app, conf, editMode: false, tracker: {}, saveAndRefresh: vi.fn(async () => {}), saveSettings: vi.fn(), openEditor: vi.fn(), openSettings: vi.fn(), toggleEditMode: vi.fn(), manifest: { id: "shortcut-bar" } };
	return plugin;
}

describe("note toolbar strip", () => {
	it("shows only toolbar shortcuts, grouped, with the map greyed out and explained", () => {
		const p = makePlugin();
		const el = document.createElement("div");
		renderStrip(el, p, "toolbar");
		const groups = [...el.querySelectorAll(".sb-group")].map((g) => g.getAttribute("data-group"));
		expect(groups).toEqual(["Maps", "Layout", "Callouts", "Combat", "Dice & Tables", "World"]);
		const buttons = [...el.querySelectorAll(".sb-btn")];
		expect(buttons.length).toBe(p.conf.shortcuts.filter((s: any) => s.places.toolbar).length);
		const map = el.querySelector('[aria-label="Insert New Map"]')!;
		expect(map.classList.contains("is-unavailable")).toBe(true);
		expect(map.getAttribute("title")).toContain("Turn on the “TTRPG Tools - Maps” plugin");
		expect(el.querySelector('[aria-label="Insert Statblock"]')!.classList.contains("is-unavailable")).toBe(false);
		expect(el.querySelector(".sb-btn-label")).toBeNull(); // icons only by default
	});

	it("edit mode: × hides a button from this place only; hidden ones can be brought back", async () => {
		const p = makePlugin();
		p.editMode = true;
		const el = document.createElement("div");
		renderStrip(el, p, "toolbar");
		expect(el.querySelectorAll(".sb-add").length).toBe(6); // + per group
		const stat = p.conf.shortcuts.find((s: any) => s.name === "Insert Statblock");
		el.querySelector(`[data-id="${stat.id}"] .sb-btn-remove`)!.dispatchEvent(new Event("click"));
		expect(stat.places).toEqual({ toolbar: false, menu: true, sidebar: true });
		const el2 = document.createElement("div");
		renderStrip(el2, p, "toolbar");
		const chip = [...el2.querySelectorAll(".sb-chip")].find((c) => c.textContent!.includes("Insert Statblock"))!;
		chip.dispatchEvent(new Event("click"));
		expect(stat.places.toolbar).toBe(true);
	});

	it("controls show a pencil, or Done + New shortcut in edit mode", () => {
		const p = makePlugin();
		const el = document.createElement("div");
		renderStripControls(el, p, "toolbar");
		expect(el.textContent).toBe("");
		p.editMode = true;
		const el2 = document.createElement("div");
		renderStripControls(el2, p, "toolbar");
		expect(el2.textContent).toContain("+ New shortcut");
		expect(el2.textContent).toContain("Done");
	});
});

describe("right-click menu", () => {
	it("adds Shortcuts › group › shortcut, with unavailable ones disabled", () => {
		const p = makePlugin();
		const menu = new Menu();
		addEditorMenu(p, menu as any, {} as any, {});
		const insert = menu.nodes[0];
		expect(insert.title).toBe("Shortcuts");
		const groups = insert.children!.filter((n) => n.title && !n.sep).map((n) => n.title);
		expect(groups).toEqual(["Maps", "Layout", "Callouts", "Combat", "Dice & Tables", "World", "Edit shortcuts…"]);
		const maps = insert.children!.find((n) => n.title === "Maps")!;
		expect(maps.children![0]).toMatchObject({ title: "Insert New Map — unavailable", disabled: true });
		const combat = insert.children!.find((n) => n.title === "Combat")!;
		expect(combat.children!.map((c) => c.title)).toContain("Insert Encounter");
	});
	it("adds nothing when no shortcut is set for the menu", () => {
		const p = makePlugin();
		p.conf.shortcuts.forEach((s: any) => (s.places.menu = false));
		const menu = new Menu();
		addEditorMenu(p, menu as any, {} as any, {});
		expect(menu.nodes).toHaveLength(0);
	});
});

describe("editor and settings render", () => {
	it("new shortcut form renders and can't be saved until an action is picked", () => {
		const p = makePlugin();
		const m = new ShortcutEditor(p);
		m.open();
		const save = [...m.contentEl.querySelectorAll("button")].find((b) => b.textContent === "Add shortcut") as HTMLButtonElement;
		expect(save.disabled).toBe(true);
		expect(m.contentEl.textContent).toContain("Choose command…");
	});
	it("editing an existing template shortcut shows its status", () => {
		const p = makePlugin();
		const m = new ShortcutEditor(p, p.conf.shortcuts.find((s: any) => s.name === "Weather"));
		m.open();
		expect(m.contentEl.querySelector(".sb-status")!.textContent).toBe("✓ Templater: Weather Template");
	});
	it("settings tab lists every group and shortcut", () => {
		const p = makePlugin();
		const tab = new ShortcutSettingsTab(p);
		tab.display();
		const text = tab.containerEl.textContent!;
		for (const sc of p.conf.shortcuts) expect(text).toContain(sc.name);
		expect(tab.containerEl.querySelectorAll(".sb-settings-group-name").length).toBe(6);
	});
});
