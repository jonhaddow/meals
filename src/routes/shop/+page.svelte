<script lang="ts">
	import type { PageProps } from './$types';
	import { enhance } from '$app/forms';
	import { afterNavigate } from '$app/navigation';
	import { SvelteMap, SvelteSet } from 'svelte/reactivity';

	let { data }: PageProps = $props();

	let actionError = $state<string | null>(null);
	const itemOverrides = new SvelteMap<string, boolean>();
	const extraOverrides = new SvelteMap<number, boolean>();
	const pendingItems = new SvelteSet<string>();
	const pendingExtras = new SvelteSet<number>();

	afterNavigate(() => {
		itemOverrides.clear();
		extraOverrides.clear();
		pendingItems.clear();
		pendingExtras.clear();
		actionError = null;
	});

	const resolvedNeeded = $derived(
		data.needed.map((i) => ({
			...i,
			bought: itemOverrides.has(i.itemKey) ? itemOverrides.get(i.itemKey)! : i.bought
		}))
	);

	const resolvedExtras = $derived(
		data.extras.map((e) => ({
			...e,
			bought: extraOverrides.has(e.id) ? extraOverrides.get(e.id)! : e.bought
		}))
	);

	const totalCount = $derived(resolvedNeeded.length + resolvedExtras.length);
	const tickedCount = $derived(
		resolvedNeeded.filter((i) => i.bought).length + resolvedExtras.filter((e) => e.bought).length
	);
</script>

<svelte:head>
	<title>Shop · Meals</title>
</svelte:head>

<div class="summary-strip">
	<span>Need list</span>
	<span>{tickedCount} / {totalCount} ticked</span>
</div>

{#if actionError}
	<p class="error-banner">{actionError}</p>
{/if}

<div class="ticket-group">
	<div class="group-head">
		<span>To buy</span>
		<span>from Check + extras</span>
	</div>

	{#if totalCount === 0}
		<div class="empty-note">Nothing needed — everything is marked as in the kitchen.</div>
	{:else}
		{#each resolvedNeeded as item (item.itemKey)}
			<div class="check-item" class:is-checked={item.bought}>
				<form
					style="flex: 1; display: flex; min-width: 0;"
					method="POST"
					action="?/toggleBought&week={data.weekStart}"
					use:enhance={({ cancel }) => {
						if (pendingItems.has(item.itemKey)) {
							cancel();
							return;
						}
						const next = !item.bought;
						actionError = null;
						pendingItems.add(item.itemKey);
						itemOverrides.set(item.itemKey, next);
						return async ({ result, update }) => {
							try {
								if (result.type === 'failure' || result.type === 'error') {
									itemOverrides.delete(item.itemKey);
									actionError = 'Could not save change.';
									return;
								}
								await update({ reset: false });
								itemOverrides.delete(item.itemKey);
							} finally {
								pendingItems.delete(item.itemKey);
							}
						};
					}}
				>
					<input type="hidden" name="weekStart" value={data.weekStart} />
					<input type="hidden" name="itemKey" value={item.itemKey} />
					<input type="hidden" name="bought" value={item.bought ? '0' : '1'} />
					<button class="check-row" type="submit" aria-pressed={item.bought}>
						<span class="check-box" aria-hidden="true">{item.bought ? '✓' : ''}</span>
						<span class="item-main">
							<span class="item-name">{item.name}</span>
							<span class="item-src">{item.sources.join(', ')}</span>
						</span>
						{#if item.qtyLabel}
							<span class="item-qty">{item.qtyLabel}</span>
						{/if}
					</button>
				</form>
			</div>
		{/each}

		{#each resolvedExtras as extra (extra.id)}
			<div class="check-item" class:is-checked={extra.bought}>
				<form
					style="flex: 1; display: flex; min-width: 0;"
					method="POST"
					action="?/toggleExtra&week={data.weekStart}"
					use:enhance={({ cancel }) => {
						if (pendingExtras.has(extra.id)) {
							cancel();
							return;
						}
						const next = !extra.bought;
						actionError = null;
						pendingExtras.add(extra.id);
						extraOverrides.set(extra.id, next);
						return async ({ result, update }) => {
							try {
								if (result.type === 'failure' || result.type === 'error') {
									extraOverrides.delete(extra.id);
									actionError = 'Could not save change.';
									return;
								}
								await update({ reset: false });
								extraOverrides.delete(extra.id);
							} finally {
								pendingExtras.delete(extra.id);
							}
						};
					}}
				>
					<input type="hidden" name="id" value={extra.id} />
					<input type="hidden" name="bought" value={extra.bought ? '0' : '1'} />
					<button class="check-row" type="submit" aria-pressed={extra.bought}>
						<span class="check-box" aria-hidden="true">{extra.bought ? '✓' : ''}</span>
						<span class="item-main">
							<span class="item-name">{extra.label}</span>
							<span class="item-src">Extra</span>
						</span>
					</button>
				</form>
				<form
					method="POST"
					action="?/removeExtra&week={data.weekStart}"
					use:enhance
					style="display: flex;"
				>
					<input type="hidden" name="id" value={extra.id} />
					<button class="row-del" type="submit" aria-label="Remove {extra.label}">×</button>
				</form>
			</div>
		{/each}
	{/if}
</div>

<form class="extra-form" method="POST" action="?/addExtra&week={data.weekStart}" use:enhance>
	<input type="hidden" name="weekStart" value={data.weekStart} />
	<input class="text-input" type="text" name="label" placeholder="Add extra item…" required />
	<button class="btn-outline" type="submit">Add</button>
</form>
