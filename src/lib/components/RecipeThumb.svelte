<script lang="ts">
	interface Props {
		id: number;
		name: string;
		imageUrl: string | null;
		size?: 'sm' | 'md';
	}

	let { id, name, imageUrl, size = 'sm' }: Props = $props();
	let broken = $state(false);

	// Strict nonce CSP blocks inline onerror on SSR elements; attach listener on mount.
	function onImgError(img: HTMLImageElement) {
		const handler = () => (broken = true);
		img.addEventListener('error', handler);
		return () => img.removeEventListener('error', handler);
	}

	const palette = ['#2d6a4f', '#4a6b53', '#8c5a2b', '#4d6b3c', '#3d5a6c'];
	const bg = $derived(palette[id % palette.length]);
	const initials = $derived(
		name
			.split(/\s+/)
			.filter(Boolean)
			.slice(0, 2)
			.map((w) => w[0]?.toUpperCase() ?? '')
			.join('')
	);
</script>

<span class="thumb" class:md={size === 'md'} style="background:{bg}" aria-hidden="true">
	{#if imageUrl && !broken}
		<img src={imageUrl} alt="" loading="lazy" {@attach onImgError} />
	{:else}
		{initials}
	{/if}
</span>

<style>
	.thumb {
		width: 44px;
		height: 44px;
		border-radius: 10px;
		border: 1px solid var(--border);
		overflow: hidden;
		display: flex;
		align-items: center;
		justify-content: center;
		font: 700 13px/1 var(--font-display);
		color: #fff;
		flex-shrink: 0;
	}

	.thumb.md {
		width: 56px;
		height: 56px;
		border-radius: 11px;
		font-size: 16px;
	}

	.thumb img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
	}
</style>
