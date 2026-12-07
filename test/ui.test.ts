// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import { Menu, Setting, TFile } from "./mocks/obsidian";
import { importPack } from "../src/store";
import { TTRPG_PACK } from "../src/presets/ttrpg";
import { DEFAULT_SETTINGS } from "../src/types";
import { renderStrip } from "../src/ui/strip";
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

	it("toolbar and sidebar have no editing: no pencil, drag, ×, + or button menus", () => {
		const p = makePlugin();
		for (const place of ["toolbar", "sidebar"] as const) {
			const el = document.createElement("div");
			renderStrip(el, p, place);
			expect(el.querySelector(".sb-btn-remove, .sb-add, .sb-chip, .sb-controls")).toBeNull();
			for (const b of el.querySelectorAll(".sb-btn")) expect((b as HTMLElement).getAttribute("draggable")).toBeNull();
			const btn = el.querySelector(".sb-btn")!;
			const evt = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
			btn.dispatchEvent(evt);
			expect(evt.defaultPrevented).toBe(false); // no custom edit menu on buttons
		}
	});

	it("sidebar shows labels and group titles", () => {
		const p = makePlugin();
		const el = document.createElement("div");
		renderStrip(el, p, "sidebar");
		expect(el.querySelectorAll(".sb-group-title").length).toBe(6);
		expect(el.querySelectorAll(".sb-btn-label").length).toBe(p.conf.shortcuts.length);
	});
});

describe("right-click menu", () => {
	it("adds Shortcuts › group › shortcut, with unavailable ones disabled", () => {
		const p = makePlugin();
		const menu = new Menu();
		addEditorMenu(p, menu as any, {} as any, {} as any);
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
		addEditorMenu(p, menu as any, {} as any, {} as any);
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
	it("settings tab lists every group and shortcut for Obsidian's settings search", () => {
		const p = makePlugin();
		const defs: any[] = new ShortcutSettingsTab(p).getSettingDefinitions();
		const lists = defs.filter((d) => d.type === "list");
		expect(lists.map((l) => l.heading.split(" · ")[0])).toEqual(["Maps", "Layout", "Callouts", "Combat", "Dice & Tables", "World"]);
		const names = lists.flatMap((l) => l.items.map((i: any) => i.name));
		expect(names.sort()).toEqual(p.conf.shortcuts.map((s: any) => s.name).sort());
		const map = lists[0].items[0];
		expect(map.desc).toContain("⚠");
	});
	it("a shortcut row renders its place toggles and edit button", () => {
		const p = makePlugin();
		const defs: any[] = new ShortcutSettingsTab(p).getSettingDefinitions();
		const row = defs.find((d) => d.type === "list" && d.heading.startsWith("Combat")).items[0];
		const el = document.createElement("div");
		const setting = new Setting(el);
		row.render(setting);
		expect(el.querySelectorAll(".sb-place-toggle").length).toBe(3);
		(el.querySelector('[data-icon="pencil"]') as HTMLElement).click();
		expect(p.openEditor).toHaveBeenCalled();
	});
	it("drag-to-reorder and delete in a group list change the settings", () => {
		const p = makePlugin();
		const tab = new ShortcutSettingsTab(p);
		const combat = () => p.conf.shortcuts.filter((s: any) => s.group === "Combat").map((s: any) => s.name);
		const before = combat();
		const list: any = (tab.getSettingDefinitions() as any[]).find((d) => d.type === "list" && d.heading.startsWith("Combat"));
		list.onReorder(0, before.length - 1);
		expect(combat()).toEqual([...before.slice(1), before[0]]);
		const list2: any = (tab.getSettingDefinitions() as any[]).find((d) => d.type === "list" && d.heading.startsWith("Combat"));
		list2.onDelete(0);
		expect(combat()).toEqual(before.slice(2).concat(before[0]));
	});
	it("display settings read and write plugin.conf", async () => {
		const p = makePlugin();
		const tab = new ShortcutSettingsTab(p);
		expect(tab.getControlValue("toolbar.labels")).toBe(false);
		await tab.setControlValue("toolbar.labels", true);
		expect(p.conf.toolbar.labels).toBe(true);
		await tab.setControlValue("menu.title", "  ");
		expect(p.conf.menu.title).toBe("Shortcuts");
	});
});
