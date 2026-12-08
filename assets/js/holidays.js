/* Shared holiday-date engine.
 *
 * `calendar` and `countdown` both resolve holiday dates in the browser — the pages are static
 * and the project has no holiday API. This module holds the date PRIMITIVES they share; the
 * per-country / per-event holiday LISTS stay in each calculator.js. It is loaded (defer, so it
 * runs before calculator.js) only when a form sets holidays="true", so the other ~170
 * calculators never see it.
 *
 * Rule kinds understood by ruleDate():
 *   { month, day }            fixed date (a multi-day span is the caller's job, via dayOffset)
 *   { month, weekday, nth }   n-th weekday of a month (nth: -1 = last)
 *   { easter }                offset in days from Easter Sunday (Gregorian, Meeus)
 * Weekdays are JS getDay() numbers (0 = Sunday), months are 0-based.
 *
 * Names are kept clear of the functions.js / app.js window.* globals (checked by
 * tests-globals.js): functions.js loads last and would otherwise clobber a colliding name.
 */

/* rule + year → Date. dayOffset shifts a fixed date forward, so a caller can unroll a span. */
function ruleDate(rule, year, dayOffset = 0) {
	if (rule.easter !== undefined) {
		const easter = easterSunday(year);
		return new Date(year, easter.getMonth(), easter.getDate() + rule.easter);
	}
	if (rule.weekday !== undefined) return nthWeekday(year, rule.month, rule.weekday, rule.nth);

	return new Date(year, rule.month, rule.day + dayOffset);
}

/* n-th `weekday` of `month`; nth > 0 counts from the start, nth < 0 from the end (-1 = last). */
function nthWeekday(year, month, weekday, nth) {
	if (nth > 0) {
		const first = new Date(year, month, 1);
		return new Date(year, month, 1 + (weekday - first.getDay() + 7) % 7 + (nth - 1) * 7);
	}

	const last = new Date(year, month + 1, 0);
	return new Date(year, month, last.getDate() - (last.getDay() - weekday + 7) % 7);
}

/* Gregorian Easter Sunday, Meeus/Jones/Butcher algorithm (2026: April 5) */
function easterSunday(year) {
	const a = year % 19;
	const b = Math.floor(year / 100);
	const c = year % 100;
	const d = Math.floor(b / 4);
	const e = b % 4;
	const f = Math.floor((b + 8) / 25);
	const g = Math.floor((b - f + 1) / 3);
	const h = (19 * a + b - d - g + 15) % 30;
	const i = Math.floor(c / 4);
	const k = c % 4;
	const l = (32 + 2 * e + 2 * i - h - k) % 7;
	const m = Math.floor((a + 11 * h + 22 * l) / 451);
	const month = Math.floor((h + l - 7 * m + 114) / 31);
	const day = (h + l - 7 * m + 114) % 31 + 1;

	return new Date(year, month - 1, day);
}

/* midnight of the given date — the common key for a whole-days countdown */
function startOfDay(date) {
	return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}
