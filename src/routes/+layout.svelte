<script lang="ts">
	import type { LayoutProps } from './$types';
	import { afterNavigate, beforeNavigate, onNavigate, refreshAll, snapshot } from '$app/navigation';
	import { navigating, page, updated } from '$app/state';
	import Skeleton from '#lib/components/Skeleton.svelte';
	import { addDays, formatWeekRange } from '#lib/dates.ts';
	import displayFont from '@fontsource/bricolage-grotesque/files/bricolage-grotesque-latin-700-normal.woff2?url';
	import bodyFont from '@fontsource/inter/files/inter-latin-500-normal.woff2?url';
	import './app.css';

	let { data, children }: LayoutProps = $props();

	let scroller = $state<HTMLElement>();
	let leftAt: number | undefined;
	beforeNavigate(({ willUnload, to }) => {
		leftAt ??= scroller?.scrollTop;
		// A new deploy is live: do a full load on the next tap so chunk hashes stay in sync.
		if (updated.current && !willUnload && to?.url) location.href = to.url.href;
	});
	snapshot({
		id: 'scroll',
		capture: () => leftAt ?? scroller?.scrollTop ?? 0,
		restore: (top: number) => scroller?.scrollTo(0, top)
	});
	afterNavigate(({ type, from, to }) => {
		leftAt = undefined;
		if (type === 'link' || (type === 'goto' && from?.url.pathname !== to?.url.pathname)) {
			scroller?.scrollTo(0, 0);
		}
		if (document.activeElement === document.body) scroller?.focus({ preventScroll: true });
	});

	// Show skeleton shapes if moving to another page takes over 100ms.
	let loading = $state(false);
	$effect(() => {
		const { to, type } = navigating;
		if (!to || (type !== 'link' && type !== 'popstate')) return;
		if (to.url.pathname === page.url.pathname) return;
		const timer = setTimeout(() => (loading = true), 100);
		return () => {
			clearTimeout(timer);
			loading = false;
		};
	});

	// Refresh data and check for new deploys when returning from background.
	function onVisible() {
		if (document.visibilityState !== 'visible') return;
		if (data.user) void refreshAll();
		void updated.check().then((changed) => {
			if (changed) location.reload();
		});
	}

	// Crossfade pages while keeping the header pinned.
	onNavigate((navigation) => {
		if (!document.startViewTransition || navigation.to?.url.pathname === page.url.pathname) return;
		return new Promise((resolve) => {
			document.startViewTransition(async () => {
				resolve();
				await navigation.complete;
			});
		});
	});

	const activePath = $derived((navigating.to?.url ?? page.url).pathname);
	const isLogin = $derived(activePath === '/login');
	const weekQuery = $derived(`?week=${data.weekStart}`);
	const prevWeek = $derived(addDays(data.weekStart, -7));
	const nextWeek = $derived(addDays(data.weekStart, 7));
	const isCurrentWeek = $derived(data.weekStart === data.currentWeekStart);
	const weekNavBase = $derived(activePath.startsWith('/recipes') ? '/' : activePath);
</script>

<svelte:head>
	<link rel="preload" href={displayFont} as="font" type="font/woff2" crossorigin="anonymous" />
	<link rel="preload" href={bodyFont} as="font" type="font/woff2" crossorigin="anonymous" />
</svelte:head>

<svelte:document onvisibilitychange={onVisible} />

{#if isLogin}
	<div class="scroll" tabindex="-1" bind:this={scroller}>
		{@render children()}
	</div>
{:else}
	<div class="app-shell">
		<div class="header-chrome">
			<header class="app-header">
				<div class="header-top">
					<a class="brand" href="/{weekQuery}">
						<span class="brand-mark" aria-hidden="true">
							<svg width="16" height="16" viewBox="0 0 64 64" fill="none">
								<rect x="16" y="13" width="3.5" height="14" rx="1.75" fill="#fff" />
								<rect x="21.5" y="13" width="3.5" height="14" rx="1.75" fill="#fff" />
								<rect x="27" y="13" width="3.5" height="14" rx="1.75" fill="#fff" />
								<rect x="16" y="24.5" width="14.5" height="7" rx="3.5" fill="#fff" />
								<rect x="20.25" y="29.5" width="6" height="21.5" rx="3" fill="#fff" />
								<path
									d="M42 13c-3.8 0-6.5 3.5-6.5 9.5v12h5v14.75a2.75 2.75 0 0 0 5.5 0V16.5A3.5 3.5 0 0 0 42 13Z"
									fill="#fff"
								/>
							</svg>
						</span>
						<span>Meals</span>
					</a>

					<div class="header-right">
						<div class="week-controls">
							<div class="week-nav" aria-label="Week">
								<a
									class="week-arrow"
									href="{weekNavBase}?week={prevWeek}"
									aria-label="Previous week"
								>
									‹
								</a>
								<span class="week-range">{formatWeekRange(data.weekStart)}</span>
								<a class="week-arrow" href="{weekNavBase}?week={nextWeek}" aria-label="Next week">
									›
								</a>
							</div>
							{#if !isCurrentWeek}
								<a class="today-link" href="{weekNavBase}?week={data.currentWeekStart}">Today</a>
							{/if}
						</div>
						<a
							class="header-link"
							class:active={activePath.startsWith('/recipes')}
							aria-current={activePath.startsWith('/recipes') ? 'page' : undefined}
							href="/recipes{weekQuery}"
						>
							Recipes
						</a>
					</div>
				</div>

				<nav class="step-tabs" aria-label="Stages" data-sveltekit-preload-code="eager">
					<a
						class="step-tab"
						class:active={activePath === '/'}
						aria-current={activePath === '/' ? 'page' : undefined}
						href="/{weekQuery}"
					>
						<span class="num">1</span>Plan
					</a>
					<a
						class="step-tab"
						class:active={activePath === '/check'}
						aria-current={activePath === '/check' ? 'page' : undefined}
						href="/check{weekQuery}"
					>
						<span class="num">2</span>Check
					</a>
					<a
						class="step-tab"
						class:active={activePath === '/shop'}
						aria-current={activePath === '/shop' ? 'page' : undefined}
						href="/shop{weekQuery}"
					>
						<span class="num">3</span>Shop
						{#if data.needCount > 0}
							<span class="tab-count">{data.needCount}</span>
						{/if}
					</a>
				</nav>
			</header>
		</div>

		<div class="scroll" tabindex="-1" bind:this={scroller}>
			{#if loading}
				<Skeleton />
			{:else}
				<main class="page-body">
					{@render children()}
				</main>
			{/if}
		</div>
	</div>
{/if}
