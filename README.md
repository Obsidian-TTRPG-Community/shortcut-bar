# Shortcut Bar

Turn any template, or any plugin's command, into a button and put it where you'll use it:

- **Note toolbar**: a Word-style row of grouped buttons across the top of every note
- **Right-click menu**: a **Shortcuts ›** submenu (renameable), with one sub-menu per group
- **Sidebar**: a panel of labelled buttons in the right sidebar

It was built for the [Obsidian TTRPG Tutorials](https://obsidianttrpgtutorials.com) vault, so that inserting a map, statblock, encounter or callout is one click. It isn't TTRPG-specific, though: anything with a command or a template can be a button.

## Install

Requires Obsidian **1.13 or later**.

**With BRAT (beta):**
1. Install and enable [BRAT](https://github.com/TfTHacker/obsidian42-brat).
2. Run **BRAT: Add a beta plugin for testing** and enter `Obsidian-TTRPG-Community/shortcut-bar`.
3. Enable **Shortcut Bar** in *Settings → Community plugins*.

**Manually:** download `main.js`, `manifest.json` and `styles.css` from the [latest release](../../releases/latest) into `<your vault>/.obsidian/plugins/shortcut-bar/`, then enable the plugin.

## Using it

Open **Settings → Shortcut Bar**.

- **Load pack** adds the *Obsidian TTRPG Tutorials* set: 21 shortcuts covering maps, callouts, statblocks, encounters, rollable tables and weather.
- **+ New shortcut** opens a form with these fields:

| | |
|---|---|
| **What it does** | Run a command (searchable list of every command from every plugin), insert a Templater template, or insert a core Templates template, all at the cursor |
| **Name and icon** | Any [Lucide](https://lucide.dev/icons) icon (searchable picker) or an emoji |
| **Group** | Buttons are grouped: dividers on the toolbar, sub-menus in the right-click menu, headings in the sidebar |
| **Show in** | Any mix of note toolbar, right-click menu and sidebar |

- Each group is a list: drag shortcuts to reorder them, use **+** to add one to that group, and the three place toggles to choose where each shows. Each row also has edit, duplicate and delete. Groups can be reordered, renamed and deleted from their header buttons.
- Every setting, group and shortcut is indexed by Obsidian's settings search, so typing a shortcut's name in the settings search box jumps straight to it.
- **Export / Import** share a set as a `.json` pack. Importing twice never creates duplicates.

If a shortcut can't run because its plugin is off or missing, or its template was moved, the button greys out and the tooltip says why.

**Commands:** *Open shortcuts sidebar* · *Edit shortcuts (open settings)* · *New shortcut…* · *Run a shortcut…* (a searchable list of every shortcut, which you can bind to a hotkey)

## Development

Requires Node 20+.

```bash
npm install
npm run dev      # rebuilds main.js on every change
npm test         # store, preset and UI tests (vitest + happy-dom)
npm run build    # typecheck + production build
```

To try a build in a vault, copy or symlink `main.js`, `manifest.json` and `styles.css` into `<vault>/.obsidian/plugins/shortcut-bar/`, then reload the plugin. A symlink on Windows needs an elevated prompt:

```powershell
New-Item -ItemType SymbolicLink -Path "<vault>\.obsidian\plugins\shortcut-bar" -Target "D:\GitHub\Shortcut Bar"
```

| Path | What's there |
|---|---|
| `src/types.ts` | Shortcut, places, settings and pack types |
| `src/store.ts` | Pure list operations: add, move, reorder, groups, packs. Unit-tested |
| `src/actions.ts` | Running shortcuts (commands, Templater, core Templates) and "can this run?" checks |
| `src/ui/places.ts` | Note toolbar, sidebar view, right-click submenu |
| `src/ui/editor-modal.ts` | The new/edit shortcut form, with command, template and icon pickers |
| `src/ui/settings.ts` | Settings tab (all editing happens here) |
| `src/presets/ttrpg.ts` | The Obsidian TTRPG Tutorials pack |

### Releasing

```bash
npm version patch          # or minor / major: bumps package.json, manifest.json, versions.json and tags
git push --follow-tags
```

The **Release** workflow builds, tests and checks that the tag matches `manifest.json`. It then opens a **draft** GitHub release with `main.js`, `manifest.json` and `styles.css`; review it and publish. BRAT picks up the new release.

## License

[MIT](LICENSE)
