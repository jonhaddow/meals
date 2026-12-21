<script lang="ts">
	import type { PageProps } from './$types';
	import { enhance } from '$app/forms';
	import { SvelteSet } from 'svelte/reactivity';
	import RecipeThumb from '#lib/components/RecipeThumb.svelte';
	import type { PlanSlot } from '#lib/types.ts';

	let { data }: PageProps = $props();

	let pickerDay = $state<number | null>(null);
	let slot = $state<PlanSlot>('main');
	let search = $state('');
	let customText = $state('');
	let formError = $state<string | null>(null);
	const removingIds = new SvelteSet<number>();

	const entriesByDay = $derived.by(() => {
		const map: Record<number, typeof data.entries> = {
			0: [],
			1: [],
			2: [],
			3: [],
			4: [],
			5: [],
			6: []
		};
		for (const e of data.entries) {
			if (removingIds.has(e.id)) continue;
			(map[e.day] ??= []).push(e);
		}
		return map;
	});

	const plannedDays = $derived(
		data.days.filter((d) => (entriesByDay[d.index]?.length ?? 0) > 0).length
	);

	const matchingRecipes = $derived.by(() => {
		const q = search.trim().toLowerCase();
		return q ? data.recipes.filter((r) => r.name.toLowerCase().includes(q)) : data.recipes;
	});

	const filteredRecipes = $derived(matchingRecipes.slice(0, 40));

	function openPicker(dayIndex: number) {
		pickerDay = dayIndex;
		slot = 'main';
		search = '';
		customText = '';
		formError = null;
	}

	function closePicker() {
		pickerDay = null;
	}

	const pickerLabel = $derived(
		pickerDay != null ? `${data.days[pickerDay].name} ${data.days[pickerDay].dayNum}` : ''
	);
</script>

<svelte:head>
	<title>Plan · Meals</title>
</svelte:head>

<div class="section-head">
	<h1 class="section-title">Week menu</h1>
	<span class="section-meta">{plannedDays} of 7 days planned</span>
</div>

