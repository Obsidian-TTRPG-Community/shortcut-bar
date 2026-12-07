# Changelog

## 0.2.0

- **Requires Obsidian 1.13 or later.**
- Settings now use Obsidian's declarative settings API, so every setting, group and shortcut shows up in Obsidian's settings search.
- Each group is a list: drag shortcuts to reorder them, **+** adds a shortcut to that group, and the delete button (or Delete/Backspace) removes one. The up/down arrows on shortcuts are gone.

## 0.1.1

Fixes for Obsidian's community plugin review.

- Dialogs for new group, rename group, delete group and replace shortcuts now use Obsidian's own pop-ups instead of the browser's.
- Typed access to Obsidian internals (no `any`), with clearer messages if Templater or core Templates isn't ready.
- The toolbar is removed cleanly from popout windows when the plugin is turned off.
- Minimum Obsidian version is now 1.7.2.
- Dropped the `builtin-modules` dev dependency.

## 0.1.0

First version.

- Shortcuts run a **command from any plugin**, insert a **Templater** template, or insert a **core Templates** template at the cursor.
- Each shortcut has an icon (any Lucide icon or an emoji) and a group, and shows in any mix of:
  - a **note toolbar** across the top of each note (groups separated by dividers)
  - a **Shortcuts ›** submenu in the right-click menu (one sub-menu per group)
  - a **sidebar** panel of labelled buttons
- A button whose plugin is off or missing, or whose template has moved, is greyed out and its tooltip says why.
- All editing is in **Settings → Shortcut Bar**: add, edit, duplicate, delete, reorder, choose places, and manage groups.
- **Packs**: export or import a set as JSON. The built-in *Obsidian TTRPG Tutorials* pack has 21 shortcuts.
