// Early page bootstrap, loaded as a blocking script in <head> (replaces the
// inline script in templates/header/head.html for CSP without 'unsafe-inline').
// Must run before the stylesheet/body: defines the DOM shorthands and applies
// the saved theme to <html> to avoid a flash of the wrong theme.
window._ = document.getElementById.bind(document);
window.$ = document.querySelector.bind(document);
window.$$ = document.querySelectorAll.bind(document);
window.defaultSystem = localStorage.getItem("system") || "imperial";
window.locale = document.documentElement.lang;
// Reveal the Android app banner (templates/header/app-banner.html) before the body parses,
// so it is in place on first paint. A data attribute, not a class: themes.js and app.js
// assign <html>'s classList wholesale and would wipe a class. Not in frames, and not under
// automation (test captures, crawlers).
// The same guards pick the store the house promo in an empty ad slot links to
// (templates/ads/fallback.html): html[data-store="android"|"ios"|"desktop"]. iPadOS reports a
// Mac UA, so a touch "Mac" counts as iOS; every other browser is "desktop" (a QR code to the
// /app install link). Without the attribute (frames, automation) the slot keeps the Ask AI
// promo. Kept apart from data-app-banner: closing the banner dismisses the strip, not the promo.
try {
	if (!navigator.webdriver && window.self === window.top) {
		var ua = navigator.userAgent;
		var store = /android/i.test(ua) ? "android"
			: (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) ? "ios" : "desktop";
		document.documentElement.setAttribute("data-store", store);
	}
} catch (e) {}
try {
	if (/android/i.test(navigator.userAgent) && !navigator.webdriver && window.self === window.top
		&& localStorage.getItem("androidAppBanner") !== "dismissed") {
		document.documentElement.setAttribute("data-app-banner", "");
	}
} catch (e) {}