<div class="card day-list">
	{#each data.days as day (day.index)}
		{@const items = entriesByDay[day.index] ?? []}
		{@const isToday = day.date === data.todayIso}
		<div class="day-row" class:is-today={isToday}>
			<div class="day-label">
				<span class="day-name">{day.name}</span>
				<span class="day-date">{day.dayNum}</span>
				{#if isToday}
					<span class="today-dot" aria-label="Today">Today</span>
				{/if}
			</div>
			<div class="day-entries">
				{#if items.length === 0}
					<button class="day-empty-btn" type="button" onclick={() => openPicker(day.index)}>
						Add a meal…
					</button>
				{:else}
					{#each items as entry (entry.id)}
						<div class="entry-line">
							<div class="entry-text">
								{#if entry.slot === 'kids'}
									{#if entry.recipeId != null}
										<a
											class="meal-link kids-meal"
											href="/recipes/{entry.recipeId}?week={data.weekStart}"
										>
											<span class="badge-chip kids">Kids:</span>
											<span>{entry.label}</span>
										</a>
									{:else}
										<span class="meal-name kids-meal">
											<span class="badge-chip kids">Kids:</span>
											<span>{entry.label}</span>
										</span>
									{/if}
								{:else if entry.recipeId != null}
									<a class="meal-link" href="/recipes/{entry.recipeId}?week={data.weekStart}">
										{entry.label}
									</a>
								{:else}
									<span class="meal-name">{entry.label}</span>
								{/if}
							</div>
							<form
								method="POST"
								action="?/removeEntry&week={data.weekStart}"
								use:enhance={() => {
									removingIds.add(entry.id);
									return async ({ update }) => {
										try {
											await update();
										} finally {
											removingIds.delete(entry.id);
										}
									};
								}}
							>
								<input type="hidden" name="id" value={entry.id} />
								<button class="entry-del" type="submit" aria-label="Remove {entry.label}">×</button>
							</form>
						</div>
					{/each}
				{/if}
			</div>
			<button
				class="add-slot"
				type="button"
				aria-label="Add meal for {day.name}"
				onclick={() => openPicker(day.index)}
			>
				+
			</button>
		</div>
	{/each}
</div>

<a class="btn-primary" href="/check?week={data.weekStart}">Check kitchen stock →</a>

<svelte:window
	onkeydown={(e: KeyboardEvent) => {
		if (e.key === 'Escape' && pickerDay != null) closePicker();
	}}
/>

{#if pickerDay != null}
	<div
		class="sheet-backdrop"
		role="dialog"
		aria-modal="true"
		aria-label="Add meal for {pickerLabel}"
		tabindex="-1"
		onclick={(e: MouseEvent) => {
			if (e.target === e.currentTarget) closePicker();
		}}
		onkeydown={(e: KeyboardEvent) => {
			if (e.key === 'Escape') closePicker();
		}}
	>
		<div class="sheet">
			<div class="sheet-head">
				<h2 class="sheet-title">{pickerLabel}</h2>
				<button class="btn-ghost" type="button" onclick={closePicker}>Close</button>
			</div>

			<div class="sheet-body">
				<div class="slot-toggle" role="group" aria-label="Meal slot">
					<button
						type="button"
						class="slot-btn"
						class:active={slot === 'main'}
						onclick={() => (slot = 'main')}
					>
						Main meal
					</button>
					<button
						type="button"
						class="slot-btn"
						class:active={slot === 'kids'}
						onclick={() => (slot = 'kids')}
					>
						Kids meal
					</button>
				</div>

				{#if formError}
					<p class="error-banner">{formError}</p>
				{/if}

				<div class="picker-section">
					<div class="picker-section-head">
						<span class="section-kicker">Meals ({data.recipes.length})</span>
						<a class="group-action new-meal-link" href="/recipes?new=1&week={data.weekStart}">
							+ New meal
						</a>
					</div>
					<input
						class="text-input"
						type="search"
						bind:value={search}
						placeholder="Search meals & recipes…"
					/>
					<div class="card">
						{#if filteredRecipes.length === 0}
							<div class="empty-note">
								{data.recipes.length === 0
									? 'No meals yet — add one or upload a recipe JSON bundle on the Recipes tab.'
									: 'No matching meals.'}
							</div>
						{:else}
							{#each filteredRecipes as rec (rec.id)}
								<form
									class="pick-row"
									method="POST"
									action="?/addEntry"
									use:enhance={() => {
										return async ({ update }) => {
											await update();
											closePicker();
										};
									}}
								>
									<input type="hidden" name="weekStart" value={data.weekStart} />
									<input type="hidden" name="day" value={pickerDay} />
									<input type="hidden" name="slot" value={slot} />
									<input type="hidden" name="recipeId" value={rec.id} />
									<button class="pick-btn" type="submit">
										<RecipeThumb id={rec.id} name={rec.name} imageUrl={rec.imageUrl} />
										<span class="item-main">
											<span class="pick-name-row">
												<span class="pick-name">{rec.name}</span>
												{#if rec.source === 'app'}
													<span class="badge-chip">Simple</span>
												{/if}
											</span>
											{#if rec.servings}
												<span class="pick-meta">{rec.servings}</span>
											{/if}
										</span>
									</button>
								</form>
							{/each}
						{/if}
					</div>
					{#if matchingRecipes.length > filteredRecipes.length}
						<span class="section-meta">
							Showing {filteredRecipes.length} of {matchingRecipes.length}
						</span>
					{/if}
				</div>

				<div class="picker-section">
					<span class="section-kicker">Takeaway or note</span>
					<form
						class="custom-form"
						method="POST"
						action="?/addEntry"
						use:enhance={() => {
							return async ({ result, update }) => {
								if (result.type === 'failure') {
									formError = (result.data as { error?: string })?.error ?? 'Could not add meal';
									return;
								}
								await update();
								closePicker();
							};
						}}
					>
						<input type="hidden" name="weekStart" value={data.weekStart} />
						<input type="hidden" name="day" value={pickerDay} />
						<input type="hidden" name="slot" value={slot} />
						<div class="extra-form">
							<input
								class="text-input"
								type="text"
								name="label"
								bind:value={customText}
								placeholder="e.g. Takeaway, dinner out"
							/>
							<button class="btn-outline" type="submit">Add</button>
						</div>
					</form>
				</div>
			</div>
		</div>
	</div>
{/if}

<style>
	.section-title {
		margin: 0;
	}

	.day-row {
		display: grid;
		grid-template-columns: 56px 1fr 40px;
		gap: 12px;
		align-items: start;
		padding: 13px 14px;
		border-bottom: 1px solid var(--border-soft);
		transition: background-color 0.12s;
	}

	.day-row:last-child {
		border-bottom: 0;
	}

	.day-row.is-today {
		background: var(--surface-subtle);
		box-shadow: inset 3px 0 0 var(--accent);
	}

	.day-label {
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding-top: 2px;
	}

	.day-name {
		font: 700 13px/1.1 var(--font-display);
		text-transform: uppercase;
		color: var(--accent-ink);
		letter-spacing: 0.03em;
	}

	.day-date {
		font: 500 13px/1.2 var(--font-sans);
		color: var(--ink-muted);
	}

	.today-dot {
		margin-top: 3px;
		font: 600 10px/1 var(--font-sans);
		color: var(--accent-ink);
		background: var(--accent-tint);
		border-radius: var(--radius-pill);
		padding: 3px 6px;
		width: fit-content;
	}

	.day-entries {
		display: flex;
		flex-direction: column;
		gap: 8px;
		min-width: 0;
	}

	.day-empty-btn {
		appearance: none;
		border: 0;
		background: none;
		min-height: 40px;
		padding: 0;
		display: flex;
		align-items: center;
		text-align: left;
		font: 400 14px/1.3 var(--font-sans);
		color: var(--ink-faint);
		cursor: pointer;
		transition: color 0.12s;
	}

	.day-empty-btn:hover {
		color: var(--accent-ink);
	}

	.entry-line {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}

	.entry-text {
		display: flex;
		flex-direction: column;
		gap: 4px;
		min-width: 0;
	}

	.meal-name,
	.meal-link {
		font: 600 15px/1.3 var(--font-display);
		color: var(--ink);
		text-decoration: none;
	}

	.meal-link:hover {
		color: var(--accent-ink);
		text-decoration: underline;
		text-underline-offset: 2px;
	}

	.kids-meal {
		display: inline-flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 6px;
		font-weight: 500;
		font-family: var(--font-sans);
		font-size: 14px;
	}

	.entry-del {
		appearance: none;
		border: 0;
		background: none;
		color: var(--ink-faint);
		min-width: 38px;
		min-height: 38px;
		border-radius: var(--radius-sm);
		font: 500 20px/1 var(--font-sans);
		cursor: pointer;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		transition:
			color 0.12s,
			background-color 0.12s;
	}

	.entry-del:hover {
		color: var(--danger);
		background: var(--danger-bg);
	}

	.add-slot {
		appearance: none;
		border: 1px solid var(--border);
		background: var(--surface-subtle);
		color: var(--accent-ink);
		width: 40px;
		height: 40px;
		border-radius: var(--radius-sm);
		font: 500 20px/1 var(--font-sans);
		cursor: pointer;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		transition:
			background-color 0.12s,
			border-color 0.12s;
	}

	.add-slot:hover {
		background: var(--accent-tint);
		border-color: var(--accent-border);
	}

	.slot-toggle {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 4px;
		padding: 3px;
		border: 1px solid var(--border);
		border-radius: var(--radius-pill);
		background: var(--surface);
	}

	.slot-btn {
		appearance: none;
		border: 0;
		min-height: 38px;
		padding: 8px 12px;
		border-radius: var(--radius-pill);
		background: transparent;
		font: 600 13px/1 var(--font-sans);
		color: var(--ink-muted);
		cursor: pointer;
		transition:
			background-color 0.12s,
			color 0.12s;
	}

	.slot-btn.active {
		background: var(--accent);
		color: #fff;
	}

	.custom-form {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	.picker-section {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	.picker-section-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}

	.new-meal-link {
		text-decoration: none;
	}

	.pick-name-row {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 6px;
	}

	.pick-row {
		border-bottom: 1px solid var(--border-soft);
	}

	.pick-row:last-child {
		border-bottom: 0;
	}

	.pick-btn {
		appearance: none;
		width: 100%;
		border: 0;
		background: var(--surface);
		text-align: left;
		padding: 10px 12px;
		display: grid;
		grid-template-columns: 44px 1fr;
		align-items: center;
		gap: 12px;
		cursor: pointer;
		transition: background-color 0.12s;
	}

	.pick-btn:hover,
	.pick-btn:active {
		background: var(--surface-subtle);
	}

	.pick-name {
		font: 600 15px/1.25 var(--font-display);
		color: var(--ink);
	}

	.pick-meta {
		font: 400 12px/1.3 var(--font-sans);
		color: var(--ink-muted);
	}

	@media (min-width: 720px) {
		.day-row {
			grid-template-columns: 76px 1fr 42px;
			padding: 15px 18px;
		}
	}
</style>
