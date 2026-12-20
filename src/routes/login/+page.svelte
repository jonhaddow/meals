<script lang="ts">
	import type { PageProps } from './$types';
	import { dev } from '$app/env';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>Sign in · Meals</title>
</svelte:head>

<div class="login-shell">
	<div class="login-top">
		<div class="login-meta">
			<span>Order ticket</span>
			<span>No. 01</span>
		</div>
		<h1 class="login-title">Meals</h1>
		<div class="login-preview">
			<div><span>01 / PLAN</span><span>7-day menu</span></div>
			<div><span>02 / CHECK</span><span>kitchen stock</span></div>
			<div><span>03 / SHOP</span><span>need list</span></div>
		</div>
	</div>
	<div class="perf" aria-hidden="true"></div>

	<div class="login-bottom">
		<div class="login-content">
			<p class="login-copy">
				Weekly dinners, cupboard check, and a plain tick-off list for the household.
			</p>

			{#if data.error}
				<p class="error-banner">{data.error}</p>
			{/if}

			<a class="google-btn" href="/auth/google?next={encodeURIComponent(data.next)}">
				<span class="g-mark" aria-hidden="true">G</span>
				Sign in with Google
			</a>

			{#if dev && data.devUsers.length > 0}
				<div class="dev-box">
					<span class="section-title">Local dev sign-in</span>
					<div class="dev-list">
						{#each data.devUsers as u (u.email)}
							<form method="POST" action="?/dev">
								<input type="hidden" name="email" value={u.email} />
								<input type="hidden" name="next" value={data.next} />
								<button class="btn-outline" type="submit">Sign in as {u.name}</button>
							</form>
						{/each}
					</div>
				</div>
			{/if}
		</div>

		<div class="login-foot">
			<span>Invite only</span>
			<span>Mon–Sun</span>
		</div>
	</div>
</div>

<style>
	.login-shell {
		min-height: 100dvh;
		max-width: 560px;
		margin: 0 auto;
		display: flex;
		flex-direction: column;
		background: var(--paper);
	}

	.login-top {
		background: var(--cobalt);
		color: #fff;
		padding: calc(26px + env(safe-area-inset-top)) 22px 30px;
		display: flex;
		flex-direction: column;
		gap: 20px;
	}

	.login-meta {
		display: flex;
		justify-content: space-between;
		font: 500 11px/1 var(--font-mono);
		letter-spacing: 0.1em;
		text-transform: uppercase;
		opacity: 0.85;
		padding-bottom: 12px;
		border-bottom: 1px dashed rgba(255, 255, 255, 0.4);
	}

	.login-title {
		font: 700 54px/0.92 var(--font-slab);
		letter-spacing: -0.02em;
		margin: 0;
	}

	.login-preview {
		display: flex;
		flex-direction: column;
		gap: 7px;
		padding-top: 12px;
		border-top: 1px dashed rgba(255, 255, 255, 0.4);
		font: 400 12px/1.3 var(--font-mono);
		opacity: 0.94;
	}

	.login-preview div {
		display: flex;
		justify-content: space-between;
	}

	.login-bottom {
		flex: 1;
		padding: 30px 22px calc(26px + env(safe-area-inset-bottom));
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		gap: 28px;
	}

	.login-content {
		display: flex;
		flex-direction: column;
		gap: 18px;
	}

	.login-copy {
		font: 500 17px/1.4 var(--font-slab);
		color: var(--ink);
		margin: 0;
	}

	.google-btn {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 10px;
		width: 100%;
		background: var(--cobalt);
		color: #fff;
		border: 1px solid var(--cobalt-deep);
		border-radius: var(--radius);
		padding: 14px 16px;
		font: 600 13px/1 var(--font-mono);
		letter-spacing: 0.02em;
		text-decoration: none;
	}

	.g-mark {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 20px;
		height: 20px;
		background: #fff;
		color: var(--cobalt);
		border-radius: 2px;
		font: 700 13px/1 var(--font-sans);
	}

	.dev-box {
		display: flex;
		flex-direction: column;
		gap: 8px;
		padding-top: 12px;
		border-top: 1px dashed var(--rule);
	}

	.dev-list {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}

	.login-foot {
		font: 400 11px/1 var(--font-mono);
		color: var(--ink-muted);
		letter-spacing: 0.06em;
		text-transform: uppercase;
		padding-top: 12px;
		border-top: 1px dashed var(--rule);
		display: flex;
		justify-content: space-between;
	}

	@media (min-width: 600px) {
		.login-shell {
			border-left: 1px solid var(--rule);
			border-right: 1px solid var(--rule);
		}
	}
</style>
