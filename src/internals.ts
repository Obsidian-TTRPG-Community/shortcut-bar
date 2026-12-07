import type { App, Command, TFile } from "obsidian";

/*
 * Typed views of the parts of Obsidian's (and other plugins') runtime that
 * aren't in the public API. Everything is optional so a missing or renamed
 * internal fails soft instead of throwing.
 */

interface PluginManifestLite {
	name: string;
}

interface TemplaterPlugin {
	settings?: { templates_folder?: string };
	templater?: { append_template_to_active_file(file: TFile): Promise<void> };
}

interface CommunityPlugins {
	manifests?: Record<string, PluginManifestLite | undefined>;
	enabledPlugins?: Set<string>;
	plugins?: Record<string, unknown>;
}

interface CorePlugin {
	enabled?: boolean;
	instance?: {
		name?: string;
		options?: { folder?: string };
		insertTemplate?(file: TFile): Promise<void>;
	};
}

interface CorePlugins {
	plugins?: Record<string, CorePlugin | undefined>;
	getPluginById?(id: string): CorePlugin | null | undefined;
}

interface Commands {
	commands?: Record<string, Command | undefined>;
	editorCommands?: Record<string, Command | undefined>;
	listCommands?(): Command[];
	executeCommandById?(id: string): boolean;
}

interface SettingWindow {
	open(): void;
	openTabById(id: string): void;
}

interface AppInternals {
	plugins?: CommunityPlugins;
	internalPlugins?: CorePlugins;
	commands?: Commands;
	setting?: SettingWindow;
}

const internals = (app: App) => app as unknown as AppInternals;

export const communityPlugins = (app: App): CommunityPlugins | undefined => internals(app).plugins;
export const corePlugins = (app: App): CorePlugins | undefined => internals(app).internalPlugins;
export const commandRegistry = (app: App): Commands | undefined => internals(app).commands;
export const settingWindow = (app: App): SettingWindow | undefined => internals(app).setting;

export function templater(app: App): TemplaterPlugin | undefined {
	return communityPlugins(app)?.plugins?.["templater-obsidian"] as TemplaterPlugin | undefined;
}
