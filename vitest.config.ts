import { defineConfig } from "vitest/config";
export default defineConfig({
	resolve: { alias: { obsidian: new URL("./test/mocks/obsidian.ts", import.meta.url).pathname } },
	test: { environmentMatchGlobs: [["test/ui.test.ts", "happy-dom"]] } as any,
});
