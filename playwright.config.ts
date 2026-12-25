import { defineConfig, devices } from '@playwright/test';

// E2E_PORT: another port, when a parallel checkout already has 5189.
const PORT = Number(process.env.E2E_PORT ?? 5189);

export default defineConfig({
	testDir: 'e2e',
	fullyParallel: false,
	workers: 1,
	forbidOnly: !!process.env.CI,
	reporter: [['list']],
	use: {
		baseURL: `http://localhost:${PORT}`,
		...devices['Pixel 7'],
		trace: 'retain-on-failure'
	},
	projects: [
		{ name: 'setup', testMatch: /auth\.setup\.ts/ },
		{
			name: 'app',
			dependencies: ['setup'],
			use: { storageState: 'e2e/.auth/user.json' }
		}
	],
	webServer: {
		command: `./e2e/reset-db.sh && E2E_DB=.wrangler/e2e/v3 npx vite dev --port ${PORT} --strictPort`,
		url: `http://localhost:${PORT}/login`,
		reuseExistingServer: !!process.env.E2E_REUSE,
		timeout: 120_000
	}
});
