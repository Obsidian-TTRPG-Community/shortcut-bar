import { FuzzySuggestModal, getIconIds, Modal, Setting, TFile, type App, type Command, type FuzzyMatch } from "obsidian";
import { actionStatus, commandName, describeAction } from "../actions";
import { addShortcut, grouped } from "../store";
import type { Places, Shortcut, ShortcutAction } from "../types";
import type ShortcutBarPlugin from "../main";
import { commandRegistry, corePlugins, templater } from "../internals";
import { askText } from "./dialogs";
import { renderIcon } from "./strip";

/* ----------------------------- Pickers ----------------------------- */

class CommandPicker extends FuzzySuggestModal<Command> {
	constructor(app: App, private pick: (c: Command) => void) {
		super(app);
		this.setPlaceholder("Find a command from any plugin… (e.g. “insert map”)");
	}
	getItems(): Command[] {
		return commandRegistry(this.app)?.listCommands?.() ?? [];
	}
	getItemText(c: Command) {
		return c.name;
	}
	renderSuggestion(m: FuzzyMatch<Command>, el: HTMLElement) {
		const row = el.createDiv("sb-suggest");
		const icon = row.createSpan("sb-suggest-icon");
		if (m.item.icon) renderIcon(icon, m.item.icon);
		row.createSpan({ text: m.item.name });
		row.createSpan({ cls: "sb-suggest-meta", text: m.item.id });
	}
	onChooseItem(c: Command) {
		this.pick(c);
	}
}

function templateFolders(app: App): string[] {
	const out: string[] = [];
	const tpl = templater(app)?.settings?.templates_folder;
	if (tpl) out.push(tpl);
	const core = corePlugins(app)?.getPluginById?.("templates")?.instance?.options?.folder;
	if (core) out.push(core);
	return out.map((f) => f.replace(/^\/|\/$/g, ""));
}

class TemplatePicker extends FuzzySuggestModal<TFile> {
	constructor(app: App, private pick: (f: TFile) => void) {
		super(app);
		this.setPlaceholder("Find a template…");
	}
	getItems(): TFile[] {
		const folders = templateFolders(this.app);
		const all = this.app.vault.getMarkdownFiles();
		const inTemplates = all.filter((f) => folders.some((d) => f.path.startsWith(d + "/")));
		return inTemplates.length ? inTemplates : all;
	}
	getItemText(f: TFile) {
		return f.path.replace(/\.md$/, "");
	}
	renderSuggestion(m: FuzzyMatch<TFile>, el: HTMLElement) {
		el.createDiv({ text: m.item.basename });
		el.createDiv({ cls: "sb-suggest-meta", text: m.item.parent?.path ?? "" });
	}
	onChooseItem(f: TFile) {
		this.pick(f);
	}
}

class IconPicker extends FuzzySuggestModal<string> {
	constructor(app: App, private pick: (id: string) => void) {
		super(app);
		this.setPlaceholder("Find an icon… (map, sword, dice, skull, book…)");
	}
	getItems() {
		return getIconIds().map((i) => i.replace(/^lucide-/, ""));
	}
	getItemText(i: string) {
		return i;
	}
	renderSuggestion(m: FuzzyMatch<string>, el: HTMLElement) {
		const row = el.createDiv("sb-suggest");
		renderIcon(row.createSpan("sb-suggest-icon"), m.item);
		row.createSpan({ text: m.item });
	}
	onChooseItem(i: string) {
		this.pick(i);
	}
}

/** Lucide icon to suggest for a command or template name. */
function guessIcon(name: string): string | undefined {
	const n = name.toLowerCase();
	const table: [RegExp, string][] = [
		[/map/, "map"],
		[/statblock|monster|creature/, "skull"],
		[/encounter|combat|initiative/, "swords"],
		[/dice|roll|random/, "dices"],
		[/table/, "table"],
		[/callout|call out/, "message-square"],
		[/weather/, "cloud-sun"],
		[/timeline/, "milestone"],
		[/npc|person|character/, "user"],
		[/item|treasure|loot/, "gem"],
		[/quest/, "scroll"],
		[/image|banner/, "image"],
		[/link/, "link"],
	];
	return table.find(([re]) => re.test(n))?.[1];
}

/* ------------------------------ Modal ------------------------------ */

export class ShortcutEditor extends Modal {
	private draft: Omit<Shortcut, "id"> & { id?: string };

	constructor(
		private plugin: ShortcutBarPlugin,
		existing?: Shortcut,
		defaults: Partial<Omit<Shortcut, "id" | "places">> & { places?: Partial<Places> } = {},
	) {
		super(plugin.app);
		this.draft = existing
			? structuredClone(existing)
			: {
					name: "",
					icon: "",
					action: { type: "command", id: "" },
					group: defaults.group ?? grouped(plugin.conf)[0]?.group ?? "Shortcuts",
					places: { toolbar: true, menu: true, sidebar: true, ...(defaults.places ?? {}) },
				};
	}

	onOpen() {
		this.setTitle(this.draft.id ? `Edit “${this.draft.name}”` : "New shortcut");
		this.render();
	}

