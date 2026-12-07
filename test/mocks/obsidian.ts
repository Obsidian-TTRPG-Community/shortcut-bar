// Minimal Obsidian API mock for UI smoke tests.
type Opts = { cls?: string; text?: string; type?: string; value?: string; attr?: Record<string, string> };
const proto = HTMLElement.prototype as any;
proto.createEl = function (tag: string, o: Opts | string = {}) {
	const el = document.createElement(tag);
	if (typeof o === "string") o = { cls: o };
	if (o.cls) el.className = o.cls;
	if (o.text) el.textContent = o.text;
	if (o.type) (el as HTMLInputElement).type = o.type;
	if (o.value !== undefined) (el as HTMLInputElement).value = o.value;
	for (const [k, v] of Object.entries(o.attr ?? {})) el.setAttribute(k, v);
	this.appendChild(el);
	return el;
};
proto.createDiv = function (o?: Opts | string) { return this.createEl("div", o); };
proto.createSpan = function (o?: Opts | string) { return this.createEl("span", o); };
proto.empty = function () { this.innerHTML = ""; };
proto.setAttr = function (k: string, v: string) { this.setAttribute(k, v); };
proto.toggleClass = function (c: string, on: boolean) { this.classList.toggle(c, on); };
proto.removeClass = function (c: string) { this.classList.remove(c); };
proto.addClass = function (c: string) { this.classList.add(c); };
proto.setText = function (t: string) { this.textContent = t; };
proto.appendText = function (t: string) { this.appendChild(document.createTextNode(t)); };

export const setIcon = () => {};
export const normalizePath = (p: string) => p.replace(/\/+/g, "/");
export class Notice { constructor(public msg: string) {} }

class Comp<E extends HTMLElement> {
	constructor(public inputEl: E) {}
	setValue(v: any) { (this.inputEl as any).value = v; return this; }
	getValue() { return (this.inputEl as any).value; }
	setPlaceholder(p: string) { this.inputEl.setAttribute("placeholder", p); return this; }
	onChange(fn: (v: any) => void) { this.inputEl.addEventListener(this.inputEl.tagName === "SELECT" || (this.inputEl as any).type === "checkbox" ? "change" : "input", () => fn((this.inputEl as any).type === "checkbox" ? (this.inputEl as any).checked : (this.inputEl as any).value)); return this; }
	setButtonText(t: string) { this.inputEl.textContent = t; return this; }
	setCta() { return this; }
	onClick(fn: () => void) { this.inputEl.addEventListener("click", fn); return this; }
	addOption(k: string, v: string) { (this.inputEl as any).createEl("option", { value: k, text: v }); return this; }
	addOptions(o: Record<string, string>) { for (const [k, v] of Object.entries(o)) (this.inputEl as any).createEl("option", { value: k, text: v }); return this; }
}
export class Setting {
	settingEl: HTMLElement; nameEl: HTMLElement; descEl: HTMLElement; controlEl: HTMLElement;
	constructor(parent: HTMLElement) {
		this.settingEl = (parent as any).createDiv("setting-item");
		const info = (this.settingEl as any).createDiv("setting-item-info");
		this.nameEl = info.createDiv("setting-item-name");
		this.descEl = info.createDiv("setting-item-description");
		this.controlEl = (this.settingEl as any).createDiv("setting-item-control");
	}
	setClass(c: string) { this.settingEl.classList.add(c); return this; }
	addExtraButton(cb: (c: any) => void) {
		const el = (this.controlEl as any).createEl("button", { cls: "extra" });
		const b: any = { setIcon: (i: string) => (el.dataset.icon = i, b), setTooltip: (t: string) => (el.setAttribute("aria-label", t), b), setDisabled: () => b, onClick: (fn: () => void) => (el.addEventListener("click", fn), b) };
		cb(b);
		return this;
	}
	setName(n: string) { this.settingEl.dataset.name = n; return this; }
	setDesc() { return this; }
	setHeading() { return this; }
	private add(tag: string, type: string | undefined, cb: (c: any) => void) { const el = (this.controlEl as any).createEl(tag, type ? { type } : {}); cb(new Comp(el)); return this; }
	addText(cb: (c: any) => void) { return this.add("input", "text", cb); }
	addTextArea(cb: (c: any) => void) { return this.add("textarea", undefined, cb); }
	addDropdown(cb: (c: any) => void) { return this.add("select", undefined, cb); }
	addToggle(cb: (c: any) => void) { return this.add("input", "checkbox", cb); }
	addButton(cb: (c: any) => void) { return this.add("button", undefined, cb); }
}
export class ItemView { contentEl = document.createElement("div"); app: any; constructor(public leaf: any) { this.app = leaf.app; } }
export class Modal { contentEl = document.createElement("div"); constructor(public app: any) {} setTitle() { return this; } open() { (this as any).onOpen(); } close() {} }
export class Plugin {}
export const MarkdownRenderer = { render: async (_a: any, md: string, el: HTMLElement) => { el.textContent = md; } };

// ---- additions for Shortcut Bar ----
export const getIconIds = () => ["lucide-map", "lucide-skull", "lucide-swords", "lucide-square", "lucide-pencil", "lucide-plus", "lucide-x"];
export const setTooltip = (el: HTMLElement, t: string) => el.setAttribute("title", t);
export class TFile { constructor(public path: string) {} get basename() { return this.path.split("/").pop()!.replace(/\.md$/, ""); } }
export class MarkdownView {}
export class PluginSettingTab { containerEl = document.createElement("div"); constructor(public app: any, public plugin: any) {} update() {} }
export class FuzzySuggestModal<T> extends Modal { setPlaceholder() {} }
export interface MenuNode { title?: string; disabled?: boolean; children?: MenuNode[]; sep?: boolean; click?: () => void }
export class Menu {
	nodes: MenuNode[] = [];
	addItem(cb: (i: any) => void) {
		const node: MenuNode = {};
		const item: any = {
			setTitle: (t: string) => ((node.title = t), item),
			setIcon: () => item,
			setSection: () => item,
			setWarning: () => item,
			setDisabled: (d: boolean) => ((node.disabled = d), item),
			onClick: (f: () => void) => ((node.click = f), item),
			setSubmenu: () => { const m = new Menu(); node.children = m.nodes; return m; },
		};
		cb(item);
		this.nodes.push(node);
		return this;
	}
	addSeparator() { this.nodes.push({ sep: true }); return this; }
	showAtMouseEvent() {}
}
(Setting.prototype as any).setDesc = function (d: string) { if (d) this.settingEl.dataset.desc = d; return this; };

(globalThis as any).createSpan = (o?: Opts | string) => (document.createElement("div") as any).createSpan(o);
