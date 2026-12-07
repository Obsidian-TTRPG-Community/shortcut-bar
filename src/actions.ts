import { MarkdownView, Notice, TFile, type App, type WorkspaceLeaf } from "obsidian";
import { commandRegistry, communityPlugins, corePlugins, templater } from "./internals";
import type { Shortcut, ShortcutAction } from "./types";

const plugins = communityPlugins;
const internal = corePlugins;
const commands = commandRegistry;

export interface ActionStatus {
	ok: boolean;
	/** Why it can't run, in plain words, e.g. "Needs the Fantasy Statblocks plugin" */
	reason?: string;
}

/** Human name of the plugin that owns a command id ("zoom-map:insert-new-map" → "TTRPG Tools - Maps"). */
export function commandOwner(app: App, id: string): { pluginId: string; name: string } | null {
	const pluginId = id.includes(":") ? id.split(":")[0] : "";
	if (!pluginId) return null;
	const manifest = plugins(app)?.manifests?.[pluginId];
	if (manifest) return { pluginId, name: manifest.name };
	const core = internal(app)?.plugins?.[pluginId];
	if (core) return { pluginId, name: core.instance?.name ?? pluginId };
	return { pluginId, name: pluginId };
}

export function commandName(app: App, id: string): string | undefined {
	return commands(app)?.commands?.[id]?.name ?? commands(app)?.editorCommands?.[id]?.name;
}

/** Can this action run right now? Used to grey out buttons with an explanation. */
export function actionStatus(app: App, a: ShortcutAction): ActionStatus {
	if (a.type === "command") {
		if (commandName(app, a.id)) return { ok: true };
		const owner = commandOwner(app, a.id);
		if (owner && plugins(app)?.manifests?.[owner.pluginId] && !plugins(app)?.enabledPlugins?.has(owner.pluginId))
			return { ok: false, reason: `Turn on the “${owner.name}” plugin to use this` };
		if (owner && !plugins(app)?.manifests?.[owner.pluginId] && !internal(app)?.plugins?.[owner.pluginId])
			return { ok: false, reason: `Needs the “${owner.pluginId}” plugin, which isn't installed` };
		return { ok: false, reason: `Command not found: ${a.id}` };
	}
	const file = app.vault.getAbstractFileByPath(a.path);
	if (!(file instanceof TFile)) return { ok: false, reason: `Template not found: ${a.path}` };
	if (a.type === "templater") {
		if (!plugins(app)?.enabledPlugins?.has("templater-obsidian")) return { ok: false, reason: "Needs the Templater plugin" };
		return { ok: true };
	}
	if (!internal(app)?.getPluginById?.("templates")?.enabled) return { ok: false, reason: "Turn on the core Templates plugin to use this" };
	return { ok: true };
}

/**
 * Remembers the last note editor that had focus, so a click in the sidebar
 * (which takes focus away from the note) still inserts into that note.
 */
export class EditorTracker {
	private last?: WorkspaceLeaf;
	constructor(private app: App) {}

	update(leaf: WorkspaceLeaf | null) {
		if (leaf?.view instanceof MarkdownView) this.last = leaf;
	}

	/** Focus the note to act on; returns false if there's none open. */
	focus(preferred?: WorkspaceLeaf): boolean {
		const candidates = [preferred, this.app.workspace.getActiveViewOfType(MarkdownView)?.leaf, this.last];
		const leaf = candidates.find((l) => l && l.view instanceof MarkdownView && (l as unknown as { parent?: unknown }).parent);
		if (!leaf) return false;
		this.app.workspace.setActiveLeaf(leaf, { focus: true });
		const view = leaf.view as MarkdownView;
		if (view.getMode() === "source") view.editor.focus();
		return true;
	}

	get leaf() {
		return this.last;
	}
}

export async function runShortcut(app: App, sc: Shortcut, tracker: EditorTracker, preferredLeaf?: WorkspaceLeaf) {
	const status = actionStatus(app, sc.action);
	if (!status.ok) {
		new Notice(`${sc.name}: ${status.reason}`);
		return;
	}
	const a = sc.action;
	try {
		if (a.type === "command") {
			// Editor commands need a focused note; global ones (open a view, etc.) don't care.
			tracker.focus(preferredLeaf);
			commands(app)?.executeCommandById?.(a.id);
			return;
		}
		if (!tracker.focus(preferredLeaf)) {
			new Notice(`${sc.name}: open a note to insert into first.`);
			return;
		}
		const view = app.workspace.getActiveViewOfType(MarkdownView);
		if (view && view.getMode() !== "source") {
			// Templates insert at the cursor, which only exists in editing view.
			await view.setState({ ...view.getState(), mode: "source" }, { history: false });
			view.editor.focus();
		}
		const file = app.vault.getAbstractFileByPath(a.path);
		if (!(file instanceof TFile)) throw new Error(`Template not found: ${a.path}`);
		if (a.type === "templater") {
			const run = templater(app)?.templater;
			if (!run) throw new Error("Templater isn't ready");
			await run.append_template_to_active_file(file);
		} else {
			const core = internal(app)?.getPluginById?.("templates")?.instance;
			if (!core?.insertTemplate) throw new Error("The core Templates plugin isn't ready");
			await core.insertTemplate(file);
		}
	} catch (err) {
		console.error("[Shortcut Bar]", err);
		new Notice(`${sc.name} failed: ${err instanceof Error ? err.message : String(err)}`);
	}
}

/** Describe an action for tooltips and lists. */
export function describeAction(app: App, a: ShortcutAction): string {
	if (a.type === "command") {
		const owner = commandOwner(app, a.id);
		return `Command: ${commandName(app, a.id) ?? a.id}${owner && !commandName(app, a.id) ? ` (${owner.name})` : ""}`;
	}
	const name = a.path.split("/").pop()?.replace(/\.md$/, "");
	return `${a.type === "templater" ? "Templater" : "Template"}: ${name}`;
}