	private setAction(a: ShortcutAction, suggestedName?: string, suggestedIcon?: string) {
		this.draft.action = a;
		if (!this.draft.name && suggestedName) this.draft.name = suggestedName;
		if (!this.draft.icon && suggestedIcon) this.draft.icon = suggestedIcon;
		this.render();
	}

	private render() {
		const { contentEl: el } = this;
		el.empty();
		el.addClass("sb-editor");
		const d = this.draft;
		const app = this.plugin.app;

		/* What it does */
		new Setting(el)
			.setName("What it does")
			.addDropdown((dd) =>
				dd
					.addOptions({ command: "Run a command (any plugin)", templater: "Insert a Templater template", "core-template": "Insert a core Templates template" })
					.setValue(d.action.type)
					.onChange((v) => {
						d.action = v === "command" ? { type: "command", id: "" } : { type: v as "templater" | "core-template", path: "" };
						this.render();
					}),
			);

		const a = d.action;
		const target = new Setting(el);
		if (a.type === "command") {
			target
				.setName("Command")
				.setDesc(a.id ? (commandName(app, a.id) ?? a.id) : "Pick from every command Obsidian and your plugins offer.")
				.addButton((b) =>
					b.setButtonText(a.id ? "Change…" : "Choose command…").setCta().onClick(() =>
						new CommandPicker(app, (c) => {
							// "Plugin name: Action" → "Action"
							const short = c.name.includes(": ") ? c.name.split(": ").slice(1).join(": ") : c.name;
							this.setAction({ type: "command", id: c.id }, short, c.icon?.replace(/^lucide-/, "") ?? guessIcon(c.name));
						}).open(),
					),
				);
		} else {
			target
				.setName("Template")
				.setDesc(a.path || "Pick a note to insert at the cursor.")
				.addButton((b) =>
					b.setButtonText(a.path ? "Change…" : "Choose template…").setCta().onClick(() =>
						new TemplatePicker(app, (f) => this.setAction({ type: a.type, path: f.path }, f.basename.replace(/^(Insert|Call Out -)\s*/i, ""), guessIcon(f.basename))).open(),
					),
				);
		}

		/* Look */
		new Setting(el).setName("Name").addText((t) => t.setValue(d.name).setPlaceholder("e.g. Insert Map").onChange((v) => (d.name = v)));

		const iconSetting = new Setting(el).setName("Icon").setDesc("A Lucide icon name or an emoji.");
		const preview = iconSetting.controlEl.createSpan("sb-icon-preview");
		renderIcon(preview, d.icon || "square");
		iconSetting.addText((t) =>
			t
				.setValue(d.icon)
				.setPlaceholder("map, 🐉 …")
				.onChange((v) => {
					d.icon = v.trim();
					preview.empty();
					renderIcon(preview, d.icon || "square");
				}),
		);
		iconSetting.addButton((b) => b.setButtonText("Browse…").onClick(() => new IconPicker(app, (i) => ((d.icon = i), this.render())).open()));

		/* Where */
		const groups = grouped(this.plugin.conf).map((g) => g.group);
		const groupSetting = new Setting(el).setName("Group");
		groupSetting.addDropdown((dd) => {
			for (const g of groups) dd.addOption(g, g);
			if (!groups.includes(d.group)) dd.addOption(d.group, d.group);
			dd.addOption("__new__", "+ New group…");
			dd.setValue(d.group).onChange((v) => {
				if (v !== "__new__") {
					d.group = v;
					this.render();
					return;
				}
				void askText(app, "New group", "", "Create").then((name) => {
					if (name?.trim()) d.group = name.trim();
					this.render();
				});
			});
		});

		const where = new Setting(el).setName("Show in");
		const chip = (key: keyof Places, label: string) => {
			const l = where.controlEl.createEl("label", { cls: "sb-place" });
			const c = l.createEl("input", { type: "checkbox" });
			c.checked = d.places[key];
			l.appendText(label);
			c.addEventListener("change", () => (d.places[key] = c.checked));
		};
		chip("toolbar", "Note toolbar");
		chip("menu", "Right-click menu");
		chip("sidebar", "Sidebar");

		/* Status + save */
		const ready = d.action.type === "command" ? !!d.action.id : !!d.action.path;
		if (ready) {
			const st = actionStatus(app, d.action);
			el.createDiv({ cls: `sb-status ${st.ok ? "is-ok" : "is-warn"}`, text: st.ok ? `✓ ${describeAction(app, d.action)}` : `⚠ ${st.reason}` });
		}
		const row = el.createDiv("modal-button-container");
		row.createEl("button", { text: "Cancel" }).addEventListener("click", () => this.close());
		const save = row.createEl("button", { cls: "mod-cta", text: d.id ? "Save" : "Add shortcut" });
		save.disabled = !ready;
		const commit = async () => {
			if (!d.name.trim()) d.name = describeAction(app, d.action);
			const s = this.plugin.conf;
			if (d.id) {
				const i = s.shortcuts.findIndex((x) => x.id === d.id);
				if (i !== -1) s.shortcuts[i] = d as Shortcut;
				if (!s.groups.includes(d.group)) s.groups.push(d.group);
			} else addShortcut(s, d);
			await this.plugin.saveAndRefresh();
			this.close();
		};
		save.addEventListener("click", () => void commit());
	}

	onClose() {
		this.contentEl.empty();
	}
}
