/**
 * Pure operations on the shortcut list. No Obsidian imports, so they're unit-tested directly.
 */
import type { Places, Settings, Shortcut, ShortcutPack } from "./types";

export const UNGROUPED = "Shortcuts";

export const newId = () => Math.random().toString(36).slice(2, 10);

export type PlaceKey = keyof Places;

/** Groups in display order, with the shortcuts in each (optionally only those shown in a place). */
export function grouped(s: Settings, place?: PlaceKey): { group: string; items: Shortcut[] }[] {
	const order = [...s.groups];
	for (const sc of s.shortcuts) if (!order.includes(sc.group || UNGROUPED)) order.push(sc.group || UNGROUPED);
	return order
		.map((group) => ({
			group,
			items: s.shortcuts.filter((sc) => (sc.group || UNGROUPED) === group && (!place || sc.places[place])),
		}))
		.filter((g) => g.items.length || !place);
}

export function addShortcut(s: Settings, sc: Omit<Shortcut, "id"> & { id?: string }): Shortcut {
	const full: Shortcut = { ...sc, places: { ...sc.places }, id: sc.id ?? newId(), group: sc.group || UNGROUPED };
	if (!s.groups.includes(full.group)) s.groups.push(full.group);
	// Append after the last shortcut of the same group so groups stay together.
	const lastIdx = s.shortcuts.map((x) => x.group).lastIndexOf(full.group);
	s.shortcuts.splice(lastIdx === -1 ? s.shortcuts.length : lastIdx + 1, 0, full);
	return full;
}

export function removeShortcut(s: Settings, id: string) {
	s.shortcuts = s.shortcuts.filter((x) => x.id !== id);
}

export function duplicateShortcut(s: Settings, id: string): Shortcut | undefined {
	const src = s.shortcuts.find((x) => x.id === id);
	if (!src) return;
	const copy: Shortcut = { ...structuredClone(src), id: newId(), name: `${src.name} (copy)` };
	s.shortcuts.splice(s.shortcuts.indexOf(src) + 1, 0, copy);
	return copy;
}

/**
 * Move a shortcut to `group`, before the shortcut `beforeId` (or to the end of the group).
 * This is what drag-and-drop calls.
 */
export function moveShortcut(s: Settings, id: string, group: string, beforeId?: string) {
	const sc = s.shortcuts.find((x) => x.id === id);
	if (!sc || id === beforeId) return;
	s.shortcuts.splice(s.shortcuts.indexOf(sc), 1);
	sc.group = group;
	if (!s.groups.includes(group)) s.groups.push(group);
	const before = beforeId ? s.shortcuts.findIndex((x) => x.id === beforeId) : -1;
	if (before !== -1) s.shortcuts.splice(before, 0, sc);
	else {
		const last = s.shortcuts.map((x) => x.group).lastIndexOf(group);
		s.shortcuts.splice(last === -1 ? s.shortcuts.length : last + 1, 0, sc);
	}
}

/** Move a shortcut up/down within its group (Settings arrows). */
export function shiftShortcut(s: Settings, id: string, delta: -1 | 1) {
	const sc = s.shortcuts.find((x) => x.id === id);
	if (!sc) return;
	const same = s.shortcuts.filter((x) => (x.group || UNGROUPED) === (sc.group || UNGROUPED));
	const j = same.indexOf(sc) + delta;
	if (j < 0 || j >= same.length) return;
	const a = s.shortcuts.indexOf(sc);
	const b = s.shortcuts.indexOf(same[j]);
	[s.shortcuts[a], s.shortcuts[b]] = [s.shortcuts[b], s.shortcuts[a]];
}

/** Move a whole group left/right in display order. */
export function moveGroup(s: Settings, group: string, delta: -1 | 1) {
	const order = grouped(s).map((g) => g.group);
	const i = order.indexOf(group);
	const j = i + delta;
	if (i === -1 || j < 0 || j >= order.length) return;
	[order[i], order[j]] = [order[j], order[i]];
	s.groups = order;
}

