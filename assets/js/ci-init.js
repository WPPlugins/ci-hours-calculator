// Bootstrap for the plugin's iframe page (index.html), loaded as a blocking script in <head>.
// Reads the shortcode options from the query string (?theme=light|dark|auto&accent=rrggbb),
// applies them, and reports the document height to the WordPress page that embeds us.
// Companion of ci-embed.js, which receives the height on the WordPress side.
(function () {
	'use strict';

	window._ = document.getElementById.bind(document);
	window.$ = document.querySelector.bind(document);
	window.$$ = document.querySelectorAll.bind(document);
	window.defaultSystem = 'imperial';

	var HEIGHT_MESSAGE = 'ci-calculator-height';
	var HELLO_MESSAGE = 'ci-calculator-hello';

	var root = document.documentElement;
	var params = new URLSearchParams(window.location.search);

	// ---- Theme -----------------------------------------------------------------------------
	var mode = params.get('theme');
	if (mode !== 'dark' && mode !== 'auto') mode = 'light';
	var media = window.matchMedia('(prefers-color-scheme: dark)');

	// The calculator scripts (and chart.js) choose their colours from localStorage 'theme'.
	// This page shares its origin with the host site, so the value is answered from here
	// instead of being written: the visitor's own 'theme' setting on the site stays untouched.
	var scriptTheme = mode === 'auto' ? 'system' : mode;
	try {
		var nativeGetItem = Storage.prototype.getItem;
		Storage.prototype.getItem = function (key) {
			return key === 'theme' ? scriptTheme : nativeGetItem.call(this, key);
		};
	} catch (e) {}

	function isDark() {
		return mode === 'dark' || (mode === 'auto' && media.matches);
	}

	function applyTheme() {
		root.classList.toggle('dark', isDark());
		// Charts keep their colours in a global switchTheme (function or list of functions),
		// the same hook the calculator.io site header uses.
		if (typeof switchTheme === 'undefined' || switchTheme === null) return;
		var list = Array.isArray(switchTheme) ? switchTheme : [switchTheme];
		list.forEach(function (fn) {
			if (typeof fn === 'function') fn(isDark() ? 'dark' : 'light');
		});
	}

	root.classList.toggle('dark', isDark());
	if (mode === 'auto') {
		if (media.addEventListener) media.addEventListener('change', applyTheme);
		else media.addListener(applyTheme);
	}

	// ---- Charts -----------------------------------------------------------------------------
	// Chart.js sizes a canvas from its width/height attributes while keeping that ratio, which
	// does not fit a box whose width comes from the page. Switch the ratio lock off right after
	// the library has run (the load event fires before the next deferred script, the
	// calculator's own chart.js, creates its charts); ci-widget.css gives the box its shape.
	document.addEventListener('load', function (event) {
		if (event.target && event.target.id === 'chartjs_lib' && window.Chart) {
			window.Chart.defaults.maintainAspectRatio = false;
		}
	}, true);

	// ---- Accent colour ---------------------------------------------------------------------
	var accent = params.get('accent');
	if (accent && /^[0-9a-fA-F]{3}([0-9a-fA-F]{3})?$/.test(accent)) {
		root.style.setProperty('--ci-accent', '#' + accent);
		root.setAttribute('data-ci-accent', '');
	}

	// ---- Height reporting ------------------------------------------------------------------
	var lastHeight = -1;
	var scheduled = false;

	function postHeight(force) {
		scheduled = false;
		if (window.parent === window || !document.body) return;
		// body, not <html>: the root's scrollHeight never drops below the iframe's own height,
		// so the frame could grow but never shrink again.
		var height = Math.ceil(document.body.getBoundingClientRect().height);
		if (height === lastHeight && !force) return;
		lastHeight = height;
		window.parent.postMessage({ type: HEIGHT_MESSAGE, height: height }, '*');
	}

	function schedule() {
		if (scheduled) return;
		scheduled = true;
		window.requestAnimationFrame(function () { postHeight(false); });
	}

	document.addEventListener('DOMContentLoaded', function () {
		if (typeof ResizeObserver === 'function') new ResizeObserver(schedule).observe(document.body);
		window.addEventListener('resize', schedule);
		window.addEventListener('load', schedule);
		postHeight(true);
	});

	// The parent may attach its listener after our first report; it says hello once it has.
	window.addEventListener('message', function (event) {
		if (event.source === window.parent && event.data && event.data.type === HELLO_MESSAGE) postHeight(true);
	});
})();
