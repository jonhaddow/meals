<script lang="ts">
	import type { PageProps } from './$types';
	import { enhance } from '$app/forms';
	import { SvelteMap, SvelteSet } from 'svelte/reactivity';

	let { data, form }: PageProps = $props();

	let search = $state('');
	let showHidden = $state(false);
	const hiddenOverrides = new SvelteMap<number, boolean>();
	const brokenImages = new SvelteSet<number>();

	function handleImgError(id: number) {
		return (img: HTMLImageElement) => {
			const onError = () => brokenImages.add(id);
			img.addEventListener('error', onError);
			return () => img.removeEventListener('error', onError);
		};
	}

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

	function initials(name: string) {
		return name
			.split(/\s+/)
			.filter(Boolean)
			.slice(0, 2)
			.map((w) => w[0]?.toUpperCase() ?? '')
			.join('');
	}

	const palette = ['#1a45b8', '#115e59', '#3f6212', '#9a3412', '#475569'];
	function colorFor(id: number) {
		return palette[id % palette.length];
	}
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
				<a
					class="thumb"
					style="background:{colorFor(rec.id)}"
					href="/recipes/{rec.id}?week={data.weekStart}"
				>
					{#if rec.imageUrl && !brokenImages.has(rec.id)}
						<img src={rec.imageUrl} alt="" loading="lazy" {@attach handleImgError(rec.id)} />
					{:else}
						{initials(rec.name)}
					{/if}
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

	.thumb {
		width: 44px;
		height: 44px;
		border-radius: 2px;
		border: 1px solid var(--rule);
		overflow: hidden;
		display: flex;
		align-items: center;
		justify-content: center;
		font: 700 12px/1 var(--font-mono);
		color: #fff;
		text-decoration: none;
		flex-shrink: 0;
	}

	.thumb img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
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
