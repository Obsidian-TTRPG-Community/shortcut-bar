import { Modal, Notice, PluginSettingTab, Setting, setIcon } from "obsidian";
import { actionStatus, describeAction } from "../actions";
import { TTRPG_PACK } from "../presets/ttrpg";
import { deleteGroup, duplicateShortcut, grouped, importPack, isPack, moveGroup, removeShortcut, renameGroup, shiftShortcut, toPack } from "../store";
import type ShortcutBarPlugin from "../main";
import { askConfirm, askText } from "./dialogs";
import { renderIcon } from "./strip";

export class ShortcutSettingsTab extends PluginSettingTab {
	constructor(private plugin: ShortcutBarPlugin) {
		super(plugin.app, plugin);
	}

	display() {
		const el = this.containerEl;
		el.empty();
		const s = this.plugin.conf;
		const save = async () => {
			await this.plugin.saveAndRefresh();
			this.display();
		};

		/* ---------------- Packs ---------------- */
		new Setting(el).setName("Shortcut packs").setHeading();
		new Setting(el)
			.setName(`Load “${TTRPG_PACK.name}” pack`)
			.setDesc(`${TTRPG_PACK.shortcuts.length} TTRPG shortcuts: maps, callouts, statblocks, encounters, rollable tables, weather. Adds to what you have; skips ones you already have.`)
			.addButton((b) =>
				b.setButtonText("Load pack").setCta().onClick(async () => {
					const n = importPack(s, TTRPG_PACK, "merge");
					new Notice(n ? `Added ${n} shortcuts.` : "You already have all of them.");
					await save();
				}),
			);
		new Setting(el)
			.setName("Share your shortcuts")
			.setDesc("Export saves a .json pack in your vault and copies it to the clipboard. Import accepts a pasted pack.")
			.addButton((b) =>
				b.setButtonText("Export").onClick(async () => {
					const json = JSON.stringify(toPack(s, "My shortcuts"), null, 2);
					const path = `shortcut-pack-${new Date().toISOString().slice(0, 10)}.json`;
					await this.app.vault.adapter.write(path, json);
					await navigator.clipboard.writeText(json).catch(() => {});
					new Notice(`Exported to ${path} (also copied to clipboard)`);
				}),
			)
			.addButton((b) => b.setButtonText("Import…").onClick(() => new ImportModal(this.plugin, () => this.display()).open()));

		/* ---------------- Display ---------------- */
		new Setting(el).setName("Display").setHeading();
		new Setting(el)
			.setName("Show names under toolbar icons")
			.setDesc("Off: icons only (hover for the name). On: Word-style icon + label.")
			.addToggle((t) => t.setValue(s.toolbar.labels).onChange(async (v) => ((s.toolbar.labels = v), await this.plugin.saveAndRefresh())));
		new Setting(el)
			.setName("Right-click menu title")
			.addText((t) => t.setValue(s.menu.title).onChange(async (v) => ((s.menu.title = v || "Shortcuts"), await this.plugin.saveSettings())));
		new Setting(el)
			.setName("Sidebar")
			.setDesc("Open the shortcut panel in the right sidebar.")
			.addButton((b) => b.setButtonText("Open sidebar").onClick(() => void this.plugin.openSidebar()));

		/* ---------------- Shortcuts by group ---------------- */
		new Setting(el)
			.setName("Shortcuts")
			.setDesc("Arrows reorder a shortcut within its group; edit a shortcut to move it to another group. The icons toggle where each one appears.")
			.setHeading()
			.addButton((b) => b.setButtonText("+ New shortcut").setCta().onClick(() => this.plugin.openEditor()));

		const groups = grouped(s);
		if (!groups.length) el.createEl("p", { cls: "setting-item-description", text: "No shortcuts yet. Add one, or load a pack above." });

		groups.forEach(({ group, items }, gi) => {
			const head = new Setting(el).setClass("sb-settings-group");
			head.nameEl.createSpan({ cls: "sb-settings-group-name", text: group });
			head.nameEl.createSpan({ cls: "sb-settings-count", text: ` · ${items.length}` });
			head
				.addExtraButton((b) => b.setIcon("arrow-up").setTooltip("Move group earlier").setDisabled(gi === 0).onClick(async () => (moveGroup(s, group, -1), await save())))
				.addExtraButton((b) =>
					b.setIcon("arrow-down").setTooltip("Move group later").setDisabled(gi === groups.length - 1).onClick(async () => (moveGroup(s, group, 1), await save())),
				)
				.addExtraButton((b) =>
					b.setIcon("pencil").setTooltip("Rename group").onClick(async () => {
						const to = await askText(this.app, "Rename group", group, "Rename");
						if (!to?.trim() || to.trim() === group) return;
						renameGroup(s, group, to.trim());
						await save();
					}),
				)
				.addExtraButton((b) =>
					b.setIcon("trash-2").setTooltip("Delete group (its shortcuts move to another group)").onClick(async () => {
						const ok = await askConfirm(this.app, "Delete group", `Delete group “${group}”? Its ${items.length} shortcuts will move to another group.`, "Delete", true);
						if (!ok) return;
						deleteGroup(s, group);
						await save();
					}),
				);

			items.forEach((sc, si) => {
				const st = actionStatus(this.app, sc.action);
				const row = new Setting(el).setClass("sb-settings-item");
				const icon = row.nameEl.createSpan("sb-settings-icon");
				renderIcon(icon, sc.icon);
				row.nameEl.appendText(sc.name);
				row.setDesc(st.ok ? describeAction(this.app, sc.action) : `⚠ ${st.reason}`);
				if (!st.ok) row.descEl.addClass("sb-warn");
				const places = row.controlEl.createDiv("sb-places");
				for (const [k, label, ic] of [
					["toolbar", "Note toolbar", "panel-top"],
					["menu", "Right-click menu", "mouse-pointer-click"],
					["sidebar", "Sidebar", "panel-right"],
				] as const) {
					const p = places.createEl("button", { cls: `clickable-icon sb-place-toggle${sc.places[k] ? " is-on" : ""}`, attr: { "aria-label": `${label}: ${sc.places[k] ? "shown" : "hidden"}` } });
					setIcon(p, ic);
					p.addEventListener("click", () => {
						sc.places[k] = !sc.places[k];
						void save();
					});
				}
				row
					.addExtraButton((b) => b.setIcon("chevron-up").setTooltip("Move up").setDisabled(si === 0).onClick(async () => (shiftShortcut(s, sc.id, -1), await save())))
					.addExtraButton((b) =>
						b.setIcon("chevron-down").setTooltip("Move down").setDisabled(si === items.length - 1).onClick(async () => (shiftShortcut(s, sc.id, 1), await save())),
					)
					.addExtraButton((b) => b.setIcon("pencil").setTooltip("Edit").onClick(() => this.plugin.openEditor(sc)))
					.addExtraButton((b) => b.setIcon("copy").setTooltip("Duplicate").onClick(async () => (duplicateShortcut(s, sc.id), await save())))
					.addExtraButton((b) => b.setIcon("trash-2").setTooltip("Delete").onClick(async () => (removeShortcut(s, sc.id), await save())));
			});
		});
	}
}

class ImportModal extends Modal {
	constructor(private plugin: ShortcutBarPlugin, private done: () => void) {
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
				this.done();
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
