/** What a button does when clicked. */
export type ShortcutAction =
	| { type: "templater"; path: string }
	| { type: "core-template"; path: string }
	| { type: "command"; id: string };

export interface Places {
	/** Word-style bar across the top of each note */
	toolbar: boolean;
	/** Right-click › Insert submenu */
	menu: boolean;
	/** Right sidebar panel */
	sidebar: boolean;
}

export interface Shortcut {
	id: string;
	name: string;
	/** A Lucide icon id (e.g. "map") or an emoji */
	icon: string;
	action: ShortcutAction;
	/** Group name; buttons are shown grouped, in list order */
	group: string;
	places: Places;
}

export interface Settings {
	version: number;
	shortcuts: Shortcut[];
	/** Group display order. Groups not listed here go at the end. */
	groups: string[];
	toolbar: {
		/** Show text under the icons */
		labels: boolean;
	};
	menu: {
		/** Title of the right-click submenu */
		title: string;
	};
}

export const SETTINGS_VERSION = 1;

export const DEFAULT_SETTINGS: Settings = {
	version: SETTINGS_VERSION,
	shortcuts: [],
	groups: [],
	toolbar: { labels: false },
	menu: { title: "Shortcuts" },
};

/** A shareable set of shortcuts (export / import / presets). */
export interface ShortcutPack {
	kind: "shortcut-bar-pack";
	name: string;
	groups: string[];
	shortcuts: Omit<Shortcut, "id">[];
}
