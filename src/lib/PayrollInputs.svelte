<script>
	import { payrollDefaults } from './payroll.js';

	/** @type {import('./payroll.js').PayrollOptions} */
	export let options = { ...payrollDefaults };
</script>

<label>
	<span>Roth 401(k) (%)</span>
	<input type="number" min="0" max="100" step="0.01" bind:value={options.rothPercent} />
</label>

<details>
	<summary>Payslip adjustments</summary>
	<label>
		<span>Other after-tax deductions per paycheck ($)</span>
		<input type="number" min="0" step="0.01" bind:value={options.otherAfterTax} />
	</label>
	<label>
		<span>Taxable non-cash income per paycheck ($)</span>
		<input type="number" min="0" step="0.01" bind:value={options.imputedIncome} />
	</label>
	<label>
		<span>Federal withholding per paycheck ($)</span>
		<input type="number" min="0" step="0.01" placeholder="Estimate" bind:value={options.federalWithholding} />
	</label>
	<label>
		<span>State withholding per paycheck ($)</span>
		<input type="number" min="0" step="0.01" placeholder="Estimate" bind:value={options.stateWithholding} />
	</label>
	<label>
		<span>Paychecks with pre-tax benefits per year</span>
		<input type="number" min="1" max="26" step="1" bind:value={options.benefitChecks} />
	</label>
	{#if options.benefitChecks < 26}
		<label>
			<span>Other after-tax deductions on checks without benefits ($)</span>
			<input type="number" min="0" step="0.01" placeholder="Use regular amount" bind:value={options.skippedAfterTax} />
		</label>
		<label>
			<span>Federal withholding on checks without benefits ($)</span>
			<input type="number" min="0" step="0.01" placeholder="Use regular withholding" bind:value={options.skippedFederal} />
		</label>
		<label>
			<span>State withholding on checks without benefits ($)</span>
			<input type="number" min="0" step="0.01" placeholder="Use regular withholding" bind:value={options.skippedState} />
		</label>
	{/if}
	<label>
		<span>Net bonus as a percentage of gross (%)</span>
		<input type="number" min="0" max="100" step="0.01" placeholder="Optional" bind:value={options.bonusNetPercent} />
	</label>
</details>

<style>
	label {
		display: grid;
		gap: 0.35rem;
		margin-bottom: 0.75rem;
	}
	label span, summary {
		color: var(--color-text-secondary);
		font-size: 0.85rem;
	}
	details {
		margin-bottom: 1rem;
	}
	summary {
		cursor: pointer;
		margin-bottom: 0.75rem;
	}
	input {
		width: 100%;
		box-sizing: border-box;
		padding: 0.6rem;
		border: 1px solid var(--color-border);
		border-radius: 6px;
		background: var(--color-surface);
		color: var(--color-text-primary);
	}
</style>
