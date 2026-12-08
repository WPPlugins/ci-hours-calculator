// Shows/hides imperial vs metric inputs based on the saved system preference.
// Loaded as a blocking script at the same spot in the form where the inline
// version lived (templates/input/actionbar.html), so it still runs at the same
// parse point — after the form inputs, before the rest of the page.
$$(".imperial-system-item, .metric-system-item").forEach(function (element, index) {
	element.classList.remove("system-item-hidden");
});
$$((defaultSystem == "metric") ? ".imperial-system-item" : ".metric-system-item").forEach(function (element, index) {
	element.classList.add("system-item-hidden");
});
if (defaultSystem == "metric") $('.system-switcher').classList.add('system-switcher--active');
