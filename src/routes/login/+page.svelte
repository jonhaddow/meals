<script lang="ts">
	import type { PageProps } from './$types';
	import { dev } from '$app/env';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>Sign in · Meals</title>
</svelte:head>

<main class="login-shell">
	<div class="card login-card">
		<div class="login-brand">
			<span class="login-mark" aria-hidden="true">
				<svg width="26" height="26" viewBox="0 0 64 64" fill="none">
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
			<h1 class="login-title">Meals</h1>
			<p class="login-copy">Weekly dinners, kitchen stock check, and a simple shopping list.</p>
		</div>

		<div class="login-steps">
			<div class="login-step">
				<span class="step-dot">1</span>
				<span>Plan the week</span>
			</div>
			<div class="login-step">
				<span class="step-dot">2</span>
				<span>Check kitchen</span>
			</div>
			<div class="login-step">
				<span class="step-dot">3</span>
				<span>Tick off shop</span>
			</div>
		</div>

		{#if data.error}
			<p class="error-banner" role="alert">{data.error}</p>
		{/if}

		<a class="google-btn" href="/auth/google?next={encodeURIComponent(data.next)}">
			<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
				<path
					fill="currentColor"
					d="M21.35 11.1H12v2.98h5.35c-.23 1.45-1.66 4.25-5.35 4.25-3.22 0-5.85-2.67-5.85-5.96S8.78 6.41 12 6.41c1.83 0 3.06.78 3.76 1.45l2.57-2.47C16.69 3.85 14.55 2.9 12 2.9 6.98 2.9 2.9 6.98 2.9 12s4.08 9.1 9.1 9.1c5.25 0 8.73-3.69 8.73-8.89 0-.6-.07-1.06-.15-1.51z"
				/>
			</svg>
			Sign in with Google
		</a>

		{#if dev && data.devUsers.length > 0}
			<div class="dev-box">
				<span class="section-kicker">Local dev sign-in</span>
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

		<div class="login-foot">
			<span>Household invite only</span>
			<span>Mon–Sun</span>
		</div>
	</div>
</main>

<style>
	.login-shell {
		min-height: 100%;
		padding: calc(28px + env(safe-area-inset-top)) 16px calc(28px + env(safe-area-inset-bottom));
		display: flex;
		align-items: center;
		justify-content: center;
		background: var(--bg);
	}

	.login-card {
		width: 100%;
		max-width: 420px;
		padding: 28px 24px 22px;
		display: flex;
		flex-direction: column;
		gap: 20px;
	}

	.login-brand {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 10px;
	}

	.login-mark {
		width: 44px;
		height: 44px;
		border-radius: 12px;
		background: var(--accent);
		display: inline-flex;
		align-items: center;
		justify-content: center;
	}

	.login-title {
		font: 700 34px/1 var(--font-display);
		letter-spacing: -0.03em;
		color: var(--accent-ink);
		margin: 0;
	}

	.login-copy {
		font: 400 15px/1.5 var(--font-sans);
		color: var(--ink-muted);
		margin: 0;
	}

	.login-steps {
		display: flex;
		flex-direction: column;
		gap: 8px;
		padding: 14px;
		border-radius: var(--radius-sm);
		background: var(--surface-subtle);
		border: 1px solid var(--border-soft);
	}

	.login-step {
		display: flex;
		align-items: center;
		gap: 10px;
		font: 500 13px/1.2 var(--font-sans);
		color: var(--ink);
	}

	.step-dot {
		width: 22px;
		height: 22px;
		border-radius: var(--radius-pill);
		background: var(--accent-tint);
		color: var(--accent-ink);
		font: 700 11px/1 var(--font-display);
		display: inline-flex;
		align-items: center;
		justify-content: center;
	}

	.google-btn {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 10px;
		width: 100%;
		min-height: 48px;
		background: var(--accent);
		color: #fff;
		border: 1px solid transparent;
		border-radius: var(--radius);
		padding: 13px 16px;
		font: 600 14px/1 var(--font-sans);
		text-decoration: none;
		transition: background-color 0.14s;
	}

	.google-btn:hover {
		background: var(--accent-hover);
	}

	.dev-box {
		display: flex;
		flex-direction: column;
		gap: 8px;
		padding-top: 14px;
		border-top: 1px solid var(--border-soft);
	}

	.dev-list {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}

	.login-foot {
		font: 500 12px/1 var(--font-sans);
		color: var(--ink-faint);
		padding-top: 14px;
		border-top: 1px solid var(--border-soft);
		display: flex;
		justify-content: space-between;
	}
</style>
