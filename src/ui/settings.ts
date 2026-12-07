import { Modal, Notice, PluginSettingTab, setIcon, type Setting, type SettingDefinitionItem } from "obsidian";
import { actionStatus, describeAction } from "../actions";
import { TTRPG_PACK } from "../presets/ttrpg";
import { deleteGroup, duplicateShortcut, grouped, importPack, isPack, moveGroup, removeShortcut, renameGroup, reorderInGroup, toPack } from "../store";
import type { Shortcut } from "../types";
import type ShortcutBarPlugin from "../main";
import { askConfirm, askText } from "./dialogs";
import { renderIcon } from "./strip";

const PLACES = [
	["toolbar", "Note toolbar", "panel-top"],
	["menu", "Right-click menu", "mouse-pointer-click"],
	["sidebar", "Sidebar", "panel-right"],
] as const;

/**
 * Settings → Shortcut Bar, built with Obsidian's declarative settings API (1.13+),
 * so every setting, group and shortcut shows up in Obsidian's settings search.
 */
export class ShortcutSettingsTab extends PluginSettingTab {
	constructor(private plugin: ShortcutBarPlugin) {
		super(plugin.app, plugin);
	}

	/* The two plain settings map to nested fields of plugin.conf. */
	getControlValue(key: string): unknown {
		const s = this.plugin.conf;
		if (key === "toolbar.labels") return s.toolbar.labels;
		if (key === "menu.title") return s.menu.title;
		return undefined;
	}

	async setControlValue(key: string, value: unknown) {
		const s = this.plugin.conf;
		if (key === "toolbar.labels") {
			s.toolbar.labels = value === true;
			await this.plugin.saveAndRefresh();
		} else if (key === "menu.title") {
			s.menu.title = typeof value === "string" && value.trim() ? value : "Shortcuts";
			await this.plugin.saveSettings();
		}
	}

	/** Save, refresh the bars, and rebuild this page (shortcuts or groups changed). */
	private async commit() {
		await this.plugin.saveAndRefresh();
	}

	getSettingDefinitions(): SettingDefinitionItem[] {
		const s = this.plugin.conf;
		const groups = grouped(s);

		const items: SettingDefinitionItem[] = [
			{
				type: "group",
				heading: "Shortcut packs",
				items: [
					{
						name: `Load “${TTRPG_PACK.name}” pack`,
						desc: `${TTRPG_PACK.shortcuts.length} TTRPG shortcuts: maps, callouts, statblocks, encounters, rollable tables, weather. Adds to what you have; skips ones you already have.`,
						aliases: ["preset", "ttrpg", "import"],
						render: (row) => {
							row.addButton((b) =>
								b.setButtonText("Load pack").setCta().onClick(async () => {
									const n = importPack(s, TTRPG_PACK, "merge");
									new Notice(n ? `Added ${n} shortcuts.` : "You already have all of them.");
									await this.commit();
								}),
							);
						},
					},
					{
						name: "Share your shortcuts",
						desc: "Export saves a .json pack in your vault and copies it to the clipboard. Import accepts a pasted pack.",
						aliases: ["export", "import", "backup", "pack"],
						render: (row) => {
							row.addButton((b) =>
								b.setButtonText("Export").onClick(async () => {
									const json = JSON.stringify(toPack(s, "My shortcuts"), null, 2);
									const path = `shortcut-pack-${new Date().toISOString().slice(0, 10)}.json`;
									await this.app.vault.adapter.write(path, json);
									await navigator.clipboard.writeText(json).catch(() => {});
									new Notice(`Exported to ${path} (also copied to clipboard)`);
								}),
							).addButton((b) => b.setButtonText("Import…").onClick(() => new ImportModal(this.plugin).open()));
						},
					},
				],
			},
			{
				type: "group",
				heading: "Display",
				items: [
					{
						name: "Show names under toolbar icons",
						desc: "Off: icons only (hover for the name). On: Word-style icon + label.",
						aliases: ["labels", "text"],
						control: { type: "toggle", key: "toolbar.labels" },
					},
					{
						name: "Right-click menu title",
						desc: "Name of the submenu in a note's right-click menu.",
						aliases: ["context menu", "submenu"],
						control: { type: "text", key: "menu.title", placeholder: "Shortcuts" },
					},
					{
						name: "Sidebar",
						desc: "Open the shortcut panel in the right sidebar.",
						action: () => void this.plugin.openSidebar(),
					},
				],
			},
			{
				type: "group",
				heading: "Shortcuts",
				items: [
					{
						name: "New shortcut",
						desc: groups.length
							? "Add a button for a template or command. Drag shortcuts to reorder them in a group; edit one to move it to another group."
							: "No shortcuts yet. Add one, or load a pack above.",
						aliases: ["add", "create", "button"],
						action: () => this.plugin.openEditor(),
					},
				],
			},
		];

		groups.forEach(({ group, items: shortcuts }, gi) => {
			items.push({
				type: "list",
				id: `group:${group}`,
				heading: `${group} · ${shortcuts.length}`,
				emptyState: "No shortcuts in this group.",
				extraButtons: [
					(b) => b.setIcon("arrow-up").setTooltip("Move group earlier").setDisabled(gi === 0).onClick(() => void this.moveGroup(group, -1)),
					(b) => b.setIcon("arrow-down").setTooltip("Move group later").setDisabled(gi === groups.length - 1).onClick(() => void this.moveGroup(group, 1)),
					(b) => b.setIcon("pencil").setTooltip("Rename group").onClick(() => void this.renameGroup(group)),
					(b) => b.setIcon("trash-2").setTooltip("Delete group (its shortcuts move to another group)").onClick(() => void this.deleteGroup(group, shortcuts.length)),
				],
				addItem: { name: `Add shortcut to ${group}`, action: () => this.plugin.openEditor(undefined, { group }) },
				onReorder: (from, to) => {
					reorderInGroup(s, group, from, to);
					void this.commit();
				},
				onDelete: (i) => {
					const sc = shortcuts[i];
					if (!sc) return;
					removeShortcut(s, sc.id);
					void this.commit();
				},
				items: shortcuts.map((sc) => this.shortcutRow(sc, group)),
			});
		});

		return items;
	}

