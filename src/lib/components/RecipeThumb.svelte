<script lang="ts">
	interface Props {
		id: number;
		name: string;
		imageUrl: string | null;
	}

	let { id, name, imageUrl }: Props = $props();
	let broken = $state(false);

	// Strict nonce CSP blocks inline onerror on SSR elements; attach listener on mount.
	function onImgError(img: HTMLImageElement) {
		const handler = () => (broken = true);
		img.addEventListener('error', handler);
		return () => img.removeEventListener('error', handler);
	}

	const palette = ['#1a45b8', '#115e59', '#3f6212', '#9a3412', '#475569'];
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

<span class="thumb" style="background:{bg}" aria-hidden="true">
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
</style>
