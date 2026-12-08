
window.setValue = function (inputId, value, index){
	const input = _(inputId);
	// a native time field without seconds (no step) rejects "HH:mm:ss" outright — the
	// Now hint always produces seconds, so trim to fit
	if (input.type === 'time' && !input.step && /^\d\d:\d\d:\d\d$/.test(value)) value = value.slice(0, 5);
	input.value = value;
	input.index = index;
	input.dispatchEvent(new Event('change', { bubbles: true })); // live recalc follows hints
}

window.switcher = function(button, id, action) {
	$('#' + id).value = button.value;
	$('#' + id).onchange && $('#' + id).onchange(button.value);
	for (let i = 0; i <= 20; i++) {
		$(`#${id}-${i}`)?.classList.remove("button-switcher--active");
	}
	button.classList.add("button-switcher--active");
	toggleRelatedInputs(button, id, action);
}

window.toggleRelatedInputs = function(element, id, action){
	element = element instanceof Event ? element.target : element
	id = id ?? element.id;
	let value = element.value;
	if(element.type == 'select-one') value = element.selectedIndex;
	$$('.' + id).forEach(element => {
		if(action === "disabled") {
			element.classList.remove("disabled");
		} else if (action === "finding") {
			element.classList.remove("disabled");
			if(element.querySelector('.input-field__input').value === "???") {
				element.querySelector('.input-field__input').value = ""
			}
		} else {
			element.classList.add("related-item-hidden");
		}
	});
	$$('.related-to-' + id + '-' + value)?.forEach(element => {
		if(action === "disabled") {
			element.classList.add("disabled");
		} else if (action === "finding") {
			element.querySelector('.input-field__input').value = "???"
			element.classList.add("disabled");
		} else {
			element.classList.remove("related-item-hidden");
		}
	});
}

window.switch_data_tab = function(owner, index, value){
	$$('[data-tab]')?.forEach(element => {
		if(element.getAttribute('data-tab') == index) {
			element.classList.add('tab--active');
			owner.classList.add('tab--active');
		} else {
			element.classList.remove('tab--active');
		}
	});
}

window.isMetricSystem = function() {
	return $('.system-switcher').classList.contains('system-switcher--active');
}

window.setSystem = function(system) {
	const add = (system == "metric" ? ".imperial-system-item" : ".metric-system-item");
	$$(".system-item-hidden").forEach(element => {
		element.classList.remove("system-item-hidden");
	});
	$$(add).forEach(element => {
		element.classList.add("system-item-hidden");
	});
	localStorage.setItem("system", system);
}

window.toggleSystem = function(button) {
	button.classList.toggle('system-switcher--active');
	if(button.classList.contains('system-switcher--active')) {
		return setSystem('metric');
	}
	return setSystem('imperial');
}

window.isHidden = function(element) {
	const styles = window.getComputedStyle(element);
	return styles.display === 'none' || styles.visibility === 'hidden';
}

window.output = {
	value: null,
	val: function(value){
		this.value = value;
		return this;
	},
	replace: function(search, replacement) {
		this.value = this.value.replace(search, replacement);
		return this;
	},
	set: function(elementId){
		_(elementId).innerHTML = this.value;
		return this;
	}
};

// check erroneous result of expression (or if it's not string - check itself)
// usefull in cases when erroneous values of input fields are unknown
window.calc = (expression,scope,resultType) => {
	let result = expression;
	scope = scope || {};
	if(typeof expression == 'string'){
		result = math.evaluate(expression,scope); // can throw error as well
	}
	let valid = true;
	switch(resultType){
		case 'positive': valid = result > 0;
	}
	if(isNaN(result)||result.im||!valid) {
		const args = Object.keys(scope).map(arg=>arg+'='+scope[arg]);
		throw new Error(
			`result of expression ${expression} is ${result}.` 
			+ (resultType ? `<br/>Should be ${resultType}.`:'')
			+ (args.length != 0 ? `<br/>Args: ${args.join(', ')}.`:'')
		);
	}
	return result;
};

// allows to show accurate results with fixed precision/length (instead of using BigNumber) 
window.format = number => math.format(number,{precision:7})

// The page's own wording for a field. The validator only knows the DOM id, so an invalid
// entry used to read "The interest_rate must be greater than 0." — English, and with an
// internal identifier in the middle of it. Falls back to whatever it was given: a limit may
// be a plain number or a Date rather than a field.
window.fieldLabel = function (elementId) {
	if (typeof elementId !== 'string') return elementId;
	const element = _(elementId);
	const wrapper = element && element.closest ? element.closest('.input') : null;
	const title = wrapper ? wrapper.querySelector('.input__title') : null;
	const text = title ? title.textContent.trim() : '';
	return text || elementId;
};

// Builds a validator message. The phrase is translated at BUILD time — … is substituted
// in the served asset — so the {placeholders} have to survive translation, unlike a ${} in a
// template literal: a mangled {field} shows as literal text, a mangled ${} breaks the script
// on every page. Both the field and a field-shaped limit are resolved to their labels.
window.validationText = function (phrase, elementId, values = {}) {
	const filled = { field: fieldLabel(elementId), ...values };
	if ('limit' in filled) filled.limit = fieldLabel(filled.limit);
	return phrase.replace(/\{(\w+)\}/g, (whole, key) => (key in filled ? filled[key] : whole));
};