	private shortcutRow(sc: Shortcut, group: string) {
		const st = actionStatus(this.app, sc.action);
		return {
			id: `shortcut:${sc.id}`,
			name: sc.name,
			desc: st.ok ? describeAction(this.app, sc.action) : `⚠ ${st.reason}`,
			aliases: [group],
			render: (row: Setting) => {
				row.setClass("sb-settings-item");
				const icon = createSpan("sb-settings-icon");
				renderIcon(icon, sc.icon);
				row.nameEl.prepend(icon);
				if (!st.ok) row.descEl.addClass("sb-warn");

				const places = row.controlEl.createDiv("sb-places");
				for (const [k, label, ic] of PLACES) {
					const p = places.createEl("button", {
						cls: `clickable-icon sb-place-toggle${sc.places[k] ? " is-on" : ""}`,
						attr: { "aria-label": `${label}: ${sc.places[k] ? "shown" : "hidden"}` },
					});
					setIcon(p, ic);
					p.addEventListener("click", () => {
						sc.places[k] = !sc.places[k];
						void this.commit();
					});
				}
				row.addExtraButton((b) => b.setIcon("pencil").setTooltip("Edit").onClick(() => this.plugin.openEditor(sc))).addExtraButton((b) =>
					b.setIcon("copy").setTooltip("Duplicate").onClick(() => {
						duplicateShortcut(this.plugin.conf, sc.id);
						void this.commit();
					}),
				);
			},
		};
	}

	private async moveGroup(group: string, delta: -1 | 1) {
		moveGroup(this.plugin.conf, group, delta);
		await this.commit();
	}

	private async renameGroup(group: string) {
		const to = await askText(this.app, "Rename group", group, "Rename");
		if (!to?.trim() || to.trim() === group) return;
		renameGroup(this.plugin.conf, group, to.trim());
		await this.commit();
	}

	private async deleteGroup(group: string, count: number) {
		const ok = await askConfirm(this.app, "Delete group", `Delete group “${group}”? Its ${count} shortcuts will move to another group.`, "Delete", true);
		if (!ok) return;
		deleteGroup(this.plugin.conf, group);
		await this.commit();
	}
}

class ImportModal extends Modal {
	constructor(private plugin: ShortcutBarPlugin) {
		super(plugin.app);
	}
	onOpen() {
		this.setTitle("Import shortcut pack");
		const ta = this.contentEl.createEl("textarea", { cls: "sb-import", attr: { rows: "12", placeholder: "Paste an exported pack (.json contents)" } });
		const row = this.contentEl.createDiv("modal-button-container");
		const go = async (mode: "merge" | "replace") => {
			try {
				const pack: unknown = JSON.parse(ta.value);
				if (!isPack(pack)) throw new Error("That isn't a Shortcut Bar pack.");
				if (mode === "replace" && !(await askConfirm(this.app, "Replace shortcuts", "Replace all your current shortcuts with this pack?", "Replace", true))) return;
				const n = importPack(this.plugin.conf, pack, mode);
				await this.plugin.saveAndRefresh();
				new Notice(`Imported ${n} shortcuts.`);
				this.close();
			} catch (e) {
				new Notice(`Import failed: ${(e as Error).message}`);
			}
		};
		row.createEl("button", { text: "Replace mine" }).addEventListener("click", () => void go("replace"));
		row.createEl("button", { cls: "mod-cta", text: "Add to mine" }).addEventListener("click", () => void go("merge"));
	}
	onClose() {
		this.contentEl.empty();
	}
}
