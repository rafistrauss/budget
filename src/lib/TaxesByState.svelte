<script>
	import {
		calculateTax,
		formatAsCurrency,
		standardDeductions,
		taxRatesFilingJointly,
		taxRatesFilingJointly_City
	} from '$lib';
	import { benefitPaychecks, payrollDefaults, payrollTaxes, payrollWages, PAYCHECKS_PER_YEAR } from './payroll.js';
	import TaxesDisplay from './TaxesDisplay.svelte';

	export let /** @type {'2023'|'2024'|'2025'|'2026'|'2027'} */
		currentYear = '2023',
		currentState = 'New York',
		workState = 'New Jersey',
		/** @type {number[]} */
		yearlySalaries = [],
		/** @type {number[]} */
		contributionPercentages = [],
		/** @type {number[]} */
		health_care_fsa_contributions = [],
		/** @type {number[]} */
		dependent_care_fsa_contributions = [],
		interval,
		/** @type {number[]} */
		monthlyMedicalContributions = [0, 0],
		/** @type {number[]} */
		monthlyDentalContributions = [0, 0],
		/** @type {number[]} */
		monthlyVisionContributions = [0, 0],
		/** @type {"single"|"joint"} */
		filingStatus = 'joint';

	// Bindable computed outputs so parents can read the results (e.g. for comparison views)
	export let totalAnnualTakeHome = 0;
	export let totalMonthlyTakeHome = 0;
	export let totalBiweeklyTakeHome = 0;

	/** @type {import('./payroll.js').PayrollOptions[]} */
	export let payrollOptions = [];
	/** @type {number[]} */
	export let yearlyBonuses = [];
	/** @type {number[]} */
	export let annualTakeHomes = [];
	export let showPaycheckPreview = false;

	let priorFicaWages = 0;
	let skipBenefits = false;
	let previewPerson = 0;
	let paycheckPreview = 0;
	let previewTaxes = { socialSecurity: 0, medicare: 0 };
	/** @type {(number | null)[]} */
	let netBonuses = [];
	/** @type {number[]} */
	let federalTaxAmounts = [];
	/** @type {number[]} */
	let stateTaxAmounts = [];
	/** @type {number[]} */
	let cityTaxAmounts = [];
	/** @type {number[]} */
	let socialSecurityTaxAmounts = [];
	/** @type {number[]} */
	let medicareTaxAmounts = [];
	/** @type {number[]} */
	let taxableIncomes = [];
	let effectiveCityTaxLocation = '';
	let effectiveStateTaxLocation = '';
	/**
	 * @type {{ rates: import("$lib").TaxRate[]; }}
	 */
	let taxRate;

	$: {
		effectiveStateTaxLocation = workState || currentState;
		effectiveCityTaxLocation = currentState === 'New York' ? 'New York' : '';
		taxRate = taxRatesFilingJointly[currentYear][effectiveStateTaxLocation];

		const standard = standardDeductions[currentYear]?.[filingStatus];
		const stateDeduction = effectiveStateTaxLocation === 'New York'
			? standard?.['New York']?.state
			: effectiveStateTaxLocation === 'New Jersey' ? standard?.['New Jersey']?.state : 0;
		const results = yearlySalaries.map((salary, index) => {
			const options = payrollOptions[index] ?? payrollDefaults;
			const bonus = yearlyBonuses[index] || 0;
			const benefits = salary > 0 ? (health_care_fsa_contributions[index] || 0) +
				(dependent_care_fsa_contributions[index] || 0) +
				12 * ((monthlyMedicalContributions[index] || 0) +
					(monthlyDentalContributions[index] || 0) + (monthlyVisionContributions[index] || 0)) : 0;
			const traditional = contributionPercentages[index] || 0;
			const benefitChecks = benefitPaychecks(options.benefitChecks);
			const skippedChecks = PAYCHECKS_PER_YEAR - benefitChecks;
			const wages = payrollWages(salary, traditional, benefits, bonus, {
				...options,
				imputedIncome: (options.imputedIncome || 0) * benefitChecks / PAYCHECKS_PER_YEAR,
				otherAfterTax: ((options.otherAfterTax || 0) * benefitChecks +
					(options.skippedAfterTax ?? options.otherAfterTax ?? 0) * skippedChecks) / PAYCHECKS_PER_YEAR
			});
			const federal = salary > 0 && options.federalWithholding != null
				? options.federalWithholding * benefitChecks +
					(options.skippedFederal ?? options.federalWithholding) * skippedChecks
				: calculateTax(wages.taxable, taxRatesFilingJointly[currentYear].Federal, standard?.federal);
			const state = salary > 0 && options.stateWithholding != null
				? options.stateWithholding * benefitChecks +
					(options.skippedState ?? options.stateWithholding) * skippedChecks
				: calculateTax(wages.taxable, taxRate, stateDeduction);
			const city = effectiveCityTaxLocation
				? calculateTax(wages.taxable, taxRatesFilingJointly_City[currentYear]['New York'], standard?.['New York']?.city)
				: 0;
			// Allocate annual payroll taxes to the bonus first. The regular-pay estimate excludes the bonus cash.
			const taxes = payrollTaxes(wages.fica, bonus, currentYear);
			const annual = wages.cashBeforeTaxes - federal - state - city - taxes.socialSecurity - taxes.medicare;

			const checkBenefits = skipBenefits ? 0 : benefits / benefitChecks;
			const check = payrollWages(salary / PAYCHECKS_PER_YEAR, traditional, checkBenefits, 0, {
				...options,
				imputedIncome: skipBenefits ? 0 : options.imputedIncome,
				otherAfterTax: skipBenefits ? (options.skippedAfterTax ?? options.otherAfterTax) : options.otherAfterTax
			}, 1);
			const checkTaxes = payrollTaxes(check.fica, Math.max(0, priorFicaWages || 0), currentYear);
			const checkFederal = (skipBenefits ? options.skippedFederal : null) ??
				options.federalWithholding ?? federal / PAYCHECKS_PER_YEAR;
			const checkState = (skipBenefits ? options.skippedState : null) ??
				options.stateWithholding ?? state / PAYCHECKS_PER_YEAR;
			const preview = check.cashBeforeTaxes - checkFederal - checkState - city / PAYCHECKS_PER_YEAR -
				checkTaxes.socialSecurity - checkTaxes.medicare;
			return { ...taxes, federal, state, city, wages, annual, preview, checkTaxes };
		});

		taxableIncomes = results.map(({ wages }) => wages.taxable);
		federalTaxAmounts = results.map(({ federal }) => federal);
		stateTaxAmounts = results.map(({ state }) => state);
		cityTaxAmounts = results.map(({ city }) => city);
		socialSecurityTaxAmounts = results.map(({ socialSecurity }) => socialSecurity);
		medicareTaxAmounts = results.map(({ medicare }) => medicare);
		netBonuses = results.map(({ wages }) => wages.bonusNet);
		annualTakeHomes = results.map(({ annual }) => annual);
		totalAnnualTakeHome = annualTakeHomes.reduce((total, amount) => total + amount, 0);
		totalMonthlyTakeHome = totalAnnualTakeHome / 12;
		totalBiweeklyTakeHome = totalAnnualTakeHome / PAYCHECKS_PER_YEAR;
		paycheckPreview = results[previewPerson]?.preview ?? 0;
		previewTaxes = results[previewPerson]?.checkTaxes ?? { socialSecurity: 0, medicare: 0 };
	}
