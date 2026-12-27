// npm run measure: runs every scenario against the three builds in dist/, in
// each Playwright browser that is installed, prints the scroll positions and
// writes them to results/measure.json. Run `npm run build` first.
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { closeBrowser, countProfileFolders, installedEngines, launch, useOwnTempFolder } from './lib/browsers.mjs';
import { startServer } from './lib/serve.mjs';
import { filterClick, filterThenHistory, sameFilterTwice, sortChange } from './scenarios.mjs';

export const BUILDS = ['enabled', 'top', 'no-scrolling'];

export async function measureBuild(browser, base) {
  return {
    filterDefault: await filterClick(browser, base, '/default'),
    filterManual: await filterClick(browser, base, '/opt-out'),
    // The same click with the browser's scroll anchoring switched off.
    noAnchoring: await filterClick(browser, base, '/opt-out', 'in-stock', 300, '* { overflow-anchor: none; }'),
    sortDefault: await sortChange(browser, base, '/default'),
    sortManual: await sortChange(browser, base, '/opt-out'),
    historyManual: await filterThenHistory(browser, base, '/opt-out'),
    historyDefault: await filterThenHistory(browser, base, '/default'),
    shortList: await filterClick(browser, base, '/opt-out', 'on-sale'),
    lateBlank: await filterClick(browser, base, '/opt-out-slow', 'in-stock', 800),
    lateKeep: await filterClick(browser, base, '/opt-out-slow-keep', 'in-stock', 800),
    againDefault: await sameFilterTwice(browser, base, '/default'),
    againManual: await sameFilterTwice(browser, base, '/opt-out'),
  };
}

// Serves one dist folder and runs `fn(browser, url)` in one browser.
export async function withBuild(engine, distFolder, fn) {
  const server = await startServer(distFolder);
  const browser = await launch(engine);
  try {
    return { version: browser.version(), result: await fn(browser, server.url) };
  } finally {
    await closeBrowser(browser);
    await server.close();
  }
}

export async function measureAll(engines) {
  const out = {};
  for (const engine of engines) {
    out[engine] = {};
    for (const build of BUILDS) {
      const { version, result } = await withBuild(engine, `dist/${build}/browser`, measureBuild);
      out[engine].version = version;
      out[engine][build] = result;
    }
  }
  return out;
}

const arrow = (r) => `${String(r.before).padStart(5)} -> ${r.after}`;
const rows = (r) => `${arrow(r).padEnd(14)} in-stock rows still on screen ${r.inStockRowsStillOnScreen}/${r.inStockRowsSeen}, top row ${r.firstRowBefore} -> ${r.firstRowAfter}`;

export function print(all) {
  for (const [engine, byBuild] of Object.entries(all)) {
    console.log(`\n${engine} ${byBuild.version}, window 1000 x 800, scrollY before -> after`);
    for (const build of BUILDS) {
      const m = byBuild[build];
      if (!m) continue;
      const h = (x) =>
        `filter ${x.clickedFilterAt}->${x.afterFilter}, scroll to ${x.scrolledTo}, product ${x.onProductPage}, ` +
        `Back ${x.backToFiltered}, Back ${x.backToUnfiltered}, Forward ${x.forwardToFiltered}`;
      console.log(`  ${build}`);
      console.log(`    filter link, router default      ${rows(m.filterDefault)}`);
      console.log(`    filter link, scroll="manual"     ${rows(m.filterManual)}`);
      console.log(`    same, overflow-anchor: none      ${rows(m.noAnchoring)}`);
      console.log(`    sort from code, default          ${arrow(m.sortDefault)}`);
      console.log(`    sort from code, scroll: manual   ${arrow(m.sortManual)}`);
      console.log(`    history, default links           ${h(m.historyDefault)}`);
      console.log(`    history, scroll="manual" links   ${h(m.historyManual)}`);
      console.log(`    "On sale" (${m.shortList.products} left), manual       ${arrow(m.shortList)}  (max scroll ${m.shortList.maxScroll})`);
      console.log(`    list emptied while loading       ${rows(m.lateBlank)}`);
      console.log(`    old list kept while loading      ${rows(m.lateKeep)}`);
      console.log(`    same filter again, default       ${arrow(m.againDefault)}`);
      console.log(`    same filter again, manual        ${arrow(m.againManual)}`);
    }
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  for (const build of BUILDS) {
    if (!existsSync(`dist/${build}/browser/index.html`)) {
      console.error(`dist/${build} is missing: run npm run build first`);
      process.exit(1);
    }
  }
  useOwnTempFolder();
  const before = countProfileFolders();
  const engines = await installedEngines();
  const all = await measureAll(engines);
  print(all);
  await mkdir('results', { recursive: true });
  await writeFile('results/measure.json', JSON.stringify(all, null, 1));
  console.log(`\nbrowser profile folders left behind: ${countProfileFolders() - before}`);
}