window.input = {
	box: $('#error-box'),
	list: $('#error-list'),
	value: null,
	elementId: null,
	shown: false,
	processed: false,
	silent: false,
	reset: function(){
		this.shown = false;
		this.box.classList.remove('calculator-result--error-active');
		$$('.input-field--error')?.forEach(el => el.classList.remove('input-field--error'))
		$$('.calculator-result:not(.calculator-result--error)').forEach(el => el.classList.remove('calculator-result--hidden'))
		_('calculator_result')?.classList.remove('calculator-result--hidden');
	},
	// probe mode (live recalc): errors are recorded, never rendered — valid() then aborts the
	// run so the previous result/error UI stays untouched until Calculate is pressed
	probe: false,
	probeFailed: false,
	error: function (inputId, message = `Incorrect value for "${inputId}"`, last = false) {
		if(this.silent) return; // an optional/hidden field's error is no error — even for a probe
		if(this.probe){ this.probeFailed = true; return; }
		if(this.processed) this.reset();
		if(!Array.isArray(inputId)) inputId = [inputId];
		for(const inputIdItem of inputId) _(inputIdItem).parentNode.classList.add('input-field--error');
		if(!this.shown){
			this.processed = false;
			this.shown = true;
			this.list.innerHTML = '';
			this.box.classList.add('calculator-result--error-active');
			$$('.calculator-result:not(.calculator-result--error)').forEach(el => el.classList.add('calculator-result--hidden'))
			// hide the (now empty) result container too: as a zero-height flex item it
			// still costs a column gap, floating the error box 2 gaps below the banner
			_('calculator_result')?.classList.add('calculator-result--hidden');
		}
		const element = document.createElement('p');
		element.classList.add('calculator-error__item');
		element.innerHTML = message;
		// tag which field(s) this message belongs to, so the numpad editor can show it under
		// the right row (the flat #error-list has no other field↔message link)
		element.dataset.errorFor = inputId.join(' ');
		this.list.append(element);
		if(last) this.processed = true;
	},
	// sometimes it's complicated to check input values
	// so we're checking `calc` result for an erroneous result, show exception and return
	// e.g.: try{calc(...);}catch(e){input.exception(field{s},e);return;} 
	exception(inputId, message){
		if(typeof message != 'string'){
			// error() renders its message as HTML (callers pass markup), and both pieces here
			// are the visitor's own text — the field value, and an engine error that quotes it
			// ("Undefined symbol …"). Escaped, so a shared link cannot plant markup in the page.
			const escape = (text) => String(text).replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
			let error = '';
			if(message instanceof Error){
				error = escape(message.toString());
			}
			// default message
			if(Array.isArray(inputId) && inputId.length == 0){
				message = `${error}`;
			} else {
				message = `Value${Array.isArray(inputId)?'s':` "${escape(this.get(inputId).value)}"`} of "${inputId}" ${Array.isArray(inputId)?'are':'is'} invalid.<br/>${error}`;
			}
		}
		return this.error(inputId, message, true);
	},
	valid: function(){
		if(this.probe && this.probeFailed) return false; // abort silently, keep the current UI
		if(!this.shown || this.processed) this.reset();
		this.processed = true;
		this.silent = false;
		return !this.shown;
	},
	get: function(elementId){
		this.elementId = elementId;
		let element = _(elementId);
		this.silent = false;
		if(element == null){
			this.value = null;
		} else {
			this.value = element.value;
			// numeric fields display thousands groups on en pages — parse the raw number
			if(element.hasAttribute('data-numpad')) this.value = this.value.replace(/,/g, '');
			for (; element && element !== document; element = element.parentNode ) {
				if(element.classList.contains('related-item-hidden')) this.silent = true;
			}
		}
		return this;
	},
	index: function(){
		this.value = _(this.elementId).selectedIndex;
		return this;
	},
	checked: function(elementId){
		this.value = _(this.elementId).checked;
		return this;
	},
	split: function(separator){
		this.value = this.value.split(separator);
		return this;
	},
	// A field holding a list of numbers; see splitNumberList for the decimal-comma rule that
	// input.textarea numbers=true turns on (data-decimal-comma) in ru/de/fr/… pages.
	numberList: function(separator = /[ ,]+/){
		const decimalComma = !!_(this.elementId)?.hasAttribute('data-decimal-comma');
		this.value = splitNumberList(this.value, separator, decimalComma);
		return this;
	},
	replace: function(pattern, replacement){
		this.value = this.value.replace(pattern, replacement);
		return this;
	},
	default: function(value){
		if(!this.value) this.value = value;
		return this;
	},
	optional: function(value){
		if(!this.value) this.silent = true;
		return this;
	},
	gt: function(compare = 0, errorText = validationText('The {field} must be greater than {limit}.', this.elementId, { limit: compare })){
		if (this.value instanceof Date) {
			compare = compare instanceof Date ? compare : new Date(_(compare).value);
			if (this.value.getTime() <= compare.getTime()) this.error(this.elementId, errorText);
		} else {
			compare = isNaN(compare) ? Number(_(compare).value) : compare;
			if(this.value === '' || isNaN(Number(this.value))) 
				this.error(this.elementId, validationText('The {field} must be a number.', this.elementId)); 
			else
				if (Number(this.value) <= compare) this.error(this.elementId, errorText);
		}
		return this;
	},
	gte: function(compare = 0, errorText = validationText('The {field} must be greater than or equal to {limit}.', this.elementId, { limit: compare })){
		if (this.value instanceof Date) {
			compare = compare instanceof Date ? compare : new Date(_(compare).value);
			if (this.value.getTime() < compare.getTime()) this.error(this.elementId, errorText);
		} else {
			compare = isNaN(compare) ? Number(_(compare).value) : compare;
			if(this.value === '' || isNaN(Number(this.value))) 
				this.error(this.elementId, validationText('The {field} must be a number.', this.elementId)); 
			else
				if (Number(this.value) < compare) this.error(this.elementId, errorText);
		}
		return this;
	},
	lt: function(compare = 0, errorText = validationText('The {field} must be less than {limit}.', this.elementId, { limit: compare })){
		if (this.value instanceof Date) {
			compare = compare instanceof Date ? compare : new Date(_(compare).value);
			if (this.value.getTime() >= compare.getTime()) this.error(this.elementId, errorText);
		} else {
			compare = isNaN(compare) ? Number(_(compare).value) : compare;
			if(this.value === '' || isNaN(Number(this.value))) 
				this.error(this.elementId, validationText('The {field} must be a number.', this.elementId)); 
			else
				if (Number(this.value) >= compare) this.error(this.elementId, errorText);
		}
		return this;
	},
	lte: function(compare = 0, errorText = validationText('The {field} must be less than or equal to {limit}.', this.elementId, { limit: compare })){
		if (this.value instanceof Date) {
			compare = compare instanceof Date ? compare : new Date(_(compare).value);
			if (this.value.getTime() > compare.getTime()) this.error(this.elementId, errorText);
		} else {
			compare = isNaN(compare) ? Number(_(compare).value) : compare;
			if(this.value === '' || isNaN(Number(this.value))) 
				this.error(this.elementId, validationText('The {field} must be a number.', this.elementId)); 
			else
				if (Number(this.value) > compare) this.error(this.elementId, errorText);
		}
		return this;
	},
	integer: function(errorText = validationText('The {field} must be a whole number (-3, -2, -1, 0, 1, 2, 3, ...).', this.elementId)){
		if (!this.value.match(/^-?(0|[1-9]\d*)$/)) this.error(this.elementId, errorText);
		return this;
	},
	_naturalRegexp: /^([1-9]\d*)$/,
	natural: function(errorText = validationText('The {field} must be a natural number (1, 2, 3, ...).', this.elementId)){
		if (!this.value.match(this._naturalRegexp)) this.error(this.elementId, errorText);
		return this;
	},
	natural_numbers: function(errorText = validationText('The {field} must be a set of natural numbers (1, 2, 3, ...).', this.elementId)){
		this.split(/[ ,]+/);
		if (!this.value.every(value=>value.match(this._naturalRegexp))) this.error(this.elementId, errorText);
		return this;
	},
	_mixedRegexp: /^(0|-?[1-9]\d*|-?[1-9]\d*\/[1-9]\d*|-?[1-9]\d*\s[1-9]\d*\/[1-9]\d*)$/,
	mixed: function(errorText = validationText('The {field} must be an integer, fraction or mixed number (1, 2/3, 4 5/6, ...).', this.elementId)){
		if (!this.value.match(this._mixedRegexp)) this.error(this.elementId, errorText);
		return this;
	},
	mixed_numbers: function(errorText = validationText('The {field} must be a set of integers, fractions or mixed numbers (1, 2/3, 4 5/6, ...).', this.elementId)){
		this.split(/,\s*/);
		if (!this.value.every(value=>value.match(this._mixedRegexp))) this.error(this.elementId, errorText);
		return this;
	},
	number: function(errorText = validationText('The {field} must be a number.', this.elementId)){
		if(this.value === '' || isNaN(Number(this.value))) this.error(this.elementId, errorText);
		return this;
	},
	probability: function(errorText = validationText('The {field} must be a number between 0 and 1.', this.elementId)){
		if(this.value === '' || isNaN(Number(this.value)) || Number(this.value) < 0 || Number(this.value) > 1) 
			this.error(this.elementId, errorText);
		return this;
	},
	percentage: function(errorText = validationText('The {field} must be a number between 0 and 100.', this.elementId)){
		if(this.value === '' || isNaN(Number(this.value)) || Number(this.value) < 0 || Number(this.value) > 100) 
			this.error(this.elementId, errorText);
		return this;
	},
	numbers: function(errorText = validationText('The {field} must be a set of numbers.', this.elementId)){
		if (this.value.filter(value => isNaN(Number(value))).length) this.error(this.elementId, errorText);
		return this;
	},
	whole: function(errorText = validationText('The {field} must be a whole number.', this.elementId)){
		if (!this.value.match(/^(0|[1-9]\d*)$/)) this.error(this.elementId, errorText);
		return this;
	},
	positive: function(errorText = validationText('The {field} must be greater than 0.', this.elementId)){
		this.gt(0, errorText);
		return this;
	},
	nonZero: function(errorText = validationText('The {field} must not be zero.', this.elementId)){
		if(this.value === '' || isNaN(Number(this.value))) 
			this.error(this.elementId, validationText('The {field} must be a number.', this.elementId)); 
		else
			if(Number(this.value) == 0) this.error(this.elementId, errorText);
		return this;
	},
	nonNegative: function(errorText = validationText('The {field} must be greater than or equal to 0.', this.elementId)){
		this.gte(0, errorText);
		return this;
	},
	negative: function(errorText = validationText('The {field} must be less than 0.', this.elementId)){
		this.lt(0, errorText);
		return this;
	},
	scientific: function(errorText = validationText('The {field} must be in scientific notation.', this.elementId)){
		if (!this.value.match(/^(-|\+)?((0|[1-9]\d*)(\.\d*)?|(\.\d+))((e|\s?(\*|x)\s?10\^)(-|\+)?(0|[1-9]\d*))?$/i)) this.error(this.elementId, errorText);
		return this;
	},
	periodic: function(errorText = validationText('The {field} must be a regular or a repeating decimal.', this.elementId)){
		if (this.value === '' || isNaN(Number(this.value)) && !this.value.match(/\.\d*\(\d+\)$/)) this.error(this.elementId, errorText);
		return this;
	},
	time: function(format = 'hh:mm:ss', errorText = validationText('The {field} must be in the format {format}.', this.elementId, { format })){
		// native time inputs may serialize without the :00 seconds — pad to the format
		if (format === 'hh:mm:ss' && /^\d\d:\d\d$/.test(this.value)) this.value += ':00';
		let regex = new RegExp("^" + format.replace(/[\:\-\/\\]/g, '\\$&').replace(/h|m|s/g, '\\d') + "$");
		if (!this.value.match(regex) || isNaN(this.value = new Date(`1900-01-01 ${this.value}`))) this.error(this.elementId, errorText);
		return this;
	},
	date: function(format = 'yyyy-mm-dd', errorText = validationText('The {field} is a required field.', this.elementId)){
		let regex = new RegExp("^" + format.replace(/[\:\-\/\\]/g, '\\$&').replace(/y|m|d|h|s/g, '\\d') + "$");
		if (!this.value.match(regex) || isNaN(this.value = new Date(this.value))) this.error(this.elementId, errorText);
		this.value = convertTZ(this.value, "UTC");
		return this;
	},
	bool: function(){
		return !!this.value;
	},
	val: function(){
		if(this.value === '' || this.value === null) return null;
		return Number(this.value);
	},
	vals: function(){
		return this.value.map(value => Number(value));
	},
	raw: function(){
		return this.value;
	},
	group(name,ids){
		const result = ids.split('|')
			.reduce((result,ids)=>{
				const obj = ids.split('.').every(id=>_(name+id.match(/^[_a-zA-Z]+/)[0]).value) ?
					ids.split('.').reduce((obj,id)=>{
						let type = 'number';
						let getter = 'val';
						switch((id.match(/[^_a-zA-Z]+$/)||[])[0]){
							case '+': type = 'positive'; break;
							case '!0': type = 'nonZero'; break;
							case '#': getter = 'raw'; break;
							default: /* custom modificator */; break;
						}
						id = id.match(/^[_a-zA-Z]+/)[0];
						return {...obj, ...{ 
							[id]: input.get(name+id)[type]()[getter]()
						}};
					}, {}) : null;
				if(!result && !obj) return null;
				return {...result,...obj};					
			}, null);
		return result;
	},
}

window.sysnumconv = function(element){
	const id = element.dataset.target;
	const metric = _(id);
	const imperial = _(id + "_imperial");
	// `value` is not unused — the data-formula expressions eval'd below reference it
	// (e.g. formulas="value * 1.609344"); formulas are first-party template attributes
	if(window.isMetricSystem()){
		let value = metric.value;
		imperial.value = eval(imperial.dataset.formula).toFixed(2);
	} else {
		let value = imperial.value;
		metric.value = eval(metric.dataset.formula).toFixed(2);
	}
};

window.updateHeight = function(element){
	var id = element.dataset.target;
	var cm = _(id);
	var feet = _(id + "_ft");
	var inches = _(id + "_in");
	if(window.isMetricSystem()){
		feet.value = Math.floor(cm.value * 0.393701 / 12);
		inches.value = (cm.value * 0.393701 % 12).toFixed(2);
	} else {
		cm.value = ((feet.value * 30.48) + (inches.value * 2.54)).toFixed(2);
	}
};

// the native date input holds the one true value (always yyyy-MM-dd); the old US/metric
// twin-input mirroring (updateDate) went with the air-datepicker pair
window.setDate = function (id, suffix) {
	var date = new Date();
	var input = _(id);
	date.setDate(date.getDate() + suffix);
	input.value = date.getFullYear() + '-' + ("0" + (date.getMonth() + 1)).slice(-2) + '-' + ("0" + date.getDate()).slice(-2);
	input.dispatchEvent(new Event('change', { bubbles: true })); // live recalc listens on the form
}

window.switchTab = function (event, index) {
	if(index !== undefined && index !== null) {
		if(event.target.classList.contains('tab-item'))	 {
			$$(`.${event.target.classList[0]}`).forEach((tab, i) => {
				if(index === i) {
					tab.classList.add('tab-item--active')
				} else {
					tab.classList.remove('tab-item--active')
				}
			})
		}
	}
	$$(`[data-tab]`).forEach(element => {
		if(element.dataset.tab == event.selectedIndex || element.dataset.tab == index) {
			element.classList.add('tab--active')
		} else {
			element.classList.remove('tab--active')
		}
	})
}

window.setMaxLength = function(element, maxLength) {
	if(getComputedStyle(element).getPropertyValue('--fontStep') !== '') {
		element.style = `--maxWidth: ${Number(getComputedStyle(element).getPropertyValue('--fontStep').replace(/px/gi, '')) * (element.value.length === 0 ? 1 : element.value.length > maxLength ? maxLength : element.value.length) }px`
	}
	if(element.value.length > maxLength) {
		element.value = element.value.substring(0, maxLength);
	}
}

window.relatedToggle = function(element, related, action) {
	if(action === "disabled") {
		if(element.target.checked) {
			$$(`.related-to-${related}`)?.forEach(el => el.classList.remove('disabled'))
		} else {
			$$(`.related-to-${related}`)?.forEach(el => el.classList.add('disabled'))
		}
	} else {
		if(element.target.checked) {
			$$(`.related-to-${related}-a`)?.forEach(el => el.classList.add('related-item-hidden'))
			$$(`.related-to-${related}-b`)?.forEach(el => el.classList.remove('related-item-hidden'))
		} else {
			$$(`.related-to-${related}-a`)?.forEach(el => el.classList.remove('related-item-hidden'))
			$$(`.related-to-${related}-b`)?.forEach(el => el.classList.add('related-item-hidden'))
		}
	}
}