</script>

{#if currentYear === '2027'}
	<p class="taxable-label">
		2027 federal brackets and standard deductions match the
		<a
			href="https://www.cnbc.com/2026/11/05/2027-federal-tax-brackets.html"
			target="_blank"
			rel="noreferrer">IRS announcement reported by CNBC</a
		>. State and city rates and deductions use the app's 2026 assumptions. Social Security
		uses the <a href="https://www.ssa.gov/oact/COLA/cbb.html" target="_blank" rel="noreferrer"
			>announced 2027 wage base</a
		> of $192,300.
	</p>
{/if}

<!-- Take-home summary cards -->
<div class="breakdown-header">
	<h2 class="breakdown-title">Tax Breakdown</h2>
	{#if effectiveCityTaxLocation}
		<span class="breakdown-meta">{effectiveStateTaxLocation} · City: {effectiveCityTaxLocation}</span>
	{:else}
		<span class="breakdown-meta">{effectiveStateTaxLocation}</span>
	{/if}
</div>

<div class="takehome-row">
	<div class="takehome-card primary">
		<span class="takehome-label">Average Monthly Take-Home</span>
		<span class="takehome-amount">{formatAsCurrency(totalMonthlyTakeHome)}</span>
	</div>
	<div class="takehome-card">
		<span class="takehome-label">Average Biweekly Take-Home</span>
		<span class="takehome-amount">{formatAsCurrency(totalBiweeklyTakeHome)}</span>
	</div>
	<div class="takehome-card">
		<span class="takehome-label">Annual Regular Take-Home</span>
		<span class="takehome-amount">{formatAsCurrency(totalAnnualTakeHome)}</span>
	</div>
</div>

{#if showPaycheckPreview}
	{#each netBonuses as bonus, index}
		{#if bonus != null && yearlyBonuses[index] > 0}
			<p>Person {index + 1} estimated net bonus {formatAsCurrency(bonus)}</p>
		{/if}
	{/each}
	{#if yearlyBonuses.some((bonus) => bonus > 0)}
		<p class="taxable-label">Annual regular pay excludes bonus cash and assumes the bonus uses part of the payroll tax thresholds first.</p>
	{/if}
	<details>
		<summary>Preview a biweekly paycheck</summary>
		<label>Person
			<select bind:value={previewPerson}>
				{#each yearlySalaries as _, index}
					<option value={index}>Person {index + 1}</option>
				{/each}
			</select>
		</label>
		<label>Year-to-date Medicare wages before this check
			<input type="number" min="0" step="0.01" bind:value={priorFicaWages} />
		</label>
		<label><input type="checkbox" bind:checked={skipBenefits} /> Skip pre-tax benefits and imputed income</label>
		<p>Estimated net {formatAsCurrency(paycheckPreview)} · Social Security {formatAsCurrency(previewTaxes.socialSecurity)} · Medicare {formatAsCurrency(previewTaxes.medicare)}</p>
	</details>
{/if}

<!-- Per-person taxable income -->
{#if yearlySalaries.filter((s) => s > 0).length > 0}
	<div class="taxable-row">
		{#each yearlySalaries as salary, index}
			{#if salary > 0}
				<div class="taxable-item">
					<span class="taxable-label">Person {index + 1} Taxable Income</span>
					<span class="taxable-value">{formatAsCurrency(taxableIncomes[index])}</span>
				</div>
			{/if}
		{/each}
	</div>
{/if}

<!-- Tax breakdown -->
<TaxesDisplay
	federalTaxAmount={federalTaxAmounts[0] + federalTaxAmounts[1]}
	stateTaxAmount={stateTaxAmounts[0] + stateTaxAmounts[1]}
	cityTaxAmount={cityTaxAmounts[0] + cityTaxAmounts[1]}
	socialSecurityTaxAmount={socialSecurityTaxAmounts[0] + socialSecurityTaxAmounts[1]}
	medicareTaxAmount={medicareTaxAmounts[0] + medicareTaxAmounts[1]}

	{interval}
	currentState={effectiveStateTaxLocation}
	cityTaxLocation={effectiveCityTaxLocation}
/>

<style>
	a, a:visited {
		color: #2c5fa8;
		text-underline-offset: 0.15em;
	}

	:global(.dark-mode) a, :global(.dark-mode) a:visited {
		color: #7dbeff;
	}

	a:hover, a:focus-visible {
		text-decoration-thickness: 2px;
	}

	.breakdown-header {
		display: flex;
		align-items: baseline;
		gap: 0.75rem;
		margin-bottom: 1rem;
	}

	.breakdown-title {
		font-size: 1rem;
		font-weight: 600;
		color: var(--color-text-primary);
		margin: 0;
		transition: color 0.2s;
	}

	.breakdown-meta {
		font-size: 0.8rem;
		color: var(--color-text-secondary);
		transition: color 0.2s;
	}

	.takehome-row {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 0.75rem;
		margin-bottom: 1.25rem;
	}

	.takehome-card {
		background: var(--color-bg);
		border-radius: 10px;
		padding: 0.85rem 1rem;
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		transition: background 0.2s;
	}

	.takehome-card.primary {
		background: #eef4ff;
		border: 1px solid #c3d8f7;
	}

	:global(.dark-mode) .takehome-card.primary {
		background: #1f3a5f;
		border-color: #2d5fa8;
	}

	.takehome-label {
		font-size: 0.72rem;
		font-weight: 600;
		text-transform: uppercase;
		letter-spacing: 0.04em;
		color: var(--color-text-secondary);
		transition: color 0.2s;
	}

	.takehome-amount {
		font-size: 1.3rem;
		font-weight: 700;
		color: var(--color-text-primary);
		transition: color 0.2s;
	}

	.takehome-card.primary .takehome-amount {
		color: #2c5fa8;
	}

	:global(.dark-mode) .takehome-card.primary .takehome-amount {
		color: #7dbeff;
	}

	.taxable-row {
		display: flex;
		gap: 1.5rem;
		margin-bottom: 1.25rem;
		padding: 0.75rem 1rem;
		background: var(--color-bg);
		border-radius: 8px;
		border: 1px solid var(--color-border);
		transition: background 0.2s, border-color 0.2s;
	}

	.taxable-item {
		display: flex;
		flex-direction: column;
		gap: 0.15rem;
	}

	.taxable-label {
		font-size: 0.72rem;
		font-weight: 600;
		text-transform: uppercase;
		letter-spacing: 0.04em;
		color: var(--color-text-tertiary);
		transition: color 0.2s;
	}

	.taxable-value {
		font-size: 0.95rem;
		font-weight: 600;
		color: var(--color-text-primary);
		transition: color 0.2s;
	}

	@media (max-width: 600px) {
		.takehome-row {
			grid-template-columns: 1fr;
		}
		.taxable-row {
			flex-direction: column;
			gap: 0.75rem;
		}
	}
</style>
