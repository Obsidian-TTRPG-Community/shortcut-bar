import { getIconIds, Menu, setIcon, setTooltip, type WorkspaceLeaf } from "obsidian";
import { actionStatus, describeAction, runShortcut } from "../actions";
import { grouped, moveShortcut, removeShortcut, duplicateShortcut, type PlaceKey } from "../store";
import type { Shortcut } from "../types";
import type ShortcutBarPlugin from "../main";

let iconIds: Set<string> | undefined;

/** Render a Lucide icon, or the text itself if it's an emoji / not an icon id. */
export function renderIcon(el: HTMLElement, icon: string) {
	iconIds ??= new Set(getIconIds());
	const id = icon?.trim() || "square";
	if (iconIds.has(id) || iconIds.has(`lucide-${id}`)) setIcon(el, id);
	else el.setText(id);
}

const PLACE_NAMES: Record<PlaceKey, string> = { toolbar: "note toolbar", menu: "right-click menu", sidebar: "sidebar" };

/** Right-click menu on a button. */
export function buttonContextMenu(plugin: ShortcutBarPlugin, sc: Shortcut, place: PlaceKey, evt: MouseEvent) {
	const m = new Menu();
	m.addItem((i) => i.setTitle("Edit…").setIcon("pencil").onClick(() => plugin.openEditor(sc)));
	m.addItem((i) =>
		i.setTitle("Duplicate").setIcon("copy").onClick(async () => {
			duplicateShortcut(plugin.conf, sc.id);
			await plugin.saveAndRefresh();
		}),
	);
	m.addItem((i) =>
		i.setTitle(`Hide from ${PLACE_NAMES[place]}`).setIcon("eye-off").onClick(async () => {
			sc.places[place] = false;
			await plugin.saveAndRefresh();
		}),
	);
	m.addSeparator();
	m.addItem((i) =>
		i.setTitle("Delete shortcut").setIcon("trash-2").setWarning(true).onClick(async () => {
			removeShortcut(plugin.conf, sc.id);
			await plugin.saveAndRefresh();
		}),
	);
	m.showAtMouseEvent(evt);
}

const DRAG_TYPE = "application/x-shortcut-bar-id";

/**
 * A strip of grouped buttons. Used by the note toolbar (row) and the sidebar (grid).
 * In edit mode buttons can be dragged between positions and groups, hidden with ×,
 * and each group gets a + to add a shortcut to it.
 */
export function renderStrip(el: HTMLElement, plugin: ShortcutBarPlugin, place: "toolbar" | "sidebar", leaf?: WorkspaceLeaf) {
	const s = plugin.conf;
	const editing = plugin.editMode;
	const groups = editing ? grouped(s).map((g) => ({ ...g, items: g.items.filter((x) => x.places[place]) })) : grouped(s, place);

	el.toggleClass("sb-editing", editing);
	for (const { group, items } of groups) {
		const g = el.createDiv({ cls: "sb-group", attr: { "data-group": group } });
		if (place === "sidebar" || editing) g.createDiv({ cls: "sb-group-title", text: group });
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
				if (editing) plugin.openEditor(sc);
				else runShortcut(plugin.app, sc, plugin.tracker, leaf);
			});
			b.addEventListener("contextmenu", (evt) => {
				evt.preventDefault();
				buttonContextMenu(plugin, sc, place, evt);
			});

			if (editing) {
				b.draggable = true;
				b.addEventListener("dragstart", (e) => {
					e.dataTransfer?.setData(DRAG_TYPE, sc.id);
					e.dataTransfer!.effectAllowed = "move";
					b.addClass("is-dragging");
				});
				b.addEventListener("dragend", () => b.removeClass("is-dragging"));
				b.addEventListener("dragover", (e) => {
					e.preventDefault();
					b.addClass("is-drop-target");
				});
				b.addEventListener("dragleave", () => b.removeClass("is-drop-target"));
				b.addEventListener("drop", async (e) => {
					e.preventDefault();
					e.stopPropagation();
					const id = e.dataTransfer?.getData(DRAG_TYPE);
					if (!id) return;
					moveShortcut(s, id, group, sc.id);
					s.shortcuts.find((x) => x.id === id)!.places[place] = true;
					await plugin.saveAndRefresh();
				});
				const x = b.createSpan({ cls: "sb-btn-remove", attr: { "aria-label": `Hide from ${PLACE_NAMES[place]}` } });
				setIcon(x, "x");
				x.addEventListener("click", async (e) => {
					e.stopPropagation();
					sc.places[place] = false;
					await plugin.saveAndRefresh();
				});
			}
		}

		if (editing) {
			// Dropping on the group's empty space moves to the end of that group.
			g.addEventListener("dragover", (e) => {
				e.preventDefault();
				g.addClass("is-drop-target");
			});
			g.addEventListener("dragleave", (e) => {
				if (!g.contains(e.relatedTarget as Node)) g.removeClass("is-drop-target");
			});
			g.addEventListener("drop", async (e) => {
				e.preventDefault();
				g.removeClass("is-drop-target");
				const id = e.dataTransfer?.getData(DRAG_TYPE);
				if (!id) return;
				moveShortcut(s, id, group);
				s.shortcuts.find((x) => x.id === id)!.places[place] = true;
				await plugin.saveAndRefresh();
			});
			const add = row.createEl("button", { cls: "sb-btn sb-add clickable-icon", attr: { "aria-label": `Add to ${group}` } });
			setIcon(add, "plus");
			add.addEventListener("click", () => plugin.openEditor(undefined, { group, places: { toolbar: place === "toolbar", menu: true, sidebar: place === "sidebar" } }));
		}
	}

	// Shortcuts that exist but are hidden here — offered back in edit mode.
	if (editing) {
		const hidden = s.shortcuts.filter((x) => !x.places[place]);
		if (hidden.length) {
			const h = el.createDiv("sb-hidden");
			h.createSpan({ cls: "sb-hidden-label", text: "Hidden here:" });
			for (const sc of hidden) {
				const chip = h.createEl("button", { cls: "sb-chip", attr: { "aria-label": `Show “${sc.name}” in the ${PLACE_NAMES[place]}` } });
				renderIcon(chip.createSpan("sb-btn-icon"), sc.icon);
				chip.createSpan({ text: sc.name });
				chip.draggable = true;
				chip.addEventListener("dragstart", (e) => e.dataTransfer?.setData(DRAG_TYPE, sc.id));
				chip.addEventListener("click", async () => {
					sc.places[place] = true;
					await plugin.saveAndRefresh();
				});
			}
		}
	}
}

/** The pencil / done toggle and + shown at the end of a strip. */
export function renderStripControls(el: HTMLElement, plugin: ShortcutBarPlugin, place: "toolbar" | "sidebar") {
	const c = el.createDiv("sb-controls");
	if (plugin.editMode) {
		const add = c.createEl("button", { cls: "sb-control mod-cta", text: "+ New shortcut" });
		add.addEventListener("click", () =>
			plugin.openEditor(undefined, { places: { toolbar: place === "toolbar", menu: true, sidebar: place === "sidebar" } }),
		);
	}
	const t = c.createEl("button", {
		cls: `sb-control clickable-icon${plugin.editMode ? " is-active" : ""}`,
		attr: { "aria-label": plugin.editMode ? "Done editing" : "Edit shortcuts" },
	});
	if (plugin.editMode) t.setText("Done");
	else setIcon(t, "pencil");
	t.addEventListener("click", () => plugin.toggleEditMode());
}