// Splits a list of numbers typed into one field ("9, 10, 12") into its items, as strings.
// Where the page's language writes a decimal comma (ru/de/fr…: input.textarea numbers=true
// renders data-decimal-comma there), "7,81" is ONE number: people type figures the way they
// write them, and «среднее 7,81 и 6,22» used to average 7, 81, 6 and 22. The rule there: a
// single comma between two digits is the decimal mark (returned as a dot, so Number() reads
// it); spaces, semicolons and a comma next to a space separate items; a run with several
// commas ("1,2,3") is still a list, since no number has two decimal marks; 1.234,5 drops its
// group dots; a dot stays a decimal point. Text without digits has no decimal comma to read,
// so it takes the plain split too and stays validated exactly as before.
window.splitNumberList = function(text, separator = /[ ,]+/, decimalComma = false) {
	if(!decimalComma || !/\d/.test(text)) return text.split(separator);
	return text.split(/[\s;]+/).flatMap(token => {
		token = token.replace(/^,+|,+$/g, '');
		if(!/^[^,]*\d,\d[^,]*$/.test(token)) return token.split(/,+/).filter(Boolean);
		if(/^[^\d]*\d{1,3}(\.\d{3})+,\d+[^\d]*$/.test(token)) token = token.replace(/\./g, '');
		return [token.replace(',', '.')];
	});
}

window.roundTo = function (num, decimals = 5) {
	if (typeof num !== 'number' || !isFinite(num)) return num;
	if (num.toString().includes('e')) {
		const splitted = num.toString().split('e');
		return window.roundTo(+splitted[0], decimals) + `e${splitted[1]}`;
	};
	return +(Math.round(num + `e+${decimals}`) + `e-${decimals}`);
}

window.delay = ms => new Promise(resolve => setTimeout(resolve, ms));
window.generateRandomDigit = () => Math.floor(Math.random() * 10);
window.convertTZ = (date, tzString) => new Date((typeof date === "string" ? new Date(date) : date).toLocaleString("en-US", {timeZone: tzString}));
// In-flight digit animations. The roll writes RANDOM digits into the result for ~300ms, so
// anything reading #calculator_result before this hits 0 can capture nonsense — tests.js waits
// on it instead of sleeping a fixed 500ms, which is a race the moment the machine is busy.
window.animationsRunning = 0;
window.animateElement = async (element, isText) => {
	// each run claims the element; an older run still ticking aborts instead of clobbering
	// the fresh content with its stale "original" (live recalc made overlaps easy to hit)
	const epoch = (element.__animEpoch = (element.__animEpoch || 0) + 1);
	const originalText = element.innerHTML;
	let digitIndices = [];

	[...originalText].forEach((char, index) => {
		if (!isNaN(parseInt(char, 10)) && char !== ' ') digitIndices.push(index);
	});
	// nothing to roll: skip the ten rewrites of an unchanged element (each one re-parses
	// its HTML and wakes every mutation observer above it)
	if (!digitIndices.length) return;

	window.animationsRunning++;
	try {
		for (let i = 0; i < 10; i++) {
			if (element.__animEpoch !== epoch) return;
			let textArray = [...originalText];
			digitIndices.forEach(index => {
				textArray[index] = generateRandomDigit();
			});
			element.innerHTML = textArray.join('');
			await delay(30);
		}

		// one write restores every digit (this used to rewrite the element once per digit)
		if (element.__animEpoch === epoch) element.innerHTML = originalText;
	} finally {
		window.animationsRunning--;
	}
};
window.animateElements = function(){
	$$('.animate').forEach(async (element) => animateElement(element));
	$$('.animate-text').forEach(async (element) => animateElement(element, true));
}
window.plural = function (number, versions, options = { showNumber: true, localize: true, locale: null }) {
	const words = {
		zero: "",
		one: "",
		two: "",
		few: "",
		many: "",
		other: ""
	};
  	const parts = versions.split(':');
	if (parts.length === 1) {
		Object.keys(words).forEach(key => words[key] = versions);
	} else {
		let i = 0;
		for (let key in words) {
			words[key] = parts[i] || parts[0];
			i++;
		}
	}
	const rule = new Intl.PluralRules(options.locale ?? window.locale).select(Math.floor(number));
	return `${options.showNumber ? `${options.localize ? number.toLocaleString(options.locale ?? window.locale) : number} ` : ''}${words[rule]}`;
};

window.numberToWords = function(num) {
	if (num === 0) return 'zero';
	const belowTwenty = [
		'', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine',
		'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen',
		'sixteen', 'seventeen', 'eighteen', 'nineteen'];

	const tens = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

	const hundreds = [
		'', 'one hundred', 'two hundred', 'three hundred', 'four hundred', 'five hundred',
		'six hundred', 'seven hundred', 'eight hundred', 'nine hundred'];

	const integerScales = [
		'thousand:thousand:thousand:thousand:thousand:thousand', 'million:million:million:million:million:million', 'billion:billion:billion:billion:billion:billion', 'trillion:trillion:trillion:trillion:trillion:trillion', 'quadrillion:quadrillion:quadrillion:quadrillion:quadrillion:quadrillion',
		'quintillion:quintillion:quintillion:quintillion:quintillion:quintillion', 'sextillion:sextillion:sextillion:sextillion:sextillion:sextillion', 'septillion:septillion:septillion:septillion:septillion:septillion', 'octillion:octillion:octillion:octillion:octillion:octillion', 'nonillion:nonillion:nonillion:nonillion:nonillion:nonillion',
		'decillion:decillion:decillion:decillion:decillion:decillion', 'undecillion:undecillion:undecillion:undecillion:undecillion:undecillion', 'duodecillion:duodecillion:duodecillion:duodecillion:duodecillion:duodecillion', 'tredecillion:tredecillion:tredecillion:tredecillion:tredecillion:tredecillion', 'quattuordecillion:quattuordecillion:quattuordecillion:quattuordecillion:quattuordecillion:quattuordecillion',
		'quindecillion:quindecillion:quindecillion:quindecillion:quindecillion:quindecillion', 'sexdecillion:sexdecillion:sexdecillion:sexdecillion:sexdecillion:sexdecillion', 'septendecillion:septendecillion:septendecillion:septendecillion:septendecillion:septendecillion', 'octodecillion:octodecillion:octodecillion:octodecillion:octodecillion:octodecillion',
		'novemdecillion:novemdecillion:novemdecillion:novemdecillion:novemdecillion:novemdecillion', 'vigintillion:vigintillion:vigintillion:vigintillion:vigintillion:vigintillion'];

	const decimalScales = [
		'tenths:tenth:tenths:tenths:tenths:tenths', 'hundredths:hundredth:hundredths:hundredths:hundredths:hundredths', 'thousandths:thousandth:thousandths:thousandths:thousandths:thousandths', 'ten-thousandths:ten-thousandth:ten-thousandths:ten-thousandths:ten-thousandths:ten-thousandths', 'hundred-thousandths:hundred-thousandth:hundred-thousandths:hundred-thousandths:hundred-thousandths:hundred-thousandths', 'millionths:millionth:millionths:millionths:millionths:millionths',
		'ten-millionths:ten-millionth:ten-millionths:ten-millionths:ten-millionths:ten-millionths', 'hundred-millionths:hundred-millionth:hundred-millionths:hundred-millionths:hundred-millionths:hundred-millionths', 'billionths:billionth:billionths:billionths:billionths:billionths', 'ten-billionths:ten-billionth:ten-billionths:ten-billionths:ten-billionths:ten-billionths', 'hundred-billionths:hundred-billionth:hundred-billionths:hundred-billionths:hundred-billionths:hundred-billionths',
		'trillionths:trillionth:trillionths:trillionths:trillionths:trillionths', 'ten-trillionths:ten-trillionth:ten-trillionths:ten-trillionths:ten-trillionths:ten-trillionths', 'hundred-trillionths:hundred-trillionth:hundred-trillionths:hundred-trillionths:hundred-trillionths:hundred-trillionths', 'quadrillionths:quadrillionth:quadrillionths:quadrillionths:quadrillionths:quadrillionths', 'ten-quadrillionths:ten-quadrillionth:ten-quadrillionths:ten-quadrillionths:ten-quadrillionths:ten-quadrillionths',
		'hundred-quadrillionths:hundred-quadrillionth:hundred-quadrillionths:hundred-quadrillionths:hundred-quadrillionths:hundred-quadrillionths', 'quintillionths:quintillionth:quintillionths:quintillionths:quintillionths:quintillionths', 'ten-quintillionths:ten-quintillionth:ten-quintillionths:ten-quintillionths:ten-quintillionths:ten-quintillionths', 'hundred-quintillionths:hundred-quintillionth:hundred-quintillionths:hundred-quintillionths:hundred-quintillionths:hundred-quintillionths',
		'sextillionths:sextillionth:sextillionths:sextillionths:sextillionths:sextillionths', 'septillionths:septillionth:septillionths:septillionths:septillionths:septillionths', 'octillionths:octillionth:octillionths:octillionths:octillionths:octillionths', 'nonillionths:nonillionth:nonillionths:nonillionths:nonillionths:nonillionths', 'decillionths:decillionth:decillionths:decillionths:decillionths:decillionths',
		'undecillionths:undecillionth:undecillionths:undecillionths:undecillionths:undecillionths', 'duodecillionths:duodecillionth:duodecillionths:duodecillionths:duodecillionths:duodecillionths', 'tredecillionths:tredecillionth:tredecillionths:tredecillionths:tredecillionths:tredecillionths', 'quattuordecillionths:quattuordecillionth:quattuordecillionths:quattuordecillionths:quattuordecillionths:quattuordecillionths', 'quindecillionths:quindecillionth:quindecillionths:quindecillionths:quindecillionths:quindecillionths',
		'sexdecillionths:sexdecillionth:sexdecillionths:sexdecillionths:sexdecillionths:sexdecillionths', 'septendecillionths:septendecillionth:septendecillionths:septendecillionths:septendecillionths:septendecillionths', 'octodecillionths:octodecillionth:octodecillionths:octodecillionths:octodecillionths:octodecillionths', 'novemdecillionths:novemdecillionth:novemdecillionths:novemdecillionths:novemdecillionths:novemdecillionths', 'vigintillionths:vigintillionth:vigintillionths:vigintillionths:vigintillionths:vigintillionths'];

	let chunks = [];
	let currentNum = BigInt(Math.floor(num));

	while (currentNum > 0n) {
		chunks.unshift(currentNum % 1000n);
		currentNum = currentNum / 1000n;
	}

	if (chunks.length === 0) chunks.push(0n); // Handle numbers less than 1

	let integerWords = chunks.map((chunk, index) => {
		chunk = Number(chunk);
		if (chunk === 0) return '';
		const hundred = Math.floor(chunk / 100);
		const tenUnit = chunk % 100;
		const ten = Math.floor(tenUnit / 10);
		const unit = tenUnit % 10;

		let chunkText = '';

		if (hundred > 0) chunkText += hundreds[hundred] + ' ';
		if (tenUnit >= 20) {
			chunkText += tens[ten] + ' ';
			if (unit > 0) chunkText += belowTwenty[unit];
		} else if (tenUnit > 0) {
			chunkText += belowTwenty[tenUnit];
		}

		if (chunk > 0 && index < chunks.length - 1) {
			let scale = integerScales[chunks.length - index - 2];
			return chunkText.trim() + ' ' + plural(chunk, scale, {showNumber: false});
		}
		return chunkText.trim();
	}).join(' ').trim();

	let decimalPart = (num - Math.floor(num)).toFixed(num.toString().split('.')?.[1]?.length).toString().slice(2);
	let decimalLength = decimalPart > 0 ? decimalPart.toString().replace('-', '').length : 0;

	return (integerWords.length > 0 ? integerWords : 'zero') + (decimalLength > 0 ? ' point ' + numberToWords(decimalPart) + ' ' + plural(decimalPart, decimalScales[decimalLength-1], {showNumber: false}) : '');
}

