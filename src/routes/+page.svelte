<script lang="ts">
	import type { PageProps } from './$types';
	import { enhance } from '$app/forms';
	import { SvelteSet } from 'svelte/reactivity';
	import type { PlanSlot } from '#lib/types.ts';

	let { data }: PageProps = $props();

	let pickerDay = $state<number | null>(null);
	let slot = $state<PlanSlot>('main');
	let search = $state('');
	let customText = $state('');
	let saveQuick = $state(false);
	let skipShop = $state(false);
	let managingQuick = $state(false);
	let formError = $state<string | null>(null);
	const brokenImages = new SvelteSet<number>();

	function handleImgError(id: number) {
		return (img: HTMLImageElement) => {
			const onError = () => brokenImages.add(id);
			img.addEventListener('error', onError);
			return () => img.removeEventListener('error', onError);
		};
	}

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
			(map[e.day] ??= []).push(e);
		}
		return map;
	});

	const plannedDays = $derived(
		data.days.filter((d) => (entriesByDay[d.index]?.length ?? 0) > 0).length
	);

	const filteredRecipes = $derived.by(() => {
		const q = search.trim().toLowerCase();
		const list = q ? data.recipes.filter((r) => r.name.toLowerCase().includes(q)) : data.recipes;
		return list.slice(0, 40);
	});

	function openPicker(dayIndex: number) {
		pickerDay = dayIndex;
		slot = 'main';
		search = '';
		customText = '';
		saveQuick = false;
		skipShop = false;
		managingQuick = false;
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
	<span class="section-title">Week menu</span>
	<span class="section-meta">{plannedDays} / 7 planned</span>
</div>

<div class="day-list">
	{#each data.days as day (day.index)}
		{@const items = entriesByDay[day.index] ?? []}
		<div class="day-row">
			<div class="day-label">
				<span class="day-name">{day.name}</span>
				<span class="day-date">{day.dayNum}</span>
			</div>
			<div class="day-entries">
				{#if items.length === 0}
					<button class="day-empty-btn" type="button" onclick={() => openPicker(day.index)}>
						— tap + to fill
					</button>
				{:else}
					{#each items as entry (entry.id)}
						<div class="entry-line">
							<div class="entry-text">
								{#if entry.slot === 'kids'}
									<span class="badge-chip kids">Kids: {entry.label}</span>
								{:else if entry.recipeId != null}
									<a class="meal-link" href="/recipes/{entry.recipeId}?week={data.weekStart}">
										{entry.label}
									</a>
								{:else}
									<div class="meal-name">{entry.label}</div>
									<span class="badge-chip">Quick meal</span>
								{/if}
							</div>
							<form method="POST" action="?/removeEntry&week={data.weekStart}" use:enhance>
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
							placeholder="Quick food (e.g. Pizza, Oven chips)"
						/>
						<button class="btn-outline" type="submit">Add</button>
					</div>
					<label class="save-quick">
						<input type="checkbox" name="saveQuick" value="1" bind:checked={saveQuick} />
						Save as reusable quick meal
					</label>
					{#if saveQuick}
						<label class="save-quick">
							<input type="checkbox" name="skipShop" value="1" bind:checked={skipShop} />
							Skip shopping list (e.g. Leftovers)
						</label>
					{/if}
				</form>

				{#if data.quickMeals.length > 0}
					<div class="picker-section">
						<div class="picker-section-head">
							<span class="section-title">Quick meals</span>
							<button
								type="button"
								class="group-action"
								onclick={() => (managingQuick = !managingQuick)}
							>
								{managingQuick ? 'Done' : 'Manage'}
							</button>
						</div>
						{#if managingQuick}
							<div class="ticket-group">
								{#each data.quickMeals as qm (qm.id)}
									<div class="quick-manage-row">
										<span class="quick-manage-name">{qm.label}</span>
										<div class="quick-manage-actions">
											<form
												method="POST"
												action="?/toggleQuickSkipShop&week={data.weekStart}"
												use:enhance
											>
												<input type="hidden" name="id" value={qm.id} />
												<input type="hidden" name="skipShop" value={qm.skipShop ? '0' : '1'} />
												<button
													class="row-pill"
													class:is-muted={qm.skipShop}
													type="submit"
													aria-pressed={qm.skipShop}
												>
													{qm.skipShop ? 'Skip shop' : 'On shop'}
												</button>
											</form>
											<form method="POST" action="?/deleteQuick&week={data.weekStart}" use:enhance>
												<input type="hidden" name="id" value={qm.id} />
												<button class="entry-del" type="submit" aria-label="Delete {qm.label}">
													×
												</button>
											</form>
										</div>
									</div>
								{/each}
							</div>
						{:else}
							<div class="quick-grid">
								{#each data.quickMeals as qm (qm.id)}
									<form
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
										<input type="hidden" name="label" value={qm.label} />
										<button class="quick-pick-btn" type="submit">
											{qm.label}
											{#if qm.skipShop}<span class="quick-skip-tag">no shop</span>{/if}
										</button>
									</form>
								{/each}
							</div>
						{/if}
					</div>
				{/if}

				<div class="picker-section">
					<span class="section-title">Recipes ({data.recipes.length})</span>
					<input
						class="text-input"
						type="search"
						bind:value={search}
						placeholder="Search recipes…"
					/>
					<div class="ticket-group">
						{#if filteredRecipes.length === 0}
							<div class="empty-note">
								{data.recipes.length === 0
									? 'No recipes yet — upload a cleaned JSON bundle on the Recipes tab.'
									: 'No matching recipes.'}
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
										<span class="thumb" style="background:{colorFor(rec.id)}" aria-hidden="true">
											{#if rec.imageUrl && !brokenImages.has(rec.id)}
												<img
													src={rec.imageUrl}
													alt=""
													loading="lazy"
													{@attach handleImgError(rec.id)}
												/>
											{:else}
												{initials(rec.name)}
											{/if}
										</span>
										<span class="item-main">
											<span class="pick-name">{rec.name}</span>
											{#if rec.servings}
												<span class="pick-meta">{rec.servings}</span>
											{/if}
										</span>
									</button>
								</form>
							{/each}
						{/if}
					</div>
				</div>
			</div>
		</div>
	</div>
{/if}

<style>
	.day-list {
		background: var(--surface);
		border: 1px solid var(--rule);
		border-radius: var(--radius);
	}

	.day-row {
		display: grid;
		grid-template-columns: 44px 1fr 36px;
		gap: 10px;
		align-items: start;
		padding: 11px;
		border-bottom: 1px dashed var(--rule-soft);
	}

	.day-row:last-child {
		border-bottom: 0;
	}

	.day-label {
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding-top: 2px;
	}

	.day-name {
		font: 600 11px/1 var(--font-mono);
		text-transform: uppercase;
		color: var(--cobalt-ink);
		letter-spacing: 0.05em;
	}

	.day-date {
		font: 400 11px/1 var(--font-mono);
		color: var(--ink-muted);
	}

	.day-entries {
		display: flex;
		flex-direction: column;
		gap: 7px;
		min-width: 0;
	}

	.day-empty-btn {
		appearance: none;
		border: 0;
		background: none;
		padding: 4px 0;
		text-align: left;
		font: 400 12px/1.3 var(--font-mono);
		color: #8492a6;
		cursor: pointer;
	}

	.entry-line {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 6px;
	}

	.entry-text {
		display: flex;
		flex-direction: column;
		gap: 3px;
		min-width: 0;
	}

	.meal-name,
	.meal-link {
		font: 600 16px/1.2 var(--font-slab);
		color: var(--ink);
		text-decoration: none;
	}

	.meal-link:hover {
		color: var(--cobalt-ink);
	}

	.entry-del {
		appearance: none;
		border: 0;
		background: none;
		color: var(--ink-muted);
		font: 500 17px/1 var(--font-mono);
		min-width: 32px;
		min-height: 32px;
		padding: 2px 4px;
		cursor: pointer;
	}

	.entry-del:hover {
		color: var(--danger);
	}

	.add-slot {
		appearance: none;
		border: 1px solid var(--rule);
		background: var(--paper);
		color: var(--cobalt-ink);
		width: 36px;
		height: 36px;
		border-radius: var(--radius);
		font: 600 18px/1 var(--font-mono);
		cursor: pointer;
		display: inline-flex;
		align-items: center;
		justify-content: center;
	}

	.slot-toggle {
		display: grid;
		grid-template-columns: 1fr 1fr;
		border: 1px solid var(--rule);
		border-radius: var(--radius);
		overflow: hidden;
		background: var(--surface);
	}

	.slot-btn {
		appearance: none;
		border: 0;
		padding: 9px;
		background: transparent;
		font: 600 11px/1 var(--font-mono);
		text-transform: uppercase;
		color: var(--ink-muted);
		cursor: pointer;
	}

	.slot-btn.active {
		background: var(--cobalt);
		color: #fff;
	}

	.custom-form {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	.save-quick {
		display: flex;
		align-items: center;
		gap: 6px;
		font: 400 11px/1.2 var(--font-mono);
		color: var(--ink-muted);
	}

	.picker-section {
		display: flex;
		flex-direction: column;
		gap: 7px;
	}

	.picker-section-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}

	.quick-grid {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}

	.quick-pick-btn {
		appearance: none;
		display: inline-flex;
		align-items: center;
		gap: 5px;
		border: 1px solid var(--rule);
		background: var(--surface);
		color: var(--ink);
		padding: 7px 10px;
		border-radius: var(--radius);
		font: 500 12px/1 var(--font-mono);
		cursor: pointer;
	}

	.quick-skip-tag {
		font: 400 9px/1 var(--font-mono);
		text-transform: uppercase;
		color: var(--ink-muted);
	}

	.quick-manage-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		padding: 6px 8px 6px 11px;
		border-bottom: 1px dashed var(--rule-soft);
	}

	.quick-manage-row:last-child {
		border-bottom: 0;
	}

	.quick-manage-name {
		font: 500 13px/1.2 var(--font-mono);
		color: var(--ink);
	}

	.quick-manage-actions {
		display: flex;
		align-items: center;
		gap: 4px;
	}

	.row-pill {
		appearance: none;
		min-height: 28px;
		padding: 4px 8px;
		border: 1px solid var(--cobalt-border);
		background: var(--cobalt-tint);
		color: var(--cobalt-ink);
		border-radius: 2px;
		font: 600 10px/1 var(--font-mono);
		text-transform: uppercase;
		cursor: pointer;
	}

	.row-pill.is-muted {
		border-color: var(--rule);
		background: var(--paper);
		color: var(--ink-muted);
	}

	.pick-row {
		border-bottom: 1px dashed var(--rule-soft);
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
		padding: 9px 11px;
		display: grid;
		grid-template-columns: 44px 1fr;
		align-items: center;
		gap: 10px;
		cursor: pointer;
	}

	.pick-btn:active {
		background: var(--cobalt-tint);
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
		flex-shrink: 0;
	}

	.thumb img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
	}

	.pick-name {
		font: 600 15px/1.2 var(--font-slab);
		color: var(--ink);
	}

	.pick-meta {
		font: 400 11px/1.3 var(--font-mono);
		color: var(--ink-muted);
	}
</style>
