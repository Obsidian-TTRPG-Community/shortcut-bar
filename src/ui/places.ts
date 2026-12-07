import { ItemView, MarkdownView, type Editor, type MarkdownFileInfo, type Menu, type WorkspaceLeaf } from "obsidian";
import { actionStatus, runShortcut } from "../actions";
import { grouped } from "../store";
import type ShortcutBarPlugin from "../main";
import { renderStrip } from "./strip";

/* ============================ Note toolbar ============================ */

const TOOLBAR_CLS = "sb-toolbar";

/** Puts a Word-style toolbar at the top of every open note and keeps it current. */
export class ToolbarManager {
	constructor(private plugin: ShortcutBarPlugin) {}

	private hasItems() {
		return this.plugin.conf.shortcuts.some((x) => x.places.toolbar);
	}

	/** Add/refresh the toolbar in every markdown view. */
	refreshAll() {
		this.plugin.app.workspace.getLeavesOfType("markdown").forEach((leaf) => this.refresh(leaf));
	}

	refresh(leaf: WorkspaceLeaf) {
		const view = leaf.view;
		if (!(view instanceof MarkdownView)) return;
		const container = view.containerEl;
		let bar = container.querySelector<HTMLElement>(`:scope > .${TOOLBAR_CLS}`);
		if (!this.hasItems()) {
			bar?.remove();
			return;
		}
		if (!bar) {
			bar = createDiv({ cls: TOOLBAR_CLS });
			const header = container.querySelector(":scope > .view-header");
			if (header) header.insertAdjacentElement("afterend", bar);
			else container.prepend(bar);
		}
		bar.empty();
		const strip = bar.createDiv("sb-strip");
		renderStrip(strip, this.plugin, "toolbar", leaf);
	}

	removeAll() {
		// Covers popout windows too: each leaf's toolbar lives inside its own view.
		this.plugin.app.workspace.iterateAllLeaves((leaf) => {
			leaf.view.containerEl.querySelectorAll(`.${TOOLBAR_CLS}`).forEach((el) => el.remove());
		});
	}
}

/* ============================== Sidebar ============================== */

export const SIDEBAR_VIEW = "shortcut-bar-sidebar";

export class ShortcutSidebar extends ItemView {
	constructor(leaf: WorkspaceLeaf, private plugin: ShortcutBarPlugin) {
		super(leaf);
	}
	getViewType() {
		return SIDEBAR_VIEW;
	}
	getDisplayText() {
		return "Shortcuts";
	}
	getIcon() {
		return "layout-grid";
	}
	async onOpen() {
		this.render();
	}
	render() {
		const root = this.contentEl;
		root.empty();
		root.addClass("sb-sidebar");
		const head = root.createDiv("sb-sidebar-head");
		head.createEl("strong", { text: "Shortcuts" });
		const strip = root.createDiv("sb-strip");
		renderStrip(strip, this.plugin, "sidebar");
		if (!this.plugin.conf.shortcuts.some((x) => x.places.sidebar)) {
			root.createEl("p", { cls: "sb-empty", text: "No shortcuts here yet. Add them, or load a pack, in Settings → Shortcut Bar." });
			const open = root.createEl("button", { text: "Open settings" });
			open.addEventListener("click", () => this.plugin.openSettings());
		}
	}
}

/* ========================= Right-click menu ========================= */

/** Adds "Shortcuts ›" (with a sub-menu per group) to the note's right-click menu. */
export function addEditorMenu(plugin: ShortcutBarPlugin, menu: Menu, _editor: Editor, info: MarkdownView | MarkdownFileInfo) {
	const groups = grouped(plugin.conf, "menu");
	if (!groups.length) return;
	const leaf = info instanceof MarkdownView ? info.leaf : undefined;

	menu.addItem((item) => {
		item.setTitle(plugin.conf.menu.title).setIcon("layout-grid").setSection("insert");
		// setSubmenu exists at runtime but isn't in the public typings.
		const sub: Menu = (item as unknown as { setSubmenu(): Menu }).setSubmenu();
		const addItems = (target: Menu, items: typeof groups[number]["items"]) => {
			for (const sc of items) {
				const status = actionStatus(plugin.app, sc.action);
				target.addItem((i) => {
					i.setTitle(status.ok ? sc.name : `${sc.name} — unavailable`)
						.setIcon(/^[a-z0-9-]+$/.test(sc.icon) ? sc.icon : "square")
						.setDisabled(!status.ok)
						.onClick(() => void runShortcut(plugin.app, sc, plugin.tracker, leaf));
				});
			}
		};
		// One group → flat list; several → a sub-menu per group.
		if (groups.length === 1) addItems(sub, groups[0].items);
		else
			for (const g of groups)
				sub.addItem((gi) => {
					gi.setTitle(g.group).setIcon("folder");
					addItems((gi as unknown as { setSubmenu(): Menu }).setSubmenu(), g.items);
				});
		sub.addSeparator();
		sub.addItem((i) => i.setTitle("Edit shortcuts…").setIcon("settings").onClick(() => plugin.openSettings()));
	});
}