window.toSentenceCase = function(str){
	const firstLetter = str.substr(0, 1);
	return firstLetter.toUpperCase() + str.substr(1).toLowerCase();
}

window.toTitleCase = function(str) {
  return str.toLowerCase().split(' ').map(function(word) {
    return (word.charAt(0).toUpperCase() + word.slice(1));
  }).join(' ');
}

window.setCookie = function(key, value){
	const date = new Date();
	date.setTime(date.getTime() + (10 * 365 * 24 * 60 * 60 * 1000));
	document.cookie = `${key}=${value};expires=${date.toUTCString()};path=/`;
}

window.getCookie = function(key) {
    let nameEQ = key + "=";
    let ca = document.cookie.split(';');
    for (let i = 0; i < ca.length; i++) {
        let c = ca[i];
        while (c.charAt(0) === ' ') c = c.substring(1);
        if (c.indexOf(nameEQ) === 0) {
            return decodeURIComponent(c.substring(nameEQ.length, c.length));
        }
    }
    return null;
}

// Delegated click handlers replacing inline onclick attributes in templates,
// so pages can run under a CSP without 'unsafe-inline'.
// Capture phase keeps the original ordering: an inline onclick attribute always
// ran before listeners attached by other scripts on the same element.
document.addEventListener('click', function(event) {
	if(!(event.target instanceof Element)) return;

	const hint = event.target.closest('[data-set-value], [data-set-value-now], [data-set-date]');
	if(hint) {
		const target = hint.getAttribute('data-target');
		if(hint.hasAttribute('data-set-date')) return setDate(target, parseInt(hint.getAttribute('data-set-date'), 10));
		if(hint.hasAttribute('data-set-value-now')) return setValue(target, now());
		return setValue(target, hint.getAttribute('data-set-value'));
	}

	const switcherButton = event.target.closest('[data-switcher-id]');
	if(switcherButton) {
		return switcher(switcherButton, switcherButton.getAttribute('data-switcher-id'), switcherButton.getAttribute('data-switcher-action'));
	}

	const systemSwitcher = event.target.closest('[data-system-toggle]');
	if(systemSwitcher) {
		toggleSystem(systemSwitcher);
		calculate();
		return animateElements();
	}

	const actionButton = event.target.closest('[data-click-action]');
	if(actionButton) {
		// data-click-action holds a global function name; a trailing "()" is tolerated
		const action = actionButton.getAttribute('data-click-action').replace(/\(\)\s*;?\s*$/, '');
		window[action](actionButton);
		if(actionButton.hasAttribute('data-animate')) animateElements();
		// pressing the main button (Calculate, Roll Dice, Convert…) slides the mobile
		// results drawer open (no-op on desktop)
		if(actionButton.id === 'action-button' && window.openResultDrawer) window.openResultDrawer();
		return;
	}

	const tabButton = event.target.closest('[data-switch-tab]');
	if(tabButton) {
		return switchTab(event, parseInt(tabButton.getAttribute('data-switch-tab'), 10));
	}

	const callButton = event.target.closest('[data-call]');
	if(callButton) {
		return invokeDataCall(callButton.getAttribute('data-call'), dataCallArgs(callButton, event));
	}
}, true);

// Invokes a global "fn" or namespaced "Obj.method" expression from a data-call /
// data-keydown-call attribute, preserving `this` for namespaced calls.
function invokeDataCall(expression, args) {
	const path = expression.split('.');
	let receiver = window;
	for(let i = 0; i < path.length - 1; i++) receiver = receiver[path[i]];
	return receiver[path[path.length - 1]].apply(path.length > 1 ? receiver : null, args);
}

// data-call-args is a JSON array; the string "$event" stands for the live event object
function dataCallArgs(element, event) {
	return JSON.parse(element.getAttribute('data-call-args') || '[]').map(arg => arg === '$event' ? event : arg);
}

// Delegated change/input/focus/keydown handlers replacing the remaining inline
// on* attributes in templates, for the same CSP reason as the click handler above.
document.addEventListener('change', function(event) {
	const element = event.target;
	if(!(element instanceof Element)) return;

	if(element.hasAttribute('data-change-action')) {
		// data-change-action holds a global function name, called like the old inline onchange="fn(this)"
		return window[element.getAttribute('data-change-action')](element);
	}
	if(element.hasAttribute('data-sync-value-to')) {
		_(element.getAttribute('data-sync-value-to')).value = element.value;
		return;
	}
	if(element.hasAttribute('data-related-toggle')) {
		return relatedToggle(event, element.getAttribute('data-related-toggle'), element.getAttribute('data-related-toggle-action') || undefined);
	}
}, true);

document.addEventListener('input', function(event) {
	const element = event.target;
	if(!(element instanceof Element)) return;

	if(element.hasAttribute('data-max-length')) setMaxLength(element, parseInt(element.getAttribute('data-max-length'), 10));
	if(element.hasAttribute('data-autowidth')) element.style = `--width: ${element.value.length === 0 ? 1 : element.value.length}ch;`;
	if(element.hasAttribute('data-input-action')) window[element.getAttribute('data-input-action')](element);
	if(element.classList.contains('input-field__input--textarea')) {
		element.style.height = "40px";
		element.style.height = element.scrollHeight + "px";
	}
}, true);

// Paste into a native <input type="time">: Chrome's time control has separate hh/mm/ss
// segments and simply drops a pasted "12:34:56" — so power users who used to paste a whole
// time (the pre-native masked field accepted it) had to type each segment by hand. Parse the
// pasted text ourselves and set the field's 24h value; the native control then displays it in
// the locale's 12/24 format. Bail (let the browser do whatever) on anything unparseable.
document.addEventListener('paste', function(event) {
	const input = event.target;
	if(!(input instanceof HTMLInputElement) || input.type !== 'time') return;
	const text = (event.clipboardData || window.clipboardData)?.getData('text') || '';
	const value = parsePastedTime(text, input.hasAttribute('step'));
	if(!value) return;
	event.preventDefault();
	input.value = value;
	input.dispatchEvent(new Event('input', { bubbles: true }));
	input.dispatchEvent(new Event('change', { bubbles: true })); // live recalc
});

