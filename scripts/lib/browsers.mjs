// Launching the three Playwright browsers, and making sure each one is closed
// (which removes its temporary profile folder) on success, on failure and on
// Ctrl+C.
//
// TEMP and TMP point at the demo's own .tmp/ folder first, so the profiles
// land there and the before/after count only sees this demo's folders.
import { mkdirSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { chromium, firefox, webkit } from 'playwright-core';

const PREFIXES = ['playwright_chromiumdev_profile-', 'playwright_firefoxdev_profile-', 'playwright_webkitdev_profile-', 'playwright-artifacts-'];
export const ENGINES = { chromium, firefox, webkit };

export function useOwnTempFolder() {
  const dir = fileURLToPath(new URL('../../.tmp/', import.meta.url));
  mkdirSync(dir, { recursive: true });
  process.env.TEMP = dir;
  process.env.TMP = dir;
  return dir;
}

export function countProfileFolders() {
  return readdirSync(tmpdir()).filter((name) => PREFIXES.some((p) => name.startsWith(p))).length;
}

// Headless Chromium runs the separate headless shell, so the simplest honest
// test is to start the browser and close it again.
export async function isInstalled(name) {
  try {
    const browser = await ENGINES[name].launch({ headless: true });
    await browser.close();
    return true;
  } catch {
    return false;
  }
}

export async function installedEngines() {
  const found = [];
  for (const name of Object.keys(ENGINES)) if (await isInstalled(name)) found.push(name);
  return found;
}

const open = new Set();

export async function launch(name) {
  const browser = await ENGINES[name].launch({ headless: true });
  open.add(browser);
  return browser;
}

export async function closeBrowser(browser) {
  open.delete(browser);
  await browser.close().catch(() => {});
}

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, async () => {
    for (const browser of open) await browser.close().catch(() => {});
    process.exit(130);
  });
}
