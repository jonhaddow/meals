<div class="page-body" aria-busy="true" aria-label="Loading">
	<span class="bone strip"></span>
	<div class="card">
		{#each { length: 6 }, i (i)}
			<div class="skel-row">
				<span class="bone day"></span>
				<span class="bone line"></span>
			</div>
		{/each}
	</div>
</div>

<style>
	.strip {
		height: 42px;
		border-radius: var(--radius);
	}
	.skel-row {
		display: grid;
		grid-template-columns: 48px 1fr;
		gap: 12px;
		padding: 14px;
		border-bottom: 1px solid var(--border-soft);
	}
	.skel-row:last-child {
		border-bottom: 0;
	}
	.day {
		height: 22px;
	}
	.line {
		height: 22px;
		width: 68%;
	}
</style>
