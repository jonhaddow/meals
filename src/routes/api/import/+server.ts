import { json } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import { validateImportBundle } from '#lib/import-schema.ts';
import { importRecipes } from '#lib/server/importer.ts';
import type { RequestHandler } from './$types';

function constantTimeEqual(a: string, b: string): boolean {
	if (a.length !== b.length) return false;
	let diff = 0;
	for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
	return diff === 0;
}

export const POST: RequestHandler = async ({ request, locals }) => {
	// Allow either an authenticated household user or the bearer IMPORT_SECRET.
	const authHeader = request.headers.get('authorization') ?? '';
	const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
	const hasValidSecret = Boolean(
		env.IMPORT_SECRET && token && constantTimeEqual(token, env.IMPORT_SECRET)
	);

	if (!locals.user && !hasValidSecret) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	let raw: unknown;
	try {
		raw = await request.json();
	} catch {
		return json({ error: 'Invalid JSON body' }, { status: 400 });
	}

	const parsed = validateImportBundle(raw);
	if (!parsed.ok) {
		return json({ error: parsed.error }, { status: 400 });
	}

	const summary = await importRecipes(locals.db, parsed.bundle);
	return json({ ok: true, ...summary });
};
