<script lang="ts">
	import type { PageProps } from './$types';
	import { enhance } from '$app/forms';

	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>{data.recipe.name} · Meals</title>
</svelte:head>

<div class="section-head">
	<a class="back-link" href="/recipes?week={data.weekStart}">← Recipes</a>
	<form method="POST" action="?/toggleHidden" use:enhance>
		<input type="hidden" name="hidden" value={data.recipe.hidden ? '0' : '1'} />
		<button class="btn-ghost" type="submit">
			{data.recipe.hidden ? 'Show in planner' : 'Hide'}
		</button>
	</form>
</div>

<div class="ticket-group hero-card">
	{#if data.recipe.imageUrl}
		<img class="hero-img" src={data.recipe.imageUrl} alt={data.recipe.name} />
	{/if}
	<div class="hero-body">
		<h1 class="recipe-title">{data.recipe.name}</h1>
		<div class="meta-row">
			{#if data.recipe.servings}<span>{data.recipe.servings}</span>{/if}
			{#if data.recipe.prepTime}<span>
					Prep {data.recipe.prepTime.replace(/^PT/i, '').toLowerCase()}
				</span>{/if}
			{#if data.recipe.cookTime}<span>
					Cook {data.recipe.cookTime.replace(/^PT/i, '').toLowerCase()}
				</span>{/if}
		</div>
	</div>
</div>

<div class="ticket-group">
	<div class="group-head">
		<span>Add to this week</span>
	</div>
	<div class="day-btns">
		{#each data.days as d (d.index)}
			<form method="POST" action="?/addToDay" use:enhance>
				<input type="hidden" name="weekStart" value={data.weekStart} />
				<input type="hidden" name="day" value={d.index} />
				<button class="day-chip" class:added={form?.addedDay === d.index} type="submit">
					{d.name}
				</button>
			</form>
		{/each}
	</div>
</div>

<div class="ticket-group">
	<div class="group-head">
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
	<div class="ticket-group">
		<div class="group-head">
			<span>Method</span>
			<span>{data.recipe.directions.length} steps</span>
		</div>
		<ol class="step-list">
			{#each data.recipe.directions as step, i (i)}
				<li>{step}</li>
			{/each}
		</ol>
	</div>
{/if}

<style>
	.back-link {
		font: 600 11px/1 var(--font-mono);
		text-transform: uppercase;
		color: var(--cobalt-ink);
		text-decoration: none;
	}

	.hero-img {
		width: 100%;
		height: 180px;
		object-fit: cover;
		display: block;
		border-bottom: 1px solid var(--rule-soft);
	}

	.hero-body {
		padding: 12px 14px;
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	.recipe-title {
		font: 700 24px/1.15 var(--font-slab);
		margin: 0;
	}

	.meta-row {
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
		font: 400 11px/1 var(--font-mono);
		color: var(--ink-muted);
	}

	.day-btns {
		padding: 10px 11px;
		display: grid;
		grid-template-columns: repeat(7, 1fr);
		gap: 5px;
	}

	.day-chip {
		appearance: none;
		width: 100%;
		border: 1px solid var(--rule);
		background: var(--paper);
		color: var(--ink);
		padding: 8px 2px;
		border-radius: 2px;
		font: 600 10px/1 var(--font-mono);
		text-transform: uppercase;
		cursor: pointer;
	}

	.day-chip.added {
		background: var(--cobalt);
		border-color: var(--cobalt);
		color: #fff;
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
		gap: 10px;
		padding: 9px 11px;
		border-bottom: 1px dashed var(--rule-soft);
		font: 400 13px/1.3 var(--font-sans);
	}

	.ing-list li:last-child {
		border-bottom: 0;
	}

	.ing-group {
		font: 500 10px/1 var(--font-mono);
		color: var(--ink-muted);
		text-transform: uppercase;
	}

	.step-list {
		margin: 0;
		padding: 10px 14px 12px 30px;
		display: flex;
		flex-direction: column;
		gap: 8px;
		font: 400 14px/1.45 var(--font-sans);
	}
</style>
