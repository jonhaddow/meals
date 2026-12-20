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
</script>

<svelte:head>
	<title>Recipes · Meals</title>
</svelte:head>

<div class="section-head">
	<span class="section-title">Library</span>
	<span class="section-meta">{visibleCount} shown · {hiddenCount} hidden</span>
</div>

<div class="controls-row">
	<input class="text-input" type="search" bind:value={search} placeholder="Search recipes…" />
	<button
		class="btn-ghost"
		type="button"
		onclick={() => (showHidden = !showHidden)}
		aria-pressed={showHidden}
	>
		{showHidden ? 'Hide hidden' : 'Show hidden'}
	</button>
</div>

<div class="ticket-group">
	{#if filtered.length === 0}
		<div class="empty-note">
			{data.recipes.length === 0
				? 'No recipes imported yet. Upload a cleaned JSON bundle below.'
				: 'No matching recipes.'}
		</div>
	{:else}
		{#each filtered as rec (rec.id)}
			<div class="recipe-row" class:is-hidden={rec.hidden}>
				<a class="thumb-link" href="/recipes/{rec.id}?week={data.weekStart}">
					<RecipeThumb id={rec.id} name={rec.name} imageUrl={rec.imageUrl} />
				</a>
				<a class="item-main recipe-link" href="/recipes/{rec.id}?week={data.weekStart}">
					<span class="item-name">{rec.name}</span>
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
					<button class="btn-ghost" type="submit">{rec.hidden ? 'Show' : 'Hide'}</button>
				</form>
			</div>
		{/each}
	{/if}
</div>

<div class="ticket-group import-box">
	<div class="group-head">
		<span>Import cleaned JSON</span>
		<span>from Antigravity</span>
	</div>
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
		<p class="error-banner" style="margin: 0 11px 11px;">{form.importError}</p>
	{/if}
	{#if form?.importSummary}
		<div class="summary-strip" style="margin: 0 11px 11px;">
			<span>Import complete</span>
			<span>
				+{form.importSummary.created} new · {form.importSummary.updated} updated ·
				{form.importSummary.unchanged} unchanged
			</span>
		</div>
	{/if}
</div>

<div class="account-row">
	<span class="section-meta">{data.user?.email ?? ''}</span>
	<form method="POST" action="/logout">
		<button class="btn-ghost" type="submit">Sign out</button>
	</form>
</div>

<style>
	.controls-row {
		display: flex;
		gap: 6px;
		align-items: stretch;
	}

	.recipe-row {
		display: grid;
		grid-template-columns: 44px 1fr auto;
		gap: 10px;
		align-items: center;
		padding: 9px 11px;
		border-bottom: 1px dashed var(--rule-soft);
		background: var(--surface);
	}

	.recipe-row:last-child {
		border-bottom: 0;
	}

	.recipe-row.is-hidden {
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

	.import-form {
		padding: 11px;
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		align-items: center;
		justify-content: space-between;
	}

	.file-input {
		flex: 1;
		min-width: 180px;
		font: 400 12px/1.2 var(--font-mono);
		color: var(--ink-muted);
	}

	.account-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding-top: 8px;
		border-top: 1px dashed var(--rule);
	}
</style>
