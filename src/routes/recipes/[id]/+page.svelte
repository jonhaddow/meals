<script lang="ts">
	import type { PageProps } from './$types';
	import { enhance } from '$app/forms';

	let { data, form }: PageProps = $props();

	function formatDuration(raw: string | null): string | null {
		if (!raw) return null;
		const match = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/i.exec(raw.trim());
		if (!match) return raw.replace(/^PT/i, '').toLowerCase();
		const h = Number(match[1] ?? 0);
		const m = Number(match[2] ?? 0);
		const parts: string[] = [];
		if (h > 0) parts.push(`${h}h`);
		if (m > 0) parts.push(`${m}m`);
		return parts.length > 0 ? parts.join(' ') : null;
	}

	const prepLabel = $derived(formatDuration(data.recipe.prepTime));
	const cookLabel = $derived(formatDuration(data.recipe.cookTime));
	const plannedSet = $derived(
		new Set([...data.plannedDays, ...(form?.addedDay != null ? [form.addedDay] : [])])
	);
</script>

<svelte:head>
	<title>{data.recipe.name} · Meals</title>
</svelte:head>

<div class="section-head">
	<a class="back-link" href="/recipes?week={data.weekStart}">← Recipes</a>
	<form method="POST" action="?/toggleHidden" use:enhance>
		<input type="hidden" name="hidden" value={data.recipe.hidden ? '0' : '1'} />
		<button class="btn-ghost" type="submit">
			{data.recipe.hidden ? 'Show in planner' : 'Hide from planner'}
		</button>
	</form>
</div>

<div class="card hero-card">
	{#if data.recipe.imageUrl}
		<img class="hero-img" src={data.recipe.imageUrl} alt={data.recipe.name} />
	{/if}
	<div class="hero-body">
		<h1 class="recipe-title">{data.recipe.name}</h1>
		{#if data.recipe.servings || prepLabel || cookLabel}
			<div class="meta-row">
				{#if data.recipe.servings}<span class="meta-pill">{data.recipe.servings}</span>{/if}
				{#if prepLabel}<span class="meta-pill">Prep {prepLabel}</span>{/if}
				{#if cookLabel}<span class="meta-pill">Cook {cookLabel}</span>{/if}
			</div>
		{/if}
	</div>
</div>

<div class="card">
	<div class="card-head">
		<span>Add to this week</span>
		{#if plannedSet.size > 0}
			<span class="planned-note">
				Planned on {plannedSet.size}
				{plannedSet.size === 1 ? 'day' : 'days'}
			</span>
		{/if}
	</div>
	<div class="day-btns">
		{#each data.days as d (d.index)}
			{@const isPlanned = plannedSet.has(d.index)}
			<form method="POST" action="?/addToDay" use:enhance>
				<input type="hidden" name="weekStart" value={data.weekStart} />
				<input type="hidden" name="day" value={d.index} />
				<button class="day-chip" class:added={isPlanned} type="submit">
					<span>{d.name}</span>
					{#if isPlanned}<span class="day-check" aria-hidden="true">✓</span>{/if}
				</button>
			</form>
		{/each}
	</div>
</div>

<div class="recipe-columns">
	<div class="card">
		<div class="card-head">
			<span>Ingredients</span>
			<span>{data.ingredients.length}</span>
		</div>
		<ul class="ing-list">
			{#each data.ingredients as ing (ing.id)}
				<li>
					<span class="ing-line">{ing.rawLine}</span>
					<span class="ing-group">{ing.group}</span>
				</li>
			{/each}
		</ul>
	</div>

	{#if data.recipe.directions.length > 0}
		<div class="card">
			<div class="card-head">
				<span>Method</span>
				<span>{data.recipe.directions.length} steps</span>
			</div>
			<ol class="step-list">
				{#each data.recipe.directions as step, i (i)}
					<li>
						<span class="step-num" aria-hidden="true">{i + 1}</span>
						<span class="step-text">{step}</span>
					</li>
				{/each}
			</ol>
		</div>
	{/if}
</div>

<style>
	.back-link {
		font: 600 13px/1 var(--font-sans);
		color: var(--accent-ink);
		text-decoration: none;
		padding: 6px 0;
	}

	.back-link:hover {
		text-decoration: underline;
		text-underline-offset: 2px;
	}

	.hero-img {
		width: 100%;
		height: 220px;
		object-fit: cover;
		display: block;
		border-bottom: 1px solid var(--border-soft);
	}

	.hero-body {
		padding: 16px 18px;
		display: flex;
		flex-direction: column;
		gap: 10px;
	}

	.recipe-title {
		font: 700 26px/1.15 var(--font-display);
		letter-spacing: -0.02em;
		margin: 0;
	}

	.meta-row {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}

	.meta-pill {
		font: 500 12px/1 var(--font-sans);
		color: var(--ink-muted);
		background: var(--chip-bg);
		border: 1px solid var(--chip-border);
		padding: 5px 10px;
		border-radius: var(--radius-pill);
	}

	.planned-note {
		text-transform: none;
		letter-spacing: 0;
		color: var(--accent-ink);
	}

	.day-btns {
		padding: 12px 14px;
		display: grid;
		grid-template-columns: repeat(7, minmax(0, 1fr));
		gap: 5px;
	}

	.day-chip {
		appearance: none;
		width: 100%;
		min-width: 0;
		min-height: 40px;
		border: 1px solid var(--border);
		background: var(--surface-subtle);
		color: var(--ink);
		padding: 8px 2px;
		border-radius: var(--radius-sm);
		font: 600 12px/1 var(--font-sans);
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 3px;
		cursor: pointer;
		transition:
			background-color 0.12s,
			border-color 0.12s,
			color 0.12s;
	}

	.day-chip:hover {
		background: var(--accent-tint);
		border-color: var(--accent-border);
		color: var(--accent-ink);
	}

	.day-chip.added {
		background: var(--accent);
		border-color: var(--accent);
		color: #fff;
	}

	.day-check {
		display: none;
		font-size: 11px;
	}

	@media (min-width: 480px) {
		.day-check {
			display: inline;
		}
	}

	.recipe-columns {
		display: flex;
		flex-direction: column;
		gap: 14px;
	}

	.ing-list {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.ing-list li {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 12px;
		padding: 10px 14px;
		border-bottom: 1px solid var(--border-soft);
		font: 400 14px/1.4 var(--font-sans);
	}

	.ing-list li:last-child {
		border-bottom: 0;
	}

	.ing-group {
		font: 500 11px/1 var(--font-sans);
		color: var(--ink-faint);
		text-transform: capitalize;
		flex-shrink: 0;
	}

	.step-list {
		margin: 0;
		padding: 14px 16px;
		list-style: none;
		display: flex;
		flex-direction: column;
		gap: 14px;
	}

	.step-list li {
		display: grid;
		grid-template-columns: 26px 1fr;
		gap: 12px;
		align-items: start;
	}

	.step-num {
		width: 26px;
		height: 26px;
		border-radius: var(--radius-pill);
		background: var(--accent-tint);
		color: var(--accent-ink);
		font: 700 12px/1 var(--font-display);
		display: inline-flex;
		align-items: center;
		justify-content: center;
		margin-top: 1px;
	}

	.step-text {
		font: 400 15px/1.55 var(--font-sans);
		color: var(--ink);
	}

	@media (min-width: 760px) {
		.hero-img {
			height: 300px;
		}

		.recipe-columns {
			display: grid;
			grid-template-columns: minmax(280px, 340px) 1fr;
			align-items: start;
			gap: 18px;
		}
	}
</style>
