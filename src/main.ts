import { FuzzySuggestModal, Plugin, type WorkspaceLeaf } from "obsidian";
import { EditorTracker, runShortcut } from "./actions";
import { normalize } from "./store";
import { DEFAULT_SETTINGS, type Places, type Settings, type Shortcut } from "./types";
import { ShortcutEditor } from "./ui/editor-modal";
import { addEditorMenu, ShortcutSidebar, SIDEBAR_VIEW, ToolbarManager } from "./ui/places";
import { ShortcutSettingsTab } from "./ui/settings";
import { settingWindow } from "./internals";

export default class ShortcutBarPlugin extends Plugin {
	conf!: Settings;
	tracker!: EditorTracker;
	private toolbar!: ToolbarManager;
	private settingsTab!: ShortcutSettingsTab;

	async onload() {
		this.conf = normalize((await this.loadData()) as Partial<Settings> | null, DEFAULT_SETTINGS);
		this.tracker = new EditorTracker(this.app);
		this.toolbar = new ToolbarManager(this);

		this.registerView(SIDEBAR_VIEW, (leaf) => new ShortcutSidebar(leaf, this));
		this.settingsTab = new ShortcutSettingsTab(this);
		this.addSettingTab(this.settingsTab);

		// Places
		this.registerEvent(this.app.workspace.on("editor-menu", (menu, editor, info) => addEditorMenu(this, menu, editor, info)));
		this.registerEvent(
			this.app.workspace.on("active-leaf-change", (leaf) => {
				this.tracker.update(leaf);
				if (leaf) this.toolbar.refresh(leaf);
			}),
		);
		this.registerEvent(this.app.workspace.on("layout-change", () => this.toolbar.refreshAll()));
		// Buttons grey out / come back as plugins are toggled or templates appear.
		this.registerEvent(this.app.vault.on("create", () => this.refreshSoon()));
		this.registerEvent(this.app.vault.on("delete", () => this.refreshSoon()));
		this.registerEvent(this.app.vault.on("rename", () => this.refreshSoon()));

		this.app.workspace.onLayoutReady(() => {
			this.tracker.update(this.app.workspace.getMostRecentLeaf());
			this.toolbar.refreshAll();
		});

		// Commands
		this.addRibbonIcon("layout-grid", "Shortcut Bar", () => void this.openSidebar());
		this.addCommand({ id: "open-sidebar", name: "Open shortcuts sidebar", callback: () => void this.openSidebar() });
		this.addCommand({ id: "open-settings", name: "Edit shortcuts (open settings)", callback: () => this.openSettings() });
		this.addCommand({ id: "new-shortcut", name: "New shortcut…", callback: () => this.openEditor() });
		this.addCommand({ id: "run", name: "Run a shortcut…", callback: () => new RunPicker(this).open() });
	}

	onunload() {
		this.toolbar.removeAll();
	}

	/* ------------------------------------------------------------ */

	async saveSettings() {
		await this.saveData(this.conf);
	}

	async saveAndRefresh() {
		await this.saveSettings();
		this.refresh();
	}

	refresh() {
		this.toolbar.refreshAll();
		for (const leaf of this.app.workspace.getLeavesOfType(SIDEBAR_VIEW)) (leaf.view as ShortcutSidebar).render();
		// Settings is where all editing happens, so keep it current when the edit form saves.
		if (this.settingsTab.containerEl.isConnected) this.settingsTab.display();
	}

	private refreshTimer?: number;
	private refreshSoon() {
		window.clearTimeout(this.refreshTimer);
		this.refreshTimer = window.setTimeout(() => this.refresh(), 500);
	}

	openEditor(existing?: Shortcut, defaults?: { group?: string; places?: Partial<Places> }) {
		new ShortcutEditor(this, existing, defaults).open();
	}

	openSettings() {
		const setting = settingWindow(this.app);
		setting?.open();
		setting?.openTabById(this.manifest.id);
	}

	async openSidebar() {
		let leaf: WorkspaceLeaf | null | undefined = this.app.workspace.getLeavesOfType(SIDEBAR_VIEW)[0];
		if (!leaf) {
			leaf = this.app.workspace.getRightLeaf(false);
			await leaf?.setViewState({ type: SIDEBAR_VIEW, active: true });
		}
		if (leaf) await this.app.workspace.revealLeaf(leaf);
	}
}

/** "Run a shortcut…" — keyboard access to every shortcut. */
class RunPicker extends FuzzySuggestModal<Shortcut> {
	constructor(private plugin: ShortcutBarPlugin) {
		super(plugin.app);
		this.setPlaceholder("Run a shortcut…");
	}
	getItems() {
		return this.plugin.conf.shortcuts;
	}
	getItemText(sc: Shortcut) {
		return `${sc.group}: ${sc.name}`;
	}
	onChooseItem(sc: Shortcut) {
		void runShortcut(this.app, sc, this.plugin.tracker);
	}
}
