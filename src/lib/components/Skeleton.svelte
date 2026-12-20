<div class="page-body" aria-busy="true" aria-label="Loading">
	<span class="bone strip"></span>
	<div class="ticket-group">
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
		height: 32px;
	}
	.skel-row {
		display: grid;
		grid-template-columns: 44px 1fr;
		gap: 10px;
		padding: 12px 11px;
		border-bottom: 1px dashed var(--rule-soft);
	}
	.skel-row:last-child {
		border-bottom: 0;
	}
	.day {
		height: 22px;
	}
	.line {
		height: 22px;
		width: 72%;
	}
</style>
