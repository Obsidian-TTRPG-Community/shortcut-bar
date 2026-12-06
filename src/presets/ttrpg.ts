import type { Shortcut, ShortcutPack } from "../types";

const T = "z_Templates/4_Markdown";
type Item = Omit<Shortcut, "id">;
const all = { toolbar: true, menu: true, sidebar: true };
const menuOnly = { toolbar: false, menu: true, sidebar: true };

const tpl = (group: string, name: string, icon: string, path: string, places = all): Item => ({
	name,
	icon,
	group,
	places,
	action: { type: "templater", path: `${T}/${path}.md` },
});

/**
 * The Obsidian TTRPG Tutorials vault set. Paths match that vault; in other vaults any
 * missing template simply shows greyed out with "Template not found".
 */
export const TTRPG_PACK: ShortcutPack = {
	kind: "shortcut-bar-pack",
	name: "Obsidian TTRPG Tutorials",
	groups: ["Maps", "Layout", "Callouts", "Combat", "Dice & Tables", "World"],
	shortcuts: [
		{ name: "Insert New Map", icon: "map", group: "Maps", places: all, action: { type: "command", id: "zoom-map:insert-new-map" } },

		tpl("Layout", "Right-hand Callout", "panel-right", "Call Out Boxes/Call Out - Right Section"),
		tpl("Layout", "Left-hand Callout", "panel-left", "Call Out Boxes/Call Out - Left Section", menuOnly),
		tpl("Layout", "Banner (ITS)", "image", "Insert Banner (ITS)", menuOnly),
		tpl("Layout", "Embed Website", "globe", "Embed Website (iframe)", menuOnly),

		tpl("Callouts", "Read Aloud", "book-open", "Call Out Boxes/Call Out - Read Aloud"),
		tpl("Callouts", "GM Direction", "clapperboard", "Call Out Boxes/Call Out - GM Direction"),
		tpl("Callouts", "Trap", "triangle-alert", "Call Out Boxes/Call Out - Trap", menuOnly),
		tpl("Callouts", "Treasure", "gem", "Call Out Boxes/Call Out - Treasure", menuOnly),
		tpl("Callouts", "Magic Item", "sparkles", "Call Out Boxes/Call Out - Magic Item", menuOnly),
		tpl("Callouts", "Message", "scroll-text", "Call Out Boxes/Call Out - Message", menuOnly),

		tpl("Combat", "Insert Statblock", "skull", "Combat Templates/Insert Monster (TTRPG Statblock)"),
		tpl("Combat", "Insert Encounter", "swords", "Combat Templates/Insert Encounter (Initiative Tracker)"),
		tpl("Combat", "Random Encounter Table", "dice-5", "Combat Templates/Insert Random Encounter Table (Initiative Tracker)", menuOnly),
		tpl("Combat", "Custom Monster", "pencil-ruler", "Combat Templates/Insert Customer Monster (TTRPG Statblock)", menuOnly),

		tpl("Dice & Tables", "Rollable Table (d20)", "dices", "Insert Rollable Table/Insert Rollable Table - d20"),
		tpl("Dice & Tables", "Rollable Table (d6)", "dice-6", "Insert Rollable Table/Insert Rollable Table - d6", menuOnly),
		tpl("Dice & Tables", "Rollable Table (d100)", "percent", "Insert Rollable Table/Insert Rollable Table - d100", menuOnly),
		tpl("Dice & Tables", "Link to a Rollable Table", "link", "Insert Reference To Rollable Table", menuOnly),

		tpl("World", "Weather", "cloud-sun", "Weather Template"),
		tpl("World", "Timeline Event", "milestone", "April's Timeline/Timeline - Add Event", menuOnly),
	],
};