export function renameGroup(s: Settings, from: string, to: string) {
	to = to.trim();
	if (!to || from === to) return;
	for (const sc of s.shortcuts) if (sc.group === from) sc.group = to;
	if (s.groups.includes(to)) s.groups = s.groups.filter((g) => g !== from);
	else s.groups = s.groups.map((g) => (g === from ? to : g));
}

/** Delete a group: its shortcuts move to the first remaining group (or "Shortcuts"). */
export function deleteGroup(s: Settings, group: string) {
	s.groups = s.groups.filter((g) => g !== group);
	const fallback = s.groups[0] ?? UNGROUPED;
	if (!s.groups.includes(fallback)) s.groups.push(fallback);
	for (const sc of s.shortcuts) if (sc.group === group) sc.group = fallback;
}

/* ------------------------------ Packs ------------------------------ */

export function toPack(s: Settings, name: string): ShortcutPack {
	return {
		kind: "shortcut-bar-pack",
		name,
		groups: grouped(s).map((g) => g.group),
		shortcuts: s.shortcuts.map(({ id: _id, ...rest }) => rest),
	};
}

export function isPack(x: unknown): x is ShortcutPack {
	const p = x as ShortcutPack;
	return !!p && p.kind === "shortcut-bar-pack" && Array.isArray(p.shortcuts) && p.shortcuts.every((sc) => sc && sc.name && sc.action);
}

/**
 * Add a pack's shortcuts. Shortcuts with the same name and action as an existing one
 * are skipped, so importing twice doesn't duplicate. Returns how many were added.
 */
export function importPack(s: Settings, pack: ShortcutPack, mode: "merge" | "replace"): number {
	if (mode === "replace") {
		s.shortcuts = [];
		s.groups = [];
	}
	const key = (sc: Pick<Shortcut, "name" | "action">) => `${sc.name}|${JSON.stringify(sc.action)}`;
	const have = new Set(s.shortcuts.map(key));
	for (const g of pack.groups) if (!s.groups.includes(g)) s.groups.push(g);
	let added = 0;
	for (const sc of pack.shortcuts) {
		if (have.has(key(sc))) continue;
		addShortcut(s, { ...structuredClone(sc), places: { toolbar: true, menu: true, sidebar: true, ...(sc.places as Partial<Places>) } });
		added++;
	}
	return added;
}

/** Fill in anything missing from stored data (older versions, hand-edited JSON). */
export function normalize(raw: Partial<Settings> | null | undefined, defaults: Settings): Settings {
	const s: Settings = { ...structuredClone(defaults), ...(raw ?? {}) };
	s.toolbar = { ...defaults.toolbar, ...(raw?.toolbar ?? {}) };
	s.menu = { ...defaults.menu, ...(raw?.menu ?? {}) };
	// 0.1.0 dev builds defaulted to "Insert", which sits right next to Obsidian's own Insert submenu.
	if (s.menu.title === "Insert") s.menu.title = defaults.menu.title;
	s.shortcuts = (s.shortcuts ?? [])
		.filter((x) => x && x.action)
		.map((x) => ({ ...x, id: x.id || newId(), group: x.group || UNGROUPED, places: { toolbar: true, menu: true, sidebar: true, ...((x.places ?? {}) as Partial<Places>) } }));
	s.groups = [...new Set([...(s.groups ?? []), ...s.shortcuts.map((x) => x.group)])];
	return s;
}

/** Move the shortcut at index `from` to index `to` within one group (drag-to-reorder in Settings). */
export function reorderInGroup(s: Settings, group: string, from: number, to: number) {
	const items = grouped(s).find((g) => g.group === group)?.items;
	if (!items || from === to || from < 0 || from >= items.length || to < 0 || to >= items.length) return;
	const order = items.slice();
	const [moved] = order.splice(from, 1);
	order.splice(to, 0, moved);
	moveShortcut(s, moved.id, moved.group, order[to + 1]?.id);
}
