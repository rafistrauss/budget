import { calculateTax, socialSecurityTaxRates } from './index.js';

export const PAYCHECKS_PER_YEAR = 26;

export const payrollDefaults = {
	rothPercent: 0,
	otherAfterTax: 0,
	imputedIncome: 0,
	federalWithholding: null,
	stateWithholding: null,
	benefitChecks: 26,
	skippedAfterTax: null,
	skippedFederal: null,
	skippedState: null,
	bonusNetPercent: null
};

/** @param {number} count */
export function benefitPaychecks(count) {
	return Math.min(PAYCHECKS_PER_YEAR, Math.max(1, Math.round(count) || PAYCHECKS_PER_YEAR));
}

/** @typedef {{rothPercent: number, otherAfterTax: number, imputedIncome: number, federalWithholding: number | null, stateWithholding: number | null, benefitChecks: number, skippedAfterTax: number | null, skippedFederal: number | null, skippedState: number | null, bonusNetPercent: number | null}} PayrollOptions */

/**
 * @param {number} wages
 * @param {number} priorWages
 * @param {'2023' | '2024' | '2025' | '2026' | '2027'} year
 */
export function payrollTaxes(wages, priorWages, year) {
	const total = priorWages + wages;
	const rates = socialSecurityTaxRates[year];
	const additionalWages = Math.max(0, total - 200000) - Math.max(0, priorWages - 200000);
	return {
		socialSecurity: calculateTax(total, rates) - calculateTax(priorWages, rates),
		medicare: wages * 0.0145 + additionalWages * 0.009
	};
}

/**
 * @param {number} salary
 * @param {number} traditionalPercent
 * @param {number} benefits
 * @param {number} grossBonus
 * @param {PayrollOptions} options
 * @param {number} periods
 */
export function payrollWages(salary, traditionalPercent, benefits, grossBonus, options, periods = PAYCHECKS_PER_YEAR) {
	const active = salary > 0;
	const traditional = salary * Math.max(0, traditionalPercent || 0) / 100;
	const roth = salary * Math.max(0, options.rothPercent || 0) / 100;
	const imputed = active ? (options.imputedIncome || 0) * periods : 0;
	const fica = Math.max(0, salary - benefits + imputed);
	return {
		fica,
		taxable: Math.max(0, fica - traditional),
		cashBeforeTaxes: salary - benefits - traditional - roth -
			(active ? (options.otherAfterTax || 0) * periods : 0),
		bonusNet: options.bonusNetPercent == null ? null :
			grossBonus * Math.min(100, Math.max(0, options.bonusNetPercent)) / 100
	};
}
