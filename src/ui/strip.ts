import { getIconIds, setIcon, setTooltip, type WorkspaceLeaf } from "obsidian";
import { actionStatus, describeAction, runShortcut } from "../actions";
import { grouped } from "../store";
import type ShortcutBarPlugin from "../main";

let iconIds: Set<string> | undefined;

/** Render a Lucide icon, or the text itself if it's an emoji / not an icon id. */
export function renderIcon(el: HTMLElement, icon: string) {
	iconIds ??= new Set(getIconIds());
	const id = icon?.trim() || "square";
	if (iconIds.has(id) || iconIds.has(`lucide-${id}`)) setIcon(el, id);
	else el.setText(id);
}

/**
 * A strip of grouped buttons for the note toolbar (row) or the sidebar (grid).
 * Buttons only run shortcuts; all changes are made in Settings → Shortcut Bar.
 */
export function renderStrip(el: HTMLElement, plugin: ShortcutBarPlugin, place: "toolbar" | "sidebar", leaf?: WorkspaceLeaf) {
	const s = plugin.conf;
	for (const { group, items } of grouped(s, place)) {
		const g = el.createDiv({ cls: "sb-group", attr: { "data-group": group } });
		if (place === "sidebar") g.createDiv({ cls: "sb-group-title", text: group });
		const row = g.createDiv("sb-group-buttons");

		for (const sc of items) {
			const status = actionStatus(plugin.app, sc.action);
			const b = row.createEl("button", {
				cls: `sb-btn clickable-icon${status.ok ? "" : " is-unavailable"}`,
				attr: { "aria-label": sc.name, "data-id": sc.id },
			});
			renderIcon(b.createSpan("sb-btn-icon"), sc.icon);
			if (place === "sidebar" || s.toolbar.labels) b.createSpan({ cls: "sb-btn-label", text: sc.name });
			setTooltip(b, status.ok ? `${sc.name}\n${describeAction(plugin.app, sc.action)}` : `${sc.name}\n⚠ ${status.reason}`, {
				placement: place === "toolbar" ? "bottom" : "left",
			});
			b.addEventListener("click", (evt) => {
				evt.preventDefault();
				void runShortcut(plugin.app, sc, plugin.tracker, leaf);
			});
		}
	}
}
