import { Modal, Setting, type App } from "obsidian";

/** Obsidian-styled replacement for window.prompt(). Resolves to the text, or null if cancelled. */
export function askText(app: App, title: string, initial = "", cta = "OK"): Promise<string | null> {
	return new Promise((resolve) => {
		let value = initial;
		let done = false;
		const modal = new Modal(app);
		const finish = (v: string | null) => {
			if (done) return;
			done = true;
			resolve(v);
			modal.close();
		};
		modal.setTitle(title);
		new Setting(modal.contentEl).addText((t) => {
			t.setValue(initial).onChange((v) => (value = v));
			t.inputEl.addEventListener("keydown", (e) => {
				if (e.key === "Enter") {
					e.preventDefault();
					finish(value);
				}
			});
			window.setTimeout(() => t.inputEl.select(), 0);
		});
		new Setting(modal.contentEl)
			.addButton((b) => b.setButtonText("Cancel").onClick(() => finish(null)))
			.addButton((b) => b.setButtonText(cta).setCta().onClick(() => finish(value)));
		modal.onClose = () => finish(null);
		modal.open();
	});
}

/** Obsidian-styled replacement for window.confirm(). */
export function askConfirm(app: App, title: string, message: string, cta = "OK", warning = false): Promise<boolean> {
	return new Promise((resolve) => {
		let done = false;
		const modal = new Modal(app);
		const finish = (v: boolean) => {
			if (done) return;
			done = true;
			resolve(v);
			modal.close();
		};
		modal.setTitle(title);
		modal.contentEl.createEl("p", { text: message });
		new Setting(modal.contentEl)
			.addButton((b) => b.setButtonText("Cancel").onClick(() => finish(false)))
			.addButton((b) => {
				b.setButtonText(cta).onClick(() => finish(true));
				if (warning) b.buttonEl.addClass("mod-warning");
				else b.setCta();
			});
		modal.onClose = () => finish(false);
		modal.open();
	});
}