// "12:34:56", "12:34", "12.34.56", "8:52 am", "7:31:00 PM" -> "HH:MM[:SS]" (24h), or null.
// Reads the first two/three numbers and an optional am/pm; rejects out-of-range parts.
function parsePastedTime(text, wantsSeconds) {
	const t = String(text).trim();
	if(!t) return null;
	const nums = t.match(/\d+/g);
	if(!nums || nums.length < 2) return null;
	let h = parseInt(nums[0], 10);
	const m = parseInt(nums[1], 10);
	const s = nums.length >= 3 ? parseInt(nums[2], 10) : 0;
	if(/p\.?m\.?/i.test(t) && h < 12) h += 12;
	else if(/a\.?m\.?/i.test(t) && h === 12) h = 0;
	if(h > 23 || m > 59 || s > 59) return null;
	const pad = n => String(n).padStart(2, '0');
	return wantsSeconds ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(h)}:${pad(m)}`;
}

// focus does not bubble, focusin does; the timepicker/hourpicker globals only exist
// after app.js lazy-imports them, so guard for pages where they never load
document.addEventListener('focusin', function(event) {
	if(!(event.target instanceof Element)) return;
	if((event.target.classList.contains('timepicker-input') || event.target.classList.contains('hourpicker-input')) && typeof window.timepicker === 'function') {
		window.timepicker(event);
	}
});

document.addEventListener('keydown', function(event) {
	if(!(event.target instanceof Element)) return;
	const element = event.target.closest('[data-keydown-call]');
	if(element) invokeDataCall(element.getAttribute('data-keydown-call'), [event]);
}, true);

window.addEventListener('DOMContentLoaded', function() {
	$$('[data-init-set-date]').forEach(element => {
		setDate(element.getAttribute('data-target'), parseInt(element.getAttribute('data-init-set-date'), 10));
	});

	// no type=date support (el.type falls back to "text"): keep the field usable —
	// the value stays ISO and the .date() validator enforces the format on calculate
	$$('.input-field--date input').forEach(element => {
		if (element.type !== 'date') element.placeholder = 'yyyy-mm-dd';
	});

	applyPreset();
});

// Preset pages (/timer/5-minutes-timer/) are the tool with its fields pre-filled. The values
// come from data-preset on #calculator_form (see templates/calculators.html) — the page is
// otherwise identical to the tool, so nothing here is calculator-specific.
//
// The change event is what makes this work for every control: dropdowns, hint buttons and the
// numpad formatter all listen for it, so a preset write lands the same way a user's would.
// Autostart is deferred to the next frame because calculator.js is deferred from the body and
// must have defined window.calculate() before we press its button.
function applyPreset() {
	const form = _('calculator_form');
	if (!form || !form.hasAttribute('data-preset')) return;

	const read = (attribute) => {
		try {
			return JSON.parse(form.getAttribute(attribute)) || {};
		} catch (e) {
			return {};
		}
	};
	const fields = read('data-preset');
	// Dropdown options are translated, so those presets address the option by POSITION.
	const indexes = read('data-preset-index');

	const write = (element, apply) => {
		if (!element) return;
		apply(element);
		element.dispatchEvent(new Event('change', { bubbles: true }));
	};
	for (const id in fields) write(_(id), element => { element.value = fields[id]; });
	for (const id in indexes) write(_(id), element => { element.selectedIndex = indexes[id]; });

	if (!form.hasAttribute('data-preset-autostart')) return;
	requestAnimationFrame(() => {
		if (typeof window.calculate === 'function') window.calculate();
	});
}

// the calendar/clock icon next to a native date/time input opens the browser picker
// (the input itself keeps native behavior: segment typing on desktop, the OS wheels on
// phones)
document.addEventListener('click', function(event) {
	if(!(event.target instanceof Element)) return;
	const icon = event.target.closest('.input-field--date svg, .input-field--time svg');
	if(!icon) return;
	const input = icon.closest('.input-field').querySelector('input');
	try { input.showPicker(); } catch (e) { input.focus(); } // showPicker: Safari 16+/Chrome 99+
});

// ---- Shared finance helpers ----------------------------------------------------------
// Extracted from calculators/*/assets/js/calculator.js where the same code was copy-pasted
// across many calculators (and had already drifted in whitespace).
//
// WARNING — a local function does NOT shadow these. calculator.js is deferred from the
// page body, functions.js from the footer, so functions.js runs LAST and its
// `window.x = …` overwrites the calculator's top-level `function x(){}`. A calculator
// needing different behavior must use a DIFFERENT name (e.g. 401k's wholeDollars).
// tests-globals.js enforces this: a conflicting local definition fails `npm run tests`.

// Money formatter: $1,234.56. ~30 financial calculators use exactly this format.
window.currencyFormat = function(price){
	return '$' + Number(price).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
};

// Standard amortized monthly payment for a fixed-rate loan (finInterest in percent/year).
window.calculatePayment = function(finAmount, finMonths, finInterest){
	if(finInterest == 0) return finAmount / finMonths;
	var i = ((finInterest / 100) / 12),
		i_to_m = Math.pow((i + 1), finMonths),
		p = finAmount * ((i * i_to_m) / (i_to_m - 1));
	return Math.round(p * 100) / 100;
};

// Effective annual rate recovered from a known payment via bisection (APR-style solvers).
window.calculateInterest = function(finAmount, finMonths, finPayment, periods = 12){
	var min_rate = 0, max_rate = 100, mid_rate;
	while(min_rate < max_rate - 0.0001){
		mid_rate = (min_rate + max_rate) / 2;
		var j = mid_rate / (periods * 100),
			guessed_pmt = finAmount * (j / (1 - Math.pow(1 + j, finMonths * -1)));
		if(guessed_pmt > finPayment){
			max_rate = mid_rate;
		} else {
			min_rate = mid_rate;
		}
	}
	return mid_rate;
};

// Dropdown index -> compounding periods per year (0 = continuous). Order matches the
// shared Compound dropdown: monthly, semi-annually, quarterly, semi-monthly, biweekly,
// weekly, daily, annually, continuously.
window.compoundsPerYear = function(index){
	return [12, 2, 4, 24, 26, 52, 365, 1, 0][index] ?? 12;
};

// Dropdown index -> payback payments per year. Order matches the shared Pay Back dropdown:
// every day, week, 2 weeks, half month, month, quarter, 6 months, year.
window.paybacksPerYear = function(index){
	return [365, 52, 26, 24, 12, 4, 2, 1][index] ?? 12;
};
// Mobile results drawer: on phones the results (#result-drawer) live in a full-screen
// drawer, closed by default. The form card carries an orange tab on its right edge — the
// form's height, flush — showing the result header set vertically; tapping it, swiping
// left, or pressing Calculate opens the drawer (a tab/swipe open recalculates first). The
// drawer scrolls in its inner __scroll wrapper while its own "Close" tab stays put; tap it
// or swipe right to dismiss. The share button + system switchers move up beside the form's
// "Input Data" title while mobile, and back to their action bar on desktop. No-op on
// desktop (matchMedia) and in embeds (no #result-drawer). CSS lives in
// pages/calculator/_calculator.scss under @include r(767px).
(function initResultDrawer(){
	const drawer = document.getElementById('result-drawer');
	if(!drawer) return;
	// app pages of short calculators (body.inline-results, set by build-app.js) keep the
	// result in the page flow as a card under the form — no drawer chrome at all
	if(document.body.classList.contains('inline-results')) return initInlineResults(drawer);
	const scrollArea = drawer.querySelector('.calculator-results__scroll') || drawer;
	// a chart tooltip is positioned against the PAGE, while the drawer scrolls its inner
	// area — scrolling would leave the tip floating off its chart point, so dismiss it
	scrollArea.addEventListener('scroll', function(){
		const tip = document.getElementById('chartjs-tooltip');
		if(tip) tip.style.opacity = 0;
	}, { passive: true });
	const mq = window.matchMedia('(max-width: 767px)');
	const OPEN = 'calculator-results--open';

	const isMobile = () => mq.matches;
	const isOpen = () => drawer.classList.contains(OPEN);

	// remember the scroll position just before a tap: focusing the Calculate button nudges
	// the page scroll, and we restore this so opening the drawer never moves the form
	let preScrollY = 0;
	let openedScrollY = 0;
	let pinScrollY = 0;
	document.addEventListener('pointerdown', function(){ if(isMobile() && !isOpen()) preScrollY = window.scrollY; }, { passive: true });

	// ── the drawer's own tab: static "Input Data" pointing back to the form, sized and
	// positioned to line up with the form tab (see open()) ──
	const closeLabel = drawer.getAttribute('data-back-label') || 'Input Data';
	const peek = document.createElement('div');
	peek.className = 'calculator-results__peek';
	peek.setAttribute('aria-hidden', 'true');
	const resultsLabel = drawer.getAttribute('data-results-label') || 'Results';
	// each pill carries BOTH labels stacked in one grid cell — the foreign one is an
	// invisible ghost that holds the height, so the two pills are naturally equal and
	// no measuring is needed
	function peekContent(chevron){
		// a chevron on BOTH sides of the label — the pill reads as a handle either way up
		return '<span class="calculator-results__peek-chevron">' + chevron + '</span>' +
			'<span class="calculator-results__peek-labels">' +
				'<span class="calculator-results__peek-label"></span>' +
				'<span class="calculator-results__peek-label calculator-results__peek-label--ghost"></span>' +
			'</span>' +
			'<span class="calculator-results__peek-chevron">' + chevron + '</span>';
	}
	function fillPeek(el, ownLabel, ghostLabel){
		const spans = el.querySelectorAll('.calculator-results__peek-label');
		spans[0].textContent = ownLabel;
		spans[1].textContent = ghostLabel;
	}
	peek.innerHTML = peekContent('‹');
	fillPeek(peek, closeLabel, resultsLabel);
	drawer.prepend(peek);

	// dimming backdrop over the page areas the drawer leaves visible; tapping it dismisses
	const backdrop = document.createElement('div');
	backdrop.className = 'calculator-drawer-backdrop';
	document.body.appendChild(backdrop);
	backdrop.addEventListener('click', function(){ close(); });

	// ── the form-side tab: fixed to the viewport's right edge, reading "Results" —
	// screen chrome rather than part of the form card, so it rides along with the scroll ──
	const formCard = document.querySelector('#calculator_form .calculator-setting');
	let formPeek = null;
	if(formCard){
		formPeek = document.createElement('button');
		formPeek.type = 'button';
		formPeek.className = 'calculator-form-peek';
		formPeek.innerHTML = peekContent('›');
		fillPeek(formPeek, resultsLabel, closeLabel);
		formCard.appendChild(formPeek);
		formPeek.addEventListener('click', function(event){
			if(!isMobile()) return;
			event.stopPropagation();
			open(true);
		});
	}

	// the shared top edge for the drawer and both pills: the form card's own top (its
	// INPUT DATA header, measured in document coords so scroll doesn't move it), but never
	// higher than the companion banner's headroom needs
	function drawerReserve(){
		const topAd = document.querySelector('.calculator-drawer-topad');
		const reserve = topAd ? (topAd.offsetHeight || 112) + 24 : 0;
		const formTop = formCard ? Math.round(formCard.getBoundingClientRect().top + window.scrollY) : 0;
		return Math.max(reserve, formTop);
	}

	var PEEK_H = 300; // the standard pill height (matches the CSS on both pills)

	// the form pill sits exactly where the drawer's own pill will render (the drawer's
	// top edge), so opening swaps them in place instead of jumping
	function placePeek(){
		if(formPeek) formPeek.style.top = drawerReserve() + 'px';
	}

	// position/size the drawer: fixed viewport chrome, independent of where the page is
	// scrolled (also used to preview the drawer mid-drag)
	function sizeDrawer(){
		const reserve = drawerReserve();
		const maxH = window.innerHeight - reserve;
		drawer.style.top = reserve + 'px';
		drawer.style.maxHeight = maxH + 'px';
		// never shrinks below the pill, so the two always swap in place
		drawer.style.minHeight = Math.min(PEEK_H, maxH) + 'px';
	}

	// recalc=true recomputes the result first — used when the drawer is opened by a swipe or
	// the form tab (where Calculate wasn't pressed), so the drawer never shows a stale result
	function open(recalc){
		if(!isMobile() || isOpen()) return;
		if(recalc && typeof window.calculate === 'function'){
			try { window.calculate(); } catch(e){ /* invalid input surfaces as the error box */ }
		}
		openedScrollY = window.scrollY; // open() no longer scrolls, so 'before' is 'now'
		// the drawer's top edge starts where the form tab starts, so the site header and the
		// calculator title stay visible above it and the two tabs sit at the same level
		// (scrolled past the form, negative top falls back to 0). Its height follows the
		// result: at least the tab's height, at most the space left above the sticky ad —
		// beyond that the inner area scrolls. The page showing around it is dimmed.
		if(formCard){
			// open against the form's CURRENT position — no scroll-to-top first: with the
			// page slightly scrolled that jump made the drawer land a few px below the tab
			// the finger was just on
			sizeDrawer();
		}
		drawer.classList.add(OPEN);
		document.documentElement.classList.add('drawer-open');
		pinScrollY = window.scrollY; // hold the page here while open (see the scroll pin below)
		syncTableScrollBars(drawer);
		placeDrawerAds();
		scrollArea.scrollTop = 0;
	}

	// The companion banners: the top one centres in the strip above the drawer (the
	// drawer's top edge reserves room for it by construction), the bottom one centres in
	// whatever strip a short result leaves under the drawer — each hides (--tight) when
	// its strip can't fit the banner plus breathing room. Runs at open AND whenever a
	// banner's own size or the drawer's height changes — the real ad loads late and grows
	// the card, and a live recalc can regrow the drawer over the bottom strip.
	// the companion card's laid-out height (320×100 banner + 6px padding each side). Used as
	// a CONSTANT for the fit decision instead of the live offsetHeight: --tight is
	// display:none, so a hidden ad measures 0, and feeding that back through the
	// ResizeObserver flipped the decision between the 62 fallback and the real 112 every
	// frame — an endless show/hide blink under a tall result (reported on pace). A fixed
	// height makes the toggle idempotent, so it settles in one pass.
	const AD_H = 112;
	function placeDrawerAds(){
		if(!isOpen()) return;
		const dRect = drawer.getBoundingClientRect();
		const topAd = document.querySelector('.calculator-drawer-topad');
		if(topAd){
			topAd.style.top = Math.round(Math.max((dRect.top - AD_H) / 2, 0)) + 'px';
			topAd.classList.toggle('calculator-drawer-topad--tight', dRect.top < AD_H + 24);
		}
		const bottomAd = document.querySelector('.calculator-drawer-bottomad');
		if(bottomAd){
			const strip = window.innerHeight - dRect.bottom;
			bottomAd.style.top = Math.round(dRect.bottom + Math.max((strip - AD_H) / 2, 0)) + 'px';
			bottomAd.classList.toggle('calculator-drawer-bottomad--tight', strip < AD_H + 24);
		}
	}
	// banner growth moves both the in-strip placement and the pills' shared top edge;
	// drawer growth (a live recalc while open) moves the bottom strip
	if(window.ResizeObserver){
		const reflow = new ResizeObserver(function(){ placeDrawerAds(); placePeek(); });
		const topAdEl = document.querySelector('.calculator-drawer-topad');
		const bottomAdEl = document.querySelector('.calculator-drawer-bottomad');
		if(topAdEl) reflow.observe(topAdEl);
		if(bottomAdEl) reflow.observe(bottomAdEl);
		reflow.observe(drawer);
	}
	placePeek();
	window.addEventListener('resize', function(){ placePeek(); if(isOpen()) sizeDrawer(); });
	function close(){
		if(!isOpen()) return;
		drawer.classList.remove(OPEN);
		document.documentElement.classList.remove('drawer-open');
		// a Calculate tap nudges the page scroll while the drawer covered it; put it back so
		// the form is exactly where the user left it
		window.scrollTo(0, openedScrollY);
		// a chart tooltip summoned inside the drawer must not linger over the page
		const chartTip = document.getElementById('chartjs-tooltip');
		if(chartTip) chartTip.style.opacity = 0;
	}
	window.openResultDrawer = function(){ open(false); }; // Calculate already ran
	window.closeResultDrawer = close;

	// while the drawer is open the page behind must not move — the Calculate tap nudges the
	// window scroll asynchronously (after open()), which used to show through the strip above
	// the drawer; user scrolling is already locked, so pin any drift straight back
	window.addEventListener('scroll', function(){
		if(isOpen() && window.scrollY !== pinScrollY) window.scrollTo(0, pinScrollY);
	}, { passive: true });

	// the drawer tab dismisses
	peek.addEventListener('click', function(event){
		if(!isMobile()) return;
		event.stopPropagation();
		close();
	});

	// page-wide interactive swipe (in addition to Calculate / the tab tap): the drawer
	// follows the finger almost from the start of the gesture — left drags it in, right
	// drags it out — and on release it commits past ~20% of the width or snaps back.
	let x0 = 0, y0 = 0, touching = false, dragMode = null, dragTarget = null;
	document.addEventListener('touchstart', function(event){
		if(!isMobile() || event.touches.length !== 1){ touching = false; return; }
		touching = true;
		dragMode = null;
		dragTarget = event.target;
		if(!isOpen()) preScrollY = window.scrollY; // swipe-open must restore here on close
		x0 = event.touches[0].clientX;
		y0 = event.touches[0].clientY;
	}, { passive: true });
	document.addEventListener('touchmove', function(event){
		if(!touching || !isMobile() || event.touches.length !== 1) return;
		const dx = event.touches[0].clientX - x0;
		const dy = event.touches[0].clientY - y0;
		if(!dragMode){
			// engage once the gesture is clearly horizontal (small slop, so it feels instant)
			if(Math.abs(dx) < 12 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
			// a horizontally scrollable table owns the gesture — but only while it can still
			// scroll the way the finger drags it; parked at the relevant edge, the drawer
			// takes over (so a swipe right at the table's start closes the drawer instead of
			// dead-ending). RTL flips the scrollLeft range, hence the bounds dance.
			if(dragTarget instanceof Element && dragTarget.closest('.result-table__wrapper')){
				const w = dragTarget.closest('.result-table__wrapper');
				const max = w.scrollWidth - w.clientWidth;
				if(max > 1){
					const rtl = getComputedStyle(w).direction === 'rtl';
					const lower = rtl ? -max : 0;
					const upper = rtl ? 0 : max;
					const tableCanScroll = dx > 0 ? w.scrollLeft > lower + 1 : w.scrollLeft < upper - 1;
					if(tableCanScroll){ touching = false; return; }
				}
			}
			const mode = dx < 0 ? 'open' : 'close';
			if(mode === 'open' ? isOpen() : !isOpen()) return; // nothing to drag that way
			dragMode = mode;
			drawer.style.transition = 'none';
			if(mode === 'open') sizeDrawer(); // preview aligned with the visible form tab
		}
		event.preventDefault(); // the drawer owns this gesture now
		const width = drawer.getBoundingClientRect().width || window.innerWidth;
		if(dragMode === 'open'){
			const pull = Math.min(Math.max(-dx, 0), width);
			drawer.style.transform = 'translateX(' + (width - pull) + 'px)';
		} else {
			const push = Math.min(Math.max(dx, 0), width);
			drawer.style.transform = 'translateX(' + push + 'px)';
		}
	}, { passive: false });
	document.addEventListener('touchend', function(event){
		if(!touching) return;
		touching = false;
		const dx = event.changedTouches[0].clientX - x0;
		const dy = event.changedTouches[0].clientY - y0;
		if(dragMode){
			const width = drawer.getBoundingClientRect().width || window.innerWidth;
			// hand the position back to CSS: it animates from where the finger left off
			drawer.style.transition = '';
			drawer.style.transform = '';
			const commit = Math.abs(dx) > Math.max(64, width * 0.2);
			if(dragMode === 'open'){ if(commit) open(true); }
			else if(commit) close();
			dragMode = null;
			return;
		}
		// quick flick that never engaged the drag: keep the old shortcut
		if(Math.abs(dx) < 55 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
		if(dx < 0) open(true);
		else close();
	}, { passive: true });

	// mirror the result error box under the form (#form-error, mobile only via CSS) so an
	// invalid input shows in both the result and next to the form
	const errorBox = document.getElementById('error-box');
	const formError = document.getElementById('form-error');
	if(errorBox && formError){
		const mirrorError = function(){
			const active = errorBox.classList.contains('calculator-result--error-active');
			formError.classList.toggle('calculator-result--error-active', active);
			formError.innerHTML = active ? errorBox.innerHTML : '';
			const dupe = active && formError.querySelector('#error-list');
			if(dupe) dupe.removeAttribute('id'); // don't duplicate the id the input logic targets
		};
		new MutationObserver(mirrorError).observe(errorBox, { attributes: true, attributeFilter: ['class'], childList: true, subtree: true });
		mirrorError();
	}

	// leaving the mobile breakpoint drops the open state so desktop is never locked
	mq.addEventListener('change', function(){ if(!mq.matches) close(); });
})();

// custom horizontal scroll indicators for the wide tables under root (Android Chrome
// ignores ::-webkit-scrollbar and overlay bars hide until touched, so we draw our own);
// shared by the results drawer and the inline result card, styled under #result-drawer
function syncTableScrollBars(root){
	root.querySelectorAll('.result-table__wrapper').forEach(function(w){
		let bar = (w.nextElementSibling && w.nextElementSibling.classList.contains('drawer-hscroll')) ? w.nextElementSibling : null;
		if(w.scrollWidth - w.clientWidth <= 10){ if(bar) bar.remove(); return; }
		if(!bar){
			bar = document.createElement('div');
			bar.className = 'drawer-hscroll';
			bar.setAttribute('aria-hidden', 'true');
			bar.innerHTML = '<div class="drawer-hscroll__thumb"></div>';
			w.after(bar);
			w.addEventListener('scroll', function(){ positionThumb(w, bar); }, { passive: true });
		}
		positionThumb(w, bar);
	});
}
function positionThumb(w, bar){
	const thumb = bar.firstElementChild;
	// fixed short thumb (not proportional): it travels the track faster and is easier
	// to spot than a near-full-width sliver
	const track = bar.clientWidth || 1;
	const width = Math.min(112, track);
	// RTL tables start scrolled to their right edge and scrollLeft runs from 0 down to
	// negative values, so the progress is measured from the right and the thumb mirrored
	const rtl = getComputedStyle(w).direction === 'rtl';
	const p = Math.abs(w.scrollLeft) / (w.scrollWidth - w.clientWidth || 1);
	const left = ((rtl ? 1 - p : p) * (track - width)) + 'px';
	// write only on change: the inline card re-syncs from a mutation observer, and a
	// same-value style write would still record a mutation and spin it
	if(thumb.style.width !== width + 'px') thumb.style.width = width + 'px';
	if(thumb.style.left !== left) thumb.style.left = left;
}

// Inline results (the app's short calculators, see initResultDrawer): the result card sits
// under the form from the start and live recalc keeps it current. Its first header gets the
// translated "RESULT:" prefix (rendered by app.css from data-result-label), and pressing
// Calculate — which on drawer pages opens the drawer — scrolls the card into the band
// between the top edge and the native keypad / Calculate bar when it sits below them.
function initInlineResults(drawer){
	// the card title is the first VISIBLE header: a title bar, or a table's header row (one
	// spanning cell, or column headers whose first cell is blank — the prefix fills it). A
	// calculator can swap result blocks by mode (ideal-weight's text vs table), so the pick
	// is redone whenever the result changes
	const label = drawer.getAttribute('data-result-label');
	let marked = null;
	function markTitle(){
		const headers = drawer.querySelectorAll('#calculator_result .table-cell--only-title, #calculator_result th.indigo');
		const header = Array.prototype.find.call(headers, function(h){ return h.offsetParent !== null; }) || null;
		if(header === marked) return;
		if(marked){
			marked.removeAttribute('data-result-label');
			(marked.tagName === 'TH' ? marked.closest('tr') : marked).classList.remove('inline-results__title');
		}
		marked = header;
		if(!header) return;
		header.setAttribute('data-result-label', label);
		(header.tagName === 'TH' ? header.closest('tr') : header).classList.add('inline-results__title');
	}
	function sync(){
		if(label) markTitle();
		syncTableScrollBars(drawer); // wide tables get the drawer's scroll indicator
	}
	sync();
	// a recalc can swap blocks and change table widths; the marking above edits attributes
	// too, hence the "unchanged pick" exit in markTitle
	// the digit roll rewrites the card every 30 ms; syncing waits until it settles instead of
	// forcing a layout read (table scroll widths) after every rewrite
	let pending = 0;
	function syncWhenSettled(){
		pending = window.animationsRunning ? requestAnimationFrame(syncWhenSettled) : 0;
		if(!pending) sync();
	}
	new MutationObserver(function(){
		cancelAnimationFrame(pending);
		pending = requestAnimationFrame(syncWhenSettled);
	}).observe(drawer, { childList: true, characterData: true, attributes: true, subtree: true });
	window.addEventListener('resize', function(){ syncTableScrollBars(drawer); });
	window.openResultDrawer = function(){
		const rect = drawer.getBoundingClientRect();
		const root = document.documentElement.classList;
		// the native keypad band (NumpadBridge's 420) or the Calculate bar (the app
		// reports its height as --app-bar; app.css's 88 until then)
		const bar = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--app-bar')) || 88;
		const bottom = window.innerHeight - (root.contains('numpad-open') || root.contains('select-walk') ? 420 : bar);
		if(rect.bottom <= bottom) return;
		// a card taller than the band keeps its top in view instead
		window.scrollBy({ top: Math.min(rect.bottom - bottom, Math.max(rect.top - 72, 0)), behavior: 'smooth' });
	};
}

// Live recalc (desktop + mobile): editing the form recomputes the result after a short
// pause. A valid change updates the result right away (and clears a shown error); an
// invalid one changes nothing — the error waits for an explicit Calculate press (the
// input.probe mode above suppresses rendering and aborts at input.valid()).
(function initLiveRecalc(){
	const form = document.getElementById('calculator_form');
	if(!form) return;
	let timer = null;
	function probeRecalc(){
		if(typeof window.calculate !== 'function') return;
		input.probe = true;
		input.probeFailed = false;
		try {
			window.calculate();
			// a successful live recalc animates the fresh digits, same as a Calculate press
			if(!input.probeFailed && typeof window.animateElements === 'function') window.animateElements();
		}
		catch(e){ /* a mid-edit state that throws is treated like a failed probe */ }
		finally { input.probe = false; }
	}
	['input', 'change'].forEach(function(type){
		form.addEventListener(type, function(){
			clearTimeout(timer);
			timer = setTimeout(probeRecalc, 150);
		}, true);
	});
})();

// Fullscreen toggle (the phone-only button in the form title): the standard API with the
// webkit fallback; where neither exists (iPhone Safari) the button removes itself.
window.toggleFullscreen = function(){
	const root = document.documentElement;
	if(document.fullscreenElement || document.webkitFullscreenElement){
		(document.exitFullscreen || document.webkitExitFullscreen).call(document);
	} else {
		(root.requestFullscreen || root.webkitRequestFullscreen).call(root);
	}
};
(function initFullscreen(){
	const btn = document.querySelector('.calculator-fullscreen');
	if(!btn) return;
	const root = document.documentElement;
	if(!root.requestFullscreen && !root.webkitRequestFullscreen){ btn.remove(); return; }
	['fullscreenchange', 'webkitfullscreenchange'].forEach(function(type){
		document.addEventListener(type, function(){
			root.classList.toggle('is-fullscreen', !!(document.fullscreenElement || document.webkitFullscreenElement));
		});
	});
})();

// ---- Mobile numeric keypad -----------------------------------------------------------
// Phones get an on-screen keypad for [data-numpad] fields instead of the native keyboard
// (the OS decimal layouts lack a minus key on iOS): it edits the FOCUSED FORM FIELD
// directly — keys insert at the caret and fire `input`, so live recalc follows. The nav
// row walks the form's visible fields (with the metric/imperial switcher when the form
// has one), Calculate presses the form's own button (result opens in the standard
// drawer), and the key layout adapts to the field: minus only on data-negative fields,
// dot dropped when the calculator's validator rejects fractions.
(function initNumpad(){
	const isPhone = false; // plugin build: no on-screen keypad inside the iframe
	if(!isPhone) return;
	const inputs = $$('[data-numpad]');
	if(!inputs.length) return;
	inputs.forEach(function(input){ input.setAttribute('inputmode', 'none'); });
	// rows injected later (date/gpa/grade "add more" fields) get stamped on their first
	// pointerdown — it precedes focus, so the native keyboard never opens for them either
	document.addEventListener('pointerdown', function(event){
		if(event.target instanceof Element && event.target.hasAttribute('data-numpad')) event.target.setAttribute('inputmode', 'none');
	});

	const pad = document.createElement('div');
	pad.className = 'numpad';
	pad.innerHTML =
		'<div class="numpad__nav">' +
			'<button type="button" class="numpad__nav-key" data-numpad-key="prev" aria-label="Previous field">' +
				'<svg width="20" height="20" viewBox="0 0 24 24" fill="none"><path d="M6 15l6-6 6 6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
				'<span class="numpad__nav-label"></span>' +
			'</button>' +
			// the next-key mirrors prev: label first, chevron trailing
			'<button type="button" class="numpad__nav-key" data-numpad-key="next" aria-label="Next field">' +
				'<span class="numpad__nav-label"></span>' +
				'<svg width="20" height="20" viewBox="0 0 24 24" fill="none"><path d="M6 9l6 6 6-6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
			'</button>' +
		'</div>' +
		'<div class="numpad__grid">' +
			['1','2','3','back','4','5','6','hide','7','8','9','.'].map(function(key){
				if(key === 'back') return '<button type="button" class="numpad__key numpad__key--muted" data-numpad-key="back" aria-label="Delete">' +
					'<svg width="27" height="27" viewBox="0 0 24 24" fill="none"><path d="M8.6 5H19a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H8.6a2 2 0 0 1-1.5-.68L2.7 13.3a2 2 0 0 1 0-2.6l4.4-5.02A2 2 0 0 1 8.6 5z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M11.2 9.5l5 5m0-5l-5 5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>' +
				'</button>';
				if(key === 'hide') return '<button type="button" class="numpad__key numpad__key--muted" data-numpad-key="hide" aria-label="Hide keyboard">' +
					'<svg width="27" height="27" viewBox="0 0 24 24" fill="none"><rect x="3" y="3" width="18" height="12" rx="2" stroke="currentColor" stroke-width="1.8"/><path d="M8 11h8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M9 19l3 3 3-3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
				'</button>';
				return '<button type="button" class="numpad__key" data-numpad-key="' + key + '">' + key + '</button>';
			}).join('') +
			'<button type="button" class="numpad__key" data-numpad-key="-">-</button>' +
			'<button type="button" class="numpad__key" data-numpad-key="0">0</button>' +
			'<button type="button" class="numpad__key numpad__key--done" data-numpad-key="done">Calculate</button>' +
		'</div>';
	document.body.appendChild(pad);

	let target = null;
	// closing the drawer blurs the field; by the time the focusout timeout runs the
	// drawer-open class is already gone — remember WHEN it went, so that blur doesn't
	// take the pad down with it
	let drawerClosedAt = 0;
	new MutationObserver(function(){
		if(!document.documentElement.classList.contains('drawer-open')) drawerClosedAt = Date.now();
	}).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
	const prevKey = pad.querySelector('[data-numpad-key="prev"]');
	const nextKey = pad.querySelector('[data-numpad-key="next"]');

	// if the calculator has a metric/imperial (or 12/24h) switcher, mirror it in the nav
	// row as a segmented control in the pad's own style; tapping toggles the real one and
	// moves focus to the current field's system twin (they share data-target)
	const formSystemToggle = document.querySelector('[data-system-toggle]');
	let systemSegA = null, systemSegB = null;
	if(formSystemToggle){
		const svgs = formSystemToggle.querySelectorAll('svg');
		const systemCell = document.createElement('div');
		systemCell.className = 'numpad__nav-key numpad__nav-key--system';
		systemSegA = document.createElement('span');
		systemSegA.className = 'numpad__system-seg';
		systemSegB = document.createElement('span');
		systemSegB.className = 'numpad__system-seg';
		if(svgs[0]) systemSegA.appendChild(svgs[0].cloneNode(true));
		if(svgs[1]) systemSegB.appendChild(svgs[1].cloneNode(true));
		systemCell.appendChild(systemSegA);
		systemCell.appendChild(systemSegB);
		const nav = pad.querySelector('.numpad__nav');
		nav.classList.add('numpad__nav--system');
		nav.insertBefore(systemCell, prevKey);
		systemCell.addEventListener('pointerdown', function(event){
			event.preventDefault();
			// the real switcher's click runs the standard path: toggle + recalc + animate
			formSystemToggle.click();
			syncSystemToggle();
			const link = target && target.getAttribute('data-target');
			let twin = null;
			if(link) document.querySelectorAll('[data-numpad][data-target="' + link + '"]').forEach(function(f){ if(!twin && f.offsetParent) twin = f; });
			if(!twin && (!target || !target.offsetParent)) twin = visibleFields()[0];
			if(twin){ twin.setAttribute('inputmode', 'none'); twin.focus({ preventScroll: true }); }
			else updateNav();
		});
	}
	function syncSystemToggle(){
		if(!systemSegA) return;
		const metric = formSystemToggle.classList.contains('system-switcher--active');
		systemSegA.classList.toggle('numpad__system-seg--active', !metric);
		systemSegB.classList.toggle('numpad__system-seg--active', metric);
	}

	// the form's visible numpad fields, document order. Hidden ones are not nav stops —
	// offsetParent misses the collapsed Options accordion (max-height: 0 clips the body
	// while the children keep their boxes), hence the zero-height ancestor walk. Nor are
	// greyed-out rows (.disabled, Speed's answer field): they take no taps either.
	function visibleFields(){
		return Array.from($$('[data-numpad]')).filter(function(field){
			if(field.disabled || !field.offsetParent || field.closest('.disabled')) return false;
			for(let el = field.parentElement; el && el !== document.body; el = el.parentElement){
				if(el.offsetHeight === 0) return false;
			}
			return true;
		});
	}

	// Which keys a field supports. MINUS is opt-in by markup (data-negative — validators
	// are too loose to infer it). DOT is probed against the calculator's own validator
	// (the silent probe mode live recalc uses, magnitude-preserving so cross-field rules
	// don't misfire); integer-only fields lose the key. Cached per field for the session.
	// The probe runs a full calculate(), so it never runs inside the focus tap itself (see
	// applyCaps): on mortgage-sized pages that made the tap a long task and failed INP.
	const capsCache = new WeakMap();
	function probeAccepts(field, value){
		if(typeof window.calculate !== 'function') return true;
		const saved = field.value;
		// the probe now runs after focus, when the pad may have selected the old value for
		// replacement: writing .value drops that selection, so it is put back with the value
		const selection = [field.selectionStart, field.selectionEnd, field.selectionDirection];
		field.value = value;
		input.probe = true;
		input.probeFailed = false;
		let ok = false;
		try { window.calculate(); ok = !input.probeFailed; }
		catch(e){ ok = false; }
		finally { input.probe = false; input.probeFailed = false; }
		field.value = saved;
		if(selection[0] !== null) field.setSelectionRange(selection[0], selection[1], selection[2] || 'none');
		return ok;
	}
	function fieldCaps(field){
		let caps = capsCache.get(field);
		if(!caps){
			const whole = ((field.value || '').replace(/,/g, '').replace(/^-/, '') || '1').split('.')[0] || '1';
			caps = { dot: probeAccepts(field, whole + '.5') };
			capsCache.set(field, caps);
			// the probe ran calculate() on the probe value: a validated one recomputed the
			// (hidden) results, and even a rejected one has already pushed it through twin
			// sync (ft/in -> cm) — nudge live recalc to put the real numbers back either way
			field.dispatchEvent(new Event('input', { bubbles: true }));
		}
		return caps;
	}
	// sets the pad's key classes for the focused field. Known caps apply at once; an
	// unprobed field shows MINUS from markup and DOT optimistically, and the probe runs
	// after the next frame is painted so the tap's own paint is not held up by calculate()
	function applyCaps(field){
		pad.classList.toggle('numpad--nominus', !field.hasAttribute('data-negative'));
		const known = capsCache.get(field);
		if(known){ pad.classList.toggle('numpad--nodot', !known.dot); return; }
		pad.classList.remove('numpad--nodot');
		requestAnimationFrame(function(){
			setTimeout(function(){
				const caps = fieldCaps(field);
				if(target === field) pad.classList.toggle('numpad--nodot', !caps.dot);
			}, 0);
		});
	}

	// the row caption — the .input__title of the label wrapper
	function rowTitle(field){
		const title = field && field.closest('label')?.querySelector('.input__title');
		return title ? title.textContent.trim() : '';
	}

	// the field's caption for the nav keys: the row title, plus the unit when several
	// inputs share one field box ("Height · ft" vs "Height · in")
	function fieldLabel(field){
		let label = rowTitle(field);
		const wrap = field && field.closest('.input-field');
		if(label && wrap && wrap.querySelectorAll('[data-numpad]').length > 1){
			const next = field.nextElementSibling;
			if(next && next.classList.contains('input-field__hint')) label += ' · ' + next.textContent.trim();
		}
		return label;
	}

	function updateNav(){
		const fields = visibleFields();
		const index = fields.indexOf(target);
		// a `disabled` <button> fires no pointerdown, so preventDefault never runs and the
		// tap blurs the field — dim with a class instead and no-op the move at the ends
		const noPrev = index <= 0;
		const noNext = index < 0 || index >= fields.length - 1;
		prevKey.classList.toggle('numpad__nav-key--off', noPrev);
		nextKey.classList.toggle('numpad__nav-key--off', noNext);
		prevKey.querySelector('.numpad__nav-label').textContent = noPrev ? '' : fieldLabel(fields[index - 1]);
		nextKey.querySelector('.numpad__nav-label').textContent = noNext ? '' : fieldLabel(fields[index + 1]);
	}

	// scroll the page so the focused field sits in the band between the header edge and
	// the keypad — only when it's actually outside it (no jump for a visible field)
	function scrollFieldIntoBand(){
		if(!target) return;
		const box = target.closest('.input-field') || target;
		const r = box.getBoundingClientRect();
		const top = 72;
		const bottom = window.innerHeight - pad.offsetHeight - 16;
		if(r.top < top) window.scrollBy({ top: r.top - top, behavior: 'smooth' });
		else if(r.bottom > bottom) window.scrollBy({ top: r.bottom - bottom, behavior: 'smooth' });
	}

	document.addEventListener('focusin', function(event){
		if(!(event.target instanceof Element) || !event.target.hasAttribute('data-numpad')) return;
		target = event.target;
		document.documentElement.classList.add('numpad-open');
		syncSystemToggle();
		applyCaps(target);
		updateNav();
		setTimeout(scrollFieldIntoBand, 120);
	});

	// The pad closes only on purpose: its hide key, a swipe down, or another kind of
	// field (select, textarea, date) taking the focus. A tap that lands anywhere else
	// while the pad is up — a Male/Female switcher, a tab, empty space beside a field —
	// must not blur the target: the prevented pointerdown keeps the caret (the click
	// still fires, so switchers and tabs work; iOS's ghost mousedown is skipped too).
	const FOCUS_TAKERS = 'input:not([type="radio"]):not([type="checkbox"]):not([type="button"]):not([type="submit"]), textarea, select, [contenteditable]';
	document.addEventListener('pointerdown', function(event){
		if(!target || !(event.target instanceof Element) || pad.contains(event.target)) return;
		if(event.target.closest(FOCUS_TAKERS)) return;
		event.preventDefault();
	});

	// ...but a switch may hide the field being edited (converter ↔ calculator tabs, the
	// metric/imperial toggle): hop to its system twin or the first visible field, and
	// fold only when the new panel has no keypad field at all
	document.addEventListener('click', function(){
		if(!target) return;
		setTimeout(function(){
			if(!target || visibleFields().indexOf(target) !== -1) return;
			const link = target.getAttribute('data-target');
			let next = null;
			if(link) document.querySelectorAll('[data-numpad][data-target="' + link + '"]').forEach(function(f){ if(!next && f.offsetParent) next = f; });
			if(!next) next = visibleFields()[0];
			if(next){ next.setAttribute('inputmode', 'none'); next.focus({ preventScroll: true }); }
			else { target.blur(); hide(); }
		}, 0);
	});

	document.addEventListener('focusout', function(event){
		if(event.target !== target) return;
		// taps on the pad keep focus (pointerdown is prevented) — an actual focus move closes it
		setTimeout(function(){
			const active = document.activeElement;
			if(active === target) return;
			if(active && active.hasAttribute('data-numpad')) return; // switched fields
			// the result drawer over the pad grabs focus — the pad waits underneath,
			// including the blur fired by the drawer's own closing
			if(document.documentElement.classList.contains('drawer-open')) return;
			if(Date.now() - drawerClosedAt < 600) return;
			// focus went nowhere (a programmatic blur, a field hidden by a tab switch):
			// the pad keeps its field and puts the caret back on the next key tap
			if(!active || active === document.body) return;
			hide();
		}, 0);
	});

	// iOS synthesizes a mousedown ~300ms after the tap even when pointerdown was
	// prevented, and an unprevented mousedown BLURS the focused field — kill it for the
	// whole pad, so nav/key taps never lose the caret.
	pad.addEventListener('mousedown', function(event){ event.preventDefault(); });

	// pointerdown (not click): preventDefault keeps focus and the caret in the input. It
	// runs for EVERY tap inside the pad — gaps between keys included.
	pad.addEventListener('pointerdown', function(event){
		event.preventDefault();
		const key = event.target.closest('[data-numpad-key]');
		if(!key) return;
		if(!target) return;
		// the drawer steals focus while it's up — put the caret back on the first key tap
		if(document.activeElement !== target) target.focus({ preventScroll: true });
		const action = key.getAttribute('data-numpad-key');
		if(action === '-' && pad.classList.contains('numpad--nominus')) return;
		if(action === '.' && pad.classList.contains('numpad--nodot')) return;
		if(action === 'hide'){
			target.blur();
			hide();
			swallowNextClick();
			return;
		}
		if(action === 'prev' || action === 'next'){
			const fields = visibleFields();
			const to = fields[fields.indexOf(target) + (action === 'next' ? 1 : -1)];
			// preventScroll: the browser's own focus-scroll is abrupt; scrollFieldIntoBand
			// glides only when the field is actually out of view
			if(to){ to.setAttribute('inputmode', 'none'); to.focus({ preventScroll: true }); }
			return;
		}
		if(action === 'done'){
			// exactly the form's Calculate: recalc, digit animation, the result drawer —
			// which slides in OVER the pad (the pad stays put underneath, see the z-index
			// bump in _numpad.scss); closing the drawer drops straight back to typing.
			// swallow: the iOS ghost click lands ~300ms later, when the drawer already
			// covers this spot — unswallowed it tapped INTO the drawer (its close tab
			// included), reading as "the click went right through the pad"
			const actionButton = document.querySelector('#action-button');
			if(actionButton) actionButton.click();
			swallowNextClick();
			return;
		}
		editTarget(action);
		// hold-to-repeat on backspace: after a beat, keep deleting until the finger lifts
		if(action === 'back'){
			stopBackspaceRepeat();
			backspaceDelay = setTimeout(function(){
				backspaceRepeat = setInterval(function(){
					if(!target || !target.value){ stopBackspaceRepeat(); return; }
					editTarget('back');
				}, 70);
			}, 450);
		}
	});

	// one keypad edit against the focused field: insert at the caret, or delete back
	function editTarget(action){
		const start = target.selectionStart === null ? target.value.length : target.selectionStart;
		const end = target.selectionEnd === null ? target.value.length : target.selectionEnd;
		if(action === 'back'){
			if(start === end && start > 0) target.setRangeText('', start - 1, end, 'end');
			else target.setRangeText('', start, end, 'end');
		} else {
			target.setRangeText(action, start, end, 'end');
		}
		target.dispatchEvent(new Event('input', { bubbles: true }));
	}

	let backspaceDelay = null, backspaceRepeat = null;
	function stopBackspaceRepeat(){
		clearTimeout(backspaceDelay);
		clearInterval(backspaceRepeat);
		backspaceDelay = backspaceRepeat = null;
	}
	// lifting the finger anywhere ends the repeat (pointercancel covers scroll takeovers)
	document.addEventListener('pointerup', stopBackspaceRepeat);
	document.addEventListener('pointercancel', stopBackspaceRepeat);

	// swipe down on the pad dismisses it (like the hide key); past the threshold an
	// orange "release to close" pill says so. A clearly vertical gesture only.
	const dismissHint = document.createElement('div');
	dismissHint.className = 'numpad-dismiss';
	dismissHint.innerHTML =
		'<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M6 9l6 6 6-6" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
		'<span>Close</span>';
	document.body.appendChild(dismissHint);

	const SWIPE_CLOSE = 80;
	let swipeStartY = null, swipeStartX = null;
	function isDismiss(x, y){
		const dy = y - swipeStartY;
		return dy > SWIPE_CLOSE && dy > Math.abs(x - swipeStartX) * 1.5;
	}
	pad.addEventListener('touchstart', function(event){
		const t = event.touches[0];
		swipeStartY = t ? t.clientY : null;
		swipeStartX = t ? t.clientX : null;
	}, { passive: true });
	pad.addEventListener('touchmove', function(event){
		if(swipeStartY === null || !event.touches[0]) return;
		dismissHint.classList.toggle('numpad-dismiss--show', isDismiss(event.touches[0].clientX, event.touches[0].clientY));
	}, { passive: true });
	pad.addEventListener('touchend', function(event){
		dismissHint.classList.remove('numpad-dismiss--show');
		if(swipeStartY === null) return;
		const t = event.changedTouches[0];
		const closing = t && isDismiss(t.clientX, t.clientY);
		swipeStartY = null;
		swipeStartX = null;
		if(closing){
			if(target) target.blur();
			hide();
			swallowNextClick();
		}
	}, { passive: true });

	function hide(){
		document.documentElement.classList.remove('numpad-open');
		target = null;
	}

	// iOS synthesizes mouse events after a tap even when pointerdown/touch was prevented;
	// with the pad gone they would hit-test whatever sits underneath (once the Ask AI
	// banner, navigating away). Eat the one mousedown+click pair that follows closing.
	function swallowNextClick(){
		const swallow = function(event){
			event.preventDefault();
			event.stopPropagation();
			if(event.type === 'click'){
				document.removeEventListener('mousedown', swallow, true);
				document.removeEventListener('click', swallow, true);
			}
		};
		document.addEventListener('mousedown', swallow, true);
		document.addEventListener('click', swallow, true);
		setTimeout(function(){
			document.removeEventListener('mousedown', swallow, true);
			document.removeEventListener('click', swallow, true);
		}, 700);
	}
})();

// ---- Thousands grouping in numeric fields --------------------------------------------
// English pages show big numbers with comma groups (400,000) in the money/number inputs.
// Display-only: the field unformats while focused (raw digits for editing/caret), formats
// back on blur and on programmatic changes (hints); the validator strips the commas, so
// nothing downstream ever parses a grouped string. Other locales keep raw values — their
// group separators collide with the site-wide dot decimal convention.
(function initThousands(){
	if(!/^en/.test(document.documentElement.lang || 'en')) return;
	const fields = $$('[data-numpad]');
	if(!fields.length) return;

	function format(input){
		// digits that are not a decimal quantity (binary "10101010") opt out — input/number.html
		if(input.hasAttribute('data-ungrouped')) return;
		const raw = input.value.replace(/,/g, '');
		if(raw === '' || isNaN(raw)) return;
		const parts = raw.split('.');
		const sign = parts[0].startsWith('-') ? '-' : '';
		const int = parts[0].replace('-', '');
		if(int.length < 4) return; // nothing to group
		input.value = sign + int.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (parts.length > 1 ? '.' + parts.slice(1).join('.') : '');
	}
	function unformat(input){
		if(input.value.includes(',')) input.value = input.value.replace(/,/g, '');
	}

	fields.forEach(format);
	document.addEventListener('focusin', function(event){
		if(event.target instanceof Element && event.target.hasAttribute('data-numpad')) unformat(event.target);
	});
	document.addEventListener('focusout', function(event){
		if(event.target instanceof Element && event.target.hasAttribute('data-numpad')) format(event.target);
	});
	// hints and other programmatic writes fire change while the field is unfocused
	document.addEventListener('change', function(event){
		if(event.target instanceof Element && event.target.hasAttribute('data-numpad') && document.activeElement !== event.target) format(event.target);
	});
})();
