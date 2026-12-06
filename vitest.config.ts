import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
	resolve: {
		// fileURLToPath (not URL.pathname) so paths with spaces and Windows drive letters work.
		alias: { obsidian: fileURLToPath(new URL("./test/mocks/obsidian.ts", import.meta.url)) },
	},
	test: { environmentMatchGlobs: [["test/ui.test.ts", "happy-dom"]] } as never,
});
