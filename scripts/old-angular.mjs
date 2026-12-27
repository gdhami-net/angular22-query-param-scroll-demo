// npm run old: builds the same sources with Angular 22.2.7 (in old-angular/)
// and runs the two opt-out steps on it in Chromium. Needs
// `npm install --prefix old-angular` once.
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { countProfileFolders, useOwnTempFolder } from './lib/browsers.mjs';
import { withBuild } from './measure.mjs';
import { filterClick, sortChange } from './scenarios.mjs';

export function oldAngularInstalled() {
  return existsSync('old-angular/node_modules/@angular/router/package.json');
}

export async function checkOldAngular() {
  for (const item of ['src', 'angular.json', 'tsconfig.json', 'tsconfig.app.json']) {
    cpSync(item, `old-angular/${item}`, { recursive: true, force: true });
  }
  const router = JSON.parse(readFileSync('old-angular/node_modules/@angular/router/package.json', 'utf8')).version;
  // Only the main build: withInMemoryScrolling({ scrollPositionRestoration: 'enabled' }).
  const build = spawnSync('npx ng build', { cwd: 'old-angular', shell: true, encoding: 'utf8' });
  const log = `${build.stdout}\n${build.stderr}`;
  if (build.status !== 0) return { router, built: false, log };
  const { version, result } = await withBuild('chromium', 'old-angular/dist/enabled/browser', async (browser, base) => ({
    filterManual: await filterClick(browser, base, '/opt-out'),
    sortManual: await sortChange(browser, base, '/opt-out'),
    scrollAttribute: await (async () => {
      const page = await browser.newPage();
      try {
        await page.goto(`${base}/opt-out`, { waitUntil: 'domcontentloaded' });
        await page.waitForSelector('[data-filter="in-stock"]');
        return await page.getAttribute('[data-filter="in-stock"]', 'scroll');
      } finally {
        await page.close();
      }
    })(),
  }));
  return { router, built: true, log, browser: version, ...result };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!oldAngularInstalled()) {
    console.error('old-angular/node_modules is missing: run npm install --prefix old-angular first');
    process.exit(1);
  }
  useOwnTempFolder();
  const before = countProfileFolders();
  const r = await checkOldAngular();
  console.log(`@angular/router ${r.router}: build ${r.built ? 'succeeded' : 'FAILED'}`);
  const warnings = r.log.split('\n').filter((l) => /warning|error|NG\d{4}/i.test(l));
  console.log(warnings.length ? warnings.join('\n') : 'no warning or error lines in the build output');
  if (r.built) {
    console.log(`chromium ${r.browser}, scrollY before -> after`);
    console.log(`  filter link, scroll="manual"     ${r.filterManual.before} -> ${r.filterManual.after}`);
    console.log(`  sort from code, scroll: manual   ${r.sortManual.before} -> ${r.sortManual.after}`);
    console.log(`  the link's scroll attribute in the DOM: ${JSON.stringify(r.scrollAttribute)}`);
  }
  console.log(`browser profile folders left behind: ${countProfileFolders() - before}`);
}
