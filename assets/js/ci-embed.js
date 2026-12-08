// WordPress-side script of the calculator plugin: keeps each calculator iframe exactly as
// tall as the calculator inside it. The iframe page (ci-init.js) reports its document height
// with postMessage whenever it changes; we accept a report only from the iframe's own window
// and origin, then set that iframe's height.
(function () {
	'use strict';

	var HEIGHT_MESSAGE = 'ci-calculator-height';
	var HELLO_MESSAGE = 'ci-calculator-hello';
	var MAX_HEIGHT = 20000;

	function frames() {
		return document.querySelectorAll('iframe.ci-calc__frame');
	}

	function frameOrigin(frame) {
		try {
			return new URL(frame.src, window.location.href).origin;
		} catch (e) {
			return null;
		}
	}

	window.addEventListener('message', function (event) {
		var data = event.data;
		if (!data || data.type !== HEIGHT_MESSAGE) return;
		var height = Number(data.height);
		if (!isFinite(height) || height < 0) return;

		Array.prototype.forEach.call(frames(), function (frame) {
			if (frame.contentWindow !== event.source) return;
			if (event.origin !== frameOrigin(frame)) return;
			frame.style.height = Math.min(Math.ceil(height), MAX_HEIGHT) + 'px';
		});
	});

	// A frame that has not navigated yet still shows its initial about:blank; reading that
	// location works only same-origin, so a failure means a cross-origin page is already in.
	function hasLoaded(frame) {
		try {
			return frame.contentWindow.location.href !== 'about:blank';
		} catch (e) {
			return true;
		}
	}

	// Ask a frame to report its height again, in case its first report came before we listened.
	function hello(frame) {
		var origin = frameOrigin(frame);
		if (frame.contentWindow && origin) frame.contentWindow.postMessage({ type: HELLO_MESSAGE }, origin);
	}

	function init() {
		Array.prototype.forEach.call(frames(), function (frame) {
			frame.addEventListener('load', function () { hello(frame); });
			if (hasLoaded(frame)) hello(frame);
		});
	}

	if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
	else init();
})();
