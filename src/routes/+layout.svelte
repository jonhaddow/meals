<script lang="ts">
	import type { LayoutProps } from './$types';
	import './app.css';
	import { navigating, page } from '$app/state';
	import { addDays, formatWeekRange } from '#lib/dates.ts';

	let { data, children }: LayoutProps = $props();

	const activePath = $derived((navigating.to?.url ?? page.url).pathname);
	const isLogin = $derived(activePath === '/login');
	const weekQuery = $derived(`?week=${data.weekStart}`);
	const prevWeek = $derived(addDays(data.weekStart, -7));
	const nextWeek = $derived(addDays(data.weekStart, 7));
</script>

{#if isLogin}
	{@render children()}
{:else}
	<div class="app-shell">
		<header class="app-header">
			<div class="header-top">
				<div class="brand-wrap">
					<a class="brand" href="/{weekQuery}">Meals</a>
					<div class="week-nav" aria-label="Week">
						<a
							class="week-arrow"
							href="{activePath.startsWith('/recipes') ? '/' : activePath}?week={prevWeek}"
							aria-label="Previous week"
						>
							‹
						</a>
						<span>{formatWeekRange(data.weekStart)}</span>
						<a
							class="week-arrow"
							href="{activePath.startsWith('/recipes') ? '/' : activePath}?week={nextWeek}"
							aria-label="Next week"
						>
							›
						</a>
					</div>
				</div>
				<div class="header-actions">
					<a
						class="header-link"
						class:active={activePath.startsWith('/recipes')}
						href="/recipes{weekQuery}"
					>
						Recipes
					</a>
				</div>
			</div>

			<nav class="step-tabs" aria-label="Stages">
				<a class="step-tab" class:active={activePath === '/'} href="/{weekQuery}">
					<span class="num">1</span>Plan
				</a>
				<a class="step-tab" class:active={activePath === '/check'} href="/check{weekQuery}">
					<span class="num">2</span>Check
				</a>
				<a class="step-tab" class:active={activePath === '/shop'} href="/shop{weekQuery}">
					<span class="num">3</span>Shop
					{#if data.needCount > 0}
						<span>({data.needCount})</span>
					{/if}
				</a>
			</nav>
		</header>
		<div class="perf" aria-hidden="true"></div>

		<main class="page-body">
			{@render children()}
		</main>
	</div>
{/if}
