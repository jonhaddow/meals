import type { DB } from '#lib/server/db/index.ts';
import type { SessionUser } from '#lib/server/auth.ts';
import type { WeekLists } from '#lib/server/meals.ts';

declare global {
	namespace App {
		interface Platform {
			env: Env;
			ctx: ExecutionContext;
			caches: CacheStorage;
			cf?: IncomingRequestCfProperties;
		}

		interface Locals {
			db: DB;
			user: SessionUser | null;
			getWeekLists: (weekStart: string) => Promise<WeekLists>;
		}
	}
}

declare global {
	namespace Cloudflare {
		interface Env {
			/** Google OAuth client (wrangler.jsonc vars; .dev.vars locally). */
			GOOGLE_CLIENT_ID: string;
			/** Worker secret: `wrangler secret put GOOGLE_CLIENT_SECRET`. */
			GOOGLE_CLIENT_SECRET: string;
			/** Bearer token for POST /api/import (optional; signed-in upload also works). */
			IMPORT_SECRET?: string;
			/** e.g. https://meals.app.haddow.me */
			APP_ORIGIN?: string;
		}
	}
}

export {};
