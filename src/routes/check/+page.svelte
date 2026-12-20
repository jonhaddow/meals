<script lang="ts">
	import type { PageProps } from './$types';
	import { enhance } from '$app/forms';
	import { afterNavigate } from '$app/navigation';
	import { SvelteMap, SvelteSet } from 'svelte/reactivity';
	import type { CombinedIngredient } from '#lib/types.ts';

	let { data }: PageProps = $props();

	let staplesOpen = $state(false);
	let actionError = $state<string | null>(null);
	const overrides = new SvelteMap<string, boolean>();
	const pending = new SvelteSet<string>();

	afterNavigate(() => {
		overrides.clear();
		pending.clear();
		actionError = null;
	});

	const resolvedItems = $derived(
		data.items.map((item) => ({
			...item,
			have: overrides.has(item.itemKey) ? overrides.get(item.itemKey)! : item.have
		}))
	);

	const fresh = $derived(resolvedItems.filter((i) => i.group === 'fresh'));
	const cupboard = $derived(resolvedItems.filter((i) => i.group === 'cupboard'));
	const staples = $derived(resolvedItems.filter((i) => i.group === 'staple'));
	const haveCount = $derived(resolvedItems.filter((i) => i.have).length);
	const needCount = $derived(resolvedItems.filter((i) => !i.have).length + data.extras.length);
</script>

<svelte:head>
	<title>Check · Meals</title>
</svelte:head>

<div class="summary-strip">
	<span>Tick what you already have</span>
	<span>{haveCount} have · {needCount} need</span>
</div>

{#if actionError}
	<p class="error-banner">{actionError}</p>
{/if}

{#snippet groupBlock(title: string, rows: CombinedIngredient[], collapsible?: boolean)}
	<div class="ticket-group">
		<div class="group-head">
			<span>{title}</span>
			{#if collapsible}
				<button type="button" class="group-action" onclick={() => (staplesOpen = !staplesOpen)}>
					{staplesOpen ? 'Hide' : `Show ${rows.length}`}
				</button>
			{:else}
				<span>{rows.length} items</span>
			{/if}
		</div>

		{#if !collapsible || staplesOpen}
			{#each rows as item (item.itemKey)}
				<div class="check-item" class:is-checked={item.have}>
					<form
						style="flex: 1; display: flex; min-width: 0;"
						method="POST"
						action="?/toggleHave&week={data.weekStart}"
						use:enhance={({ cancel }) => {
							if (pending.has(item.itemKey)) {
								cancel();
								return;
							}
							const next = !item.have;
							actionError = null;
							pending.add(item.itemKey);
							overrides.set(item.itemKey, next);
							return async ({ result, update }) => {
								try {
									if (result.type === 'failure' || result.type === 'error') {
										overrides.delete(item.itemKey);
										actionError = 'Could not save change.';
										return;
									}
									await update({ reset: false });
									overrides.delete(item.itemKey);
								} finally {
									pending.delete(item.itemKey);
								}
							};
						}}
					>
						<input type="hidden" name="weekStart" value={data.weekStart} />
						<input type="hidden" name="itemKey" value={item.itemKey} />
						<input type="hidden" name="have" value={item.have ? '0' : '1'} />
						<button class="check-row" type="submit" aria-pressed={item.have}>
							<span class="check-box" aria-hidden="true">{item.have ? '✓' : ''}</span>
							<span class="item-main">
								<span class="item-name">
									{item.name}
									{#if item.optionalOnly}<span class="opt-tag">(opt)</span>{/if}
								</span>
								<span class="item-src">{item.sources.join(', ')}</span>
							</span>
							{#if item.qtyLabel}
								<span class="item-qty">{item.qtyLabel}</span>
							{/if}
						</button>
					</form>
				</div>
			{/each}
		{/if}
	</div>
{/snippet}

{#if data.items.length === 0}
	<div class="ticket-group">
		<div class="empty-note">
			No recipe ingredients planned this week yet. Add recipes on Plan, or add extras below.
		</div>
	</div>
{:else}
	{#if fresh.length > 0}
		{@render groupBlock('Fresh', fresh)}
	{/if}
	{#if cupboard.length > 0}
		{@render groupBlock('Cupboard', cupboard)}
	{/if}
	{#if staples.length > 0}
		{@render groupBlock('Staples (usually have)', staples, true)}
	{/if}
{/if}

{#if data.extras.length > 0}
	<div class="ticket-group">
		<div class="group-head">
			<span>Extras</span>
			<span>{data.extras.length}</span>
		</div>
		{#each data.extras as extra (extra.id)}
			<div class="check-item">
				<div class="check-row" style="cursor: default;">
					<span class="check-box" style="visibility: hidden;"></span>
					<span class="item-main">
						<span class="item-name">{extra.label}</span>
						<span class="item-src">Extra</span>
					</span>
				</div>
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
	</div>
{/if}

<form
	class="extra-form"
	method="POST"
	action="?/addExtra&week={data.weekStart}"
	use:enhance={() => {
		return async ({ update }) => {
			await update();
		};
	}}
>
	<input type="hidden" name="weekStart" value={data.weekStart} />
	<input
		class="text-input"
		type="text"
		name="label"
		placeholder="Add extra (e.g. milk, bread)"
		required
	/>
	<button class="btn-outline" type="submit">Add</button>
</form>

<a class="btn-primary" href="/shop?week={data.weekStart}">Open shop list →</a>

<style>
	.opt-tag {
		font: 400 11px/1 var(--font-mono);
		color: var(--ink-muted);
		margin-left: 4px;
	}
</style>
