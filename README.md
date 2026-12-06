# Shortcut Bar

Turn any template or any plugin's command into a button, and put it where you'll use it:

- **Note toolbar**: a Word-style row of grouped buttons across the top of every note
- **Right-click menu**: a **Shortcuts ›** submenu (renameable), with one sub-menu per group
- **Sidebar**: a panel of labelled buttons in the right sidebar

## A shortcut is

| | |
|---|---|
| **What it does** | Run a command from any plugin (e.g. *TTRPG Tools - Maps: Insert new map*), insert a **Templater** template, or insert a core **Templates** template, all at the cursor |
| **Icon** | Any Lucide icon (searchable picker) or an emoji |
| **Group** | Buttons are shown in groups, with dividers on the toolbar and sub-menus in the right-click menu |
| **Show in** | Any mix of note toolbar, right-click menu and sidebar |

If a shortcut can't run (its plugin is off or missing, or its template was moved), the button greys out and the tooltip says why.

## Editing

All changes are made in **Settings → Shortcut Bar**. The toolbar, menu and sidebar only run shortcuts.

- **+ New shortcut** adds one; ✏️ edits it, including changing its group; ⧉ duplicates; 🗑 deletes
- the **↑ / ↓** arrows reorder a shortcut within its group, and the group arrows reorder groups
- the three place icons on each row turn its note toolbar, right-click menu and sidebar on or off
- rename or delete groups from the group header

## Packs

- **Load the Obsidian TTRPG Tutorials pack**: 21 shortcuts (maps, callouts, statblocks, encounters, rollable tables, weather) for that vault's templates.
- **Export** saves your set as a `.json` pack and copies it. **Import** adds a pack to yours or replaces it. Importing twice never duplicates.

## Commands

*Open shortcuts sidebar* · *Edit shortcuts (open settings)* · *New shortcut…* · *Run a shortcut…* (a searchable list of all shortcuts, which you can bind to a hotkey)

## Development

```bash
npm install
npm run dev     # watch build
npm run build   # typecheck + production build
npm test        # store, preset and UI tests
```
