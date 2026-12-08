// Loads the optional calculator modules the markup asks for, the way the site's app.js does
// for the calculator.io pages. app.js itself (site menu, search, modals) is not part of the
// plugin, so without this the schedule tables, the Options panel and input masks would stay
// inert. Specifiers are literal so the paths resolve relative to this file.
const failed = (module) => (e) => console.error(`Failed to load ${module}`, e);

if (document.querySelector('.result-table__dialog')) import('./dialog-table.js').catch(failed('dialog-table'));
if (document.querySelector('[data-inputmask]')) import('./mask.js').catch(failed('mask'));
if (document.querySelector('.calculator-content--options')) import('./options.js').catch(failed('options'));
if (document.querySelector('.dropdown-icon')) import('./dropdown-icon.js').catch(failed('dropdown-icon'));
