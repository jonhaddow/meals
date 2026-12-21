<script lang="ts">
	import type { PageProps } from './$types';
	import { enhance } from '$app/forms';
	import { SvelteMap } from 'svelte/reactivity';
	import RecipeThumb from '#lib/components/RecipeThumb.svelte';

	let { data, form }: PageProps = $props();

	let search = $state('');
	let showHidden = $state(false);
	const hiddenOverrides = new SvelteMap<number, boolean>();

	const resolved = $derived(
		data.recipes.map((r) => ({
			...r,
			hidden: hiddenOverrides.has(r.id) ? hiddenOverrides.get(r.id)! : r.hidden
		}))
	);

	const visibleCount = $derived(resolved.filter((r) => !r.hidden).length);
	const hiddenCount = $derived(resolved.filter((r) => r.hidden).length);

	const filtered = $derived.by(() => {
		const q = search.trim().toLowerCase();
		return resolved.filter((r) => {
			if (!showHidden && r.hidden) return false;
			if (q && !r.name.toLowerCase().includes(q)) return false;
			return true;
		});
	});

	const importOpen = $derived(
		Boolean(form?.importError || form?.importSummary || data.recipes.length === 0)
	);
</script>

<svelte:head>
	<title>Recipes · Meals</title>
</svelte:head>

<div class="section-head">
	<h1 class="section-title">Recipes</h1>
	<span class="section-meta">
		{visibleCount} active{hiddenCount > 0 ? ` · ${hiddenCount} hidden` : ''}
	</span>
</div>

<div class="controls-row">
	<input class="text-input" type="search" bind:value={search} placeholder="Search recipes…" />
	{#if hiddenCount > 0}
		<button
			class="btn-ghost"
			type="button"
			onclick={() => (showHidden = !showHidden)}
			aria-pressed={showHidden}
		>
			{showHidden ? 'Hide hidden' : `Hidden (${hiddenCount})`}
		</button>
	{/if}
</div>

{#if filtered.length === 0}
	<div class="card">
		<div class="empty-note">
			{data.recipes.length === 0
				? 'No recipes imported yet. Upload a recipe JSON bundle below.'
				: 'No matching recipes.'}
		</div>
	</div>
{:else}
	<div class="recipe-grid">
		{#each filtered as rec (rec.id)}
			<div class="card recipe-card" class:is-hidden={rec.hidden}>
				<a class="thumb-link" href="/recipes/{rec.id}?week={data.weekStart}">
					<RecipeThumb id={rec.id} name={rec.name} imageUrl={rec.imageUrl} size="md" />
				</a>
				<a class="item-main recipe-link" href="/recipes/{rec.id}?week={data.weekStart}">
					<span class="recipe-name">{rec.name}</span>
					<span class="item-src">
						{rec.ingredientCount} ingredients{rec.servings ? ` · ${rec.servings}` : ''}
					</span>
				</a>
				<form
					method="POST"
					action="?/toggleHidden"
					use:enhance={() => {
						const next = !rec.hidden;
						hiddenOverrides.set(rec.id, next);
						return async ({ update }) => {
							await update({ reset: false });
							hiddenOverrides.delete(rec.id);
						};
					}}
				>
					<input type="hidden" name="id" value={rec.id} />
					<input type="hidden" name="hidden" value={rec.hidden ? '0' : '1'} />
					<button class="btn-ghost hide-btn" type="submit">{rec.hidden ? 'Show' : 'Hide'}</button>
				</form>
			</div>
		{/each}
	</div>
{/if}

<details class="card import-disclosure" open={importOpen}>
	<summary class="card-head import-summary">
		<span>Import recipes (JSON)</span>
		<span class="disclosure-hint">Upload bundle</span>
	</summary>
	<div class="import-body">
		<form
			class="import-form"
			method="POST"
			action="?/importFile"
			enctype="multipart/form-data"
			use:enhance
		>
			<input class="file-input" type="file" name="file" accept=".json,application/json" required />
			<button class="btn-outline" type="submit">Upload bundle</button>
		</form>
		{#if form?.importError}
			<p class="error-banner">{form.importError}</p>
		{/if}
		{#if form?.importSummary}
			<div class="summary-strip">
				<span>Import complete</span>
				<span>
					+{form.importSummary.created} new · {form.importSummary.updated} updated ·
					{form.importSummary.unchanged} unchanged
				</span>
			</div>
		{/if}
	</div>
</details>

<div class="account-row">
	<span class="section-meta">{data.user?.email ?? ''}</span>
	<form method="POST" action="/logout">
		<button class="btn-ghost" type="submit">Sign out</button>
	</form>
</div>

<style>
	.section-title {
		margin: 0;
	}

	.controls-row {
		display: flex;
		gap: 8px;
		align-items: stretch;
	}

	.recipe-grid {
		display: grid;
		grid-template-columns: 1fr;
		gap: 10px;
	}

	.recipe-card {
		display: grid;
		grid-template-columns: 56px 1fr auto;
		gap: 12px;
		align-items: center;
		padding: 11px 13px;
		transition:
			border-color 0.14s,
			background-color 0.14s;
	}

	.recipe-card:hover {
		border-color: var(--accent-border);
	}

	.recipe-card.is-hidden {
		opacity: 0.58;
	}

	.thumb-link {
		display: flex;
		text-decoration: none;
	}

	.recipe-link {
		text-decoration: none;
		color: inherit;
	}

	.recipe-name {
		font: 600 15px/1.25 var(--font-display);
		color: var(--ink);
		word-break: break-word;
	}

	.recipe-link:hover .recipe-name {
		color: var(--accent-ink);
	}

	.hide-btn {
		min-height: 36px;
		padding: 6px 11px;
		font-size: 12px;
	}

	.import-summary {
		list-style: none;
		cursor: pointer;
	}

	.import-disclosure:not([open]) .import-summary {
		border-bottom: 0;
	}

	.import-summary::-webkit-details-marker {
		display: none;
	}

	.disclosure-hint {
		font-weight: 500;
		text-transform: none;
		letter-spacing: 0;
		color: var(--accent-ink);
	}

	.import-body {
		padding: 14px;
		display: flex;
		flex-direction: column;
		gap: 10px;
	}

	.import-form {
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
		align-items: center;
		justify-content: space-between;
	}

	.file-input {
		flex: 1;
		min-width: 200px;
		font: 400 13px/1.3 var(--font-sans);
		color: var(--ink-muted);
	}

	.account-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		padding-top: 12px;
		border-top: 1px solid var(--border);
	}

	@media (min-width: 720px) {
		.recipe-grid {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: 12px;
		}
	}
</style>
