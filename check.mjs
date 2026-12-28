// npm run check: builds the three variants, then checks every claim the post
// makes in Chromium, and in Firefox and WebKit when Playwright has them.
// Each line prints PASS, FAIL or SKIP; the run fails on any FAIL.
import { execSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { countProfileFolders, installedEngines, useOwnTempFolder } from './scripts/lib/browsers.mjs';
import { measureAll, print } from './scripts/measure.mjs';
import { checkOldAngular, oldAngularInstalled } from './scripts/old-angular.mjs';
import { LATER, START, stalls } from './scripts/scenarios.mjs';

let failed = 0;
function check(label, ok, detail = '') {
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? `  (${detail})` : ''}`);
}
const version = (pkg, root = '.') => JSON.parse(readFileSync(join(root, 'node_modules', pkg, 'package.json'), 'utf8')).version;

// The RouterLink class declaration in the router's published types.
function routerLinkTypes(root) {
  const dir = join(root, 'node_modules/@angular/router/types');
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.d.ts'))) {
    const text = readFileSync(join(dir, file), 'utf8');
    const start = text.indexOf('declare class RouterLink ');
    if (start >= 0) return text.slice(start, text.indexOf('\n}', start));
  }
  return '';
}

// 1. The scroll input exists in 22.3.4 and not in 22.2.7.
const router = version('@angular/router');
check(`@angular/router is ${router}`, router === '22.3.4');
const newTypes = routerLinkTypes('.');
check(
  `RouterLink ${router} declares a scroll input that takes "manual" or "after-transition"`,
  /readonly scroll: i\d+\.InputSignal<"after-transition" \| "manual" \| undefined>;/.test(newTypes),
);
if (oldAngularInstalled()) {
  const oldRouter = version('@angular/router', 'old-angular');
  const oldTypes = routerLinkTypes('old-angular');
  check(`RouterLink ${oldRouter} has no scroll input`, oldTypes.length > 0 && !/\bscroll\b/.test(oldTypes));
}

// 2. Build the three variants of app.config.ts.
console.log('\nng build x3 (enabled, top, no-scrolling) ...');
const buildLog = execSync('npm run build 2>&1', { encoding: 'utf8' });
check('the three builds succeed with no warning', !/warning/i.test(buildLog));

useOwnTempFolder();
const profilesBefore = countProfileFolders();
const engines = await installedEngines();
check('Chromium is installed for this Playwright', engines.includes('chromium'));
for (const e of ['firefox', 'webkit']) if (!engines.includes(e)) console.log(`SKIP  ${e} is not installed for this Playwright`);
console.log(`measuring in ${engines.join(', ')} ...`);
const all = await measureAll(engines);
print(all);
console.log('');

// The shopper's view after a filter click: still looking at the same rows
// (every in-stock row that was on screen is still on screen), or not.
const sameRows = (r) => r.inStockRowsSeen > 0 && r.inStockRowsStillOnScreen === r.inStockRowsSeen;
const rowsNote = (r) => `scrollY ${r.before} -> ${r.after}, in-stock rows still on screen ${r.inStockRowsStillOnScreen}/${r.inStockRowsSeen}`;

for (const engine of engines) {
  const { enabled, top, 'no-scrolling': none } = all[engine];
  const tag = (s) => `${engine}: ${s}`;

  // 3. Which settings send a query-only click to the top.
  check(tag('no withInMemoryScrolling: a filter click leaves the shopper on the same rows'), none.filterDefault.before === START && none.filterDefault.after > 0 && sameRows(none.filterDefault), rowsNote(none.filterDefault));
  check(tag('no withInMemoryScrolling: the sort leaves scrollY alone'), none.sortDefault.after === START);
  check(tag("'enabled': a filter click jumps to the top"), enabled.filterDefault.before === START && enabled.filterDefault.after === 0 && enabled.filterDefault.inStockRowsStillOnScreen === 0);
  check(tag("'top': a filter click jumps to the top"), top.filterDefault.before === START && top.filterDefault.after === 0);
  check(tag("'enabled' and 'top': router.navigate() for the sort jumps to the top"), enabled.sortDefault.after === 0 && top.sortDefault.after === 0);
  check(tag("'enabled' and 'top': clicking the filter that is already on jumps to the top too"), enabled.againDefault.after === 0 && top.againDefault.after === 0);

  // 4. The opt-out, on the link and in code. The router leaves the scroll
  // alone; the browser's scroll anchoring keeps the rows the shopper was
  // looking at in place, so scrollY drops by the height of the rows removed
  // above them.
  for (const [name, m] of [['enabled', enabled], ['top', top]]) {
    const r = m.filterManual;
    check(tag(`'${name}': scroll="manual" on the link leaves the shopper on the same rows`), r.before === START && r.after > 0 && r.after <= START && sameRows(r), rowsNote(r));
  }
  const na = enabled.noAnchoring;
  check(tag('with overflow-anchor: none, scrollY stays put and the list slides under the shopper'), na.after === START && na.inStockRowsStillOnScreen < na.inStockRowsSeen, rowsNote(na));
  check(tag("'enabled' and 'top': scroll: 'manual' in router.navigate() leaves scrollY alone"), enabled.sortManual.after === START && top.sortManual.after === START);
  check(tag("'enabled' and 'top': the active filter clicked again with scroll=\"manual\" stays"), enabled.againManual.after === START && top.againManual.after === START);

  // 5. Back, Forward and a real page change, with the opt-out on.
  const h = enabled.historyManual;
  check(tag("'enabled': after an opt-out filter click, a product page still starts at the top"), h.afterFilter > 0 && h.onProductPage === 0);
  check(
    tag("'enabled': Back, Back, Forward restore each list position"),
    h.backToFiltered === LATER && h.backToUnfiltered === START && h.forwardToFiltered === LATER,
    `Back ${h.backToFiltered}, Back ${h.backToUnfiltered}, Forward ${h.forwardToFiltered}`,
  );
  const d = enabled.historyDefault;
  check(
    tag("'enabled': with default links the filter jumps, and Back still finds the old position"),
    d.afterFilter === 0 && d.backToUnfiltered === START,
    `filter -> ${d.afterFilter}, second Back -> ${d.backToUnfiltered}`,
  );
  const t = top.historyManual;
  check(tag("'top': Back and Forward go to the top even after opt-out clicks"), t.backToFiltered === 0 && t.backToUnfiltered === 0 && t.forwardToFiltered === 0);

  // What an app gives up when it switches restoration off to stop the jump.
  const n = none.historyManual;
  check(tag('no withInMemoryScrolling: the second Back does not find the list where the shopper left it'), n.backToUnfiltered !== START, `second Back -> ${n.backToUnfiltered}, the list was left at ${START}`);
  // Both histories are the same case here: without restoration the link's attribute has nothing to switch off.
  const pages = [none.historyDefault.onProductPage, n.onProductPage];
  if (engine === 'webkit') {
    check(tag('no withInMemoryScrolling: the product page opens part-way down, where the list was'), pages.every((y) => y === LATER), `product page at ${pages.join(' and ')}`);
  } else {
    // Firefox lands on either one from run to run, so this is printed and not tested.
    console.log(`INFO  ${tag(`no withInMemoryScrolling: the product page opened at ${pages.join(' and ')} in two tries`)}`);
  }

  // 6. A shorter list, and a list that loads late (the README covers these).
  const s = enabled.shortList;
  check(tag('a filter that leaves 12 products: the page ends higher up, never at the top'), s.products === 12 && s.after > 0 && s.after <= s.maxScroll, `${s.after}, max ${s.maxScroll}`);
  const lb = enabled.lateBlank;
  // Chromium comes back to the same pixel value, so the rows are what counts.
  check(tag('list emptied while it loads: none of the rows the shopper was reading are left, even with scroll="manual"'), lb.products === 80 && lb.inStockRowsStillOnScreen === 0, `ends at ${lb.after}, in-stock rows still on screen ${lb.inStockRowsStillOnScreen}/${lb.inStockRowsSeen}`);
  check(tag('old list kept on screen while it loads: the shopper stays on the same rows'), enabled.lateKeep.products === 80 && sameRows(enabled.lateKeep), rowsNote(enabled.lateKeep));
}

// 7. The same sources on Angular 22.2.7, before the scroll input existed.
let old = null;
if (!oldAngularInstalled()) {
  console.log('SKIP  Angular 22.2.7: run npm install --prefix old-angular first');
} else {
  console.log('\nng build with Angular 22.2.7 ...');
  old = await checkOldAngular();
  check(`Angular ${old.router}: scroll="manual" on a RouterLink compiles with no error and no warning`, old.built && !/warning|error/i.test(old.log));
  if (old.built) {
    console.log(`  chromium ${old.browser}: filter link ${old.filterManual.before} -> ${old.filterManual.after}, sort ${old.sortManual.before} -> ${old.sortManual.after}`);
    check(`Angular ${old.router}: the attribute is only an attribute, and the page still jumps`, old.scrollAttribute === 'manual' && old.filterManual.after === 0);
    check(`Angular ${old.router}: scroll: 'manual' in router.navigate() already works`, old.sortManual.before === START && old.sortManual.after === START);
  }
}

check('no browser profile folder is left behind', countProfileFolders() === profilesBefore);
console.log(`INFO  page loads that stalled and were tried again on a new page: ${stalls.count}`);

await mkdir('results', { recursive: true });
await writeFile('results/check.json', JSON.stringify({ all, old }, null, 1));

console.log(failed ? `\n${failed} check(s) FAILED` : '\nall checks passed');
process.exit(failed ? 1 : 0);
