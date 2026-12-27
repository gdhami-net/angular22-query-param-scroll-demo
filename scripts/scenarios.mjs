// What a shopper does, step by step, with window.scrollY read after each step.
// Every function opens its own page and closes it in a finally block.

export const VIEWPORT = { width: 1000, height: 800 };
export const START = 2400; // half-way down the 120-product list
export const LATER = 1800; // where the shopper scrolls to after the filter

// Two animation frames and a short pause: the router scrolls after the new
// view has rendered, so reading scrollY sooner could miss it.
async function settle(page, ms = 300) {
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await page.waitForTimeout(ms);
}

const scrollY = (page) => page.evaluate(() => Math.round(window.scrollY));

async function scrollTo(page, y) {
  await page.evaluate((top) => window.scrollTo(0, top), y);
  await settle(page, 100);
  return scrollY(page);
}

// How many times a page load stalled and was tried again (see open()).
export const stalls = { count: 0 };

// A fresh page on `url`. On this laptop, with other browsers busy, Chromium
// sometimes held a page's first request back for 30 s or more before sending
// it. That has nothing to do with scrolling, so a load that takes over 15 s is
// closed and tried again on a new page, at most twice, and counted.
async function open(browser, url) {
  for (let attempt = 1; ; attempt++) {
    const page = await browser.newPage({ viewport: VIEWPORT });
    // The position at the moment of the click or the change, read by the page
    // itself, so nothing the test tool does before the click can blur it.
    await page.addInitScript(() => {
      const note = () => {
        window.__yAtEvent = Math.round(window.scrollY);
      };
      addEventListener('click', note, true);
      addEventListener('change', note, true);
    });
    try {
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 15000 });
    } catch (error) {
      await page.close();
      if (error.name !== 'TimeoutError' || attempt === 3) throw error;
      stalls.count++;
      continue;
    }
    await page.waitForSelector('[data-product="1"]');
    await settle(page);
    return page;
  }
}

// A real mouse click at the middle of the element. The filter bar is sticky,
// so the links are on screen wherever the page is.
async function clickBox(page, selector) {
  const box = await page.locator(selector).boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

async function waitForUrl(page, test, ms) {
  await page.waitForURL(test, { waitUntil: 'commit' });
  await settle(page, ms);
}

const atEvent = (page) => page.evaluate(() => window.__yAtEvent);
const count = async (page) => Number((await page.textContent('[data-count]')).trim().split(' ')[0]);
const maxScroll = (page) => page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);

// The ids of the product rows the shopper can see: inside the window and below
// the 64 px sticky filter bar.
const onScreen = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('a[data-product]')]
      .filter((a) => {
        const r = a.getBoundingClientRect();
        return r.bottom > 64 && r.top < window.innerHeight;
      })
      .map((a) => Number(a.dataset.product)),
  );

// products.ts: product i + 1 is in stock unless i % 3 === 2.
const inStock = (id) => (id - 1) % 3 !== 2;

// One click on a filter link that only changes the query string. Besides
// scrollY, it reports how many of the in-stock rows the shopper could see
// before the click are still on screen after it.
export async function filterClick(browser, base, path, filter = 'in-stock', waitMs = 300, css = '') {
  const page = await open(browser, base + path);
  try {
    if (css) await page.addStyleTag({ content: css });
    await scrollTo(page, START);
    const seen = await onScreen(page);
    await clickBox(page, `[data-filter="${filter}"]`);
    await waitForUrl(page, (u) => u.searchParams.get('show') === filter, waitMs);
    const now = await onScreen(page);
    const kept = seen.filter(inStock);
    return {
      before: await atEvent(page),
      after: await scrollY(page),
      products: await count(page),
      maxScroll: await maxScroll(page),
      firstRowBefore: seen[0],
      firstRowAfter: now[0],
      inStockRowsSeen: kept.length,
      inStockRowsStillOnScreen: kept.filter((id) => now.includes(id)).length,
    };
  } finally {
    await page.close();
  }
}

// The same filter link clicked twice: the second click asks for the URL the
// page already has, so the router skips that navigation.
export async function sameFilterTwice(browser, base, path) {
  const page = await open(browser, base + path);
  try {
    await clickBox(page, '[data-filter="in-stock"]');
    await waitForUrl(page, (u) => u.searchParams.get('show') === 'in-stock');
    await scrollTo(page, START);
    await clickBox(page, '[data-filter="in-stock"]');
    await settle(page);
    return { before: await atEvent(page), after: await scrollY(page) };
  } finally {
    await page.close();
  }
}

// The sort box, which navigates from code with router.navigate().
export async function sortChange(browser, base, path) {
  const page = await open(browser, base + path);
  try {
    await scrollTo(page, START);
    await page.selectOption('[data-sort]', 'price');
    await waitForUrl(page, (u) => u.searchParams.get('sort') === 'price');
    return { before: await atEvent(page), after: await scrollY(page) };
  } finally {
    await page.close();
  }
}

// Filter, scroll a bit, open a product, then Back, Back and Forward.
export async function filterThenHistory(browser, base, path) {
  const page = await open(browser, base + path);
  const onList = (show) => (u) => u.pathname === path && u.searchParams.get('show') === show;
  try {
    const r = {};
    await scrollTo(page, START);
    await clickBox(page, '[data-filter="in-stock"]');
    await waitForUrl(page, onList('in-stock'));
    r.clickedFilterAt = await atEvent(page);
    r.afterFilter = await scrollY(page);

    r.scrolledTo = await scrollTo(page, LATER);
    const id = await page.evaluate(() => document.elementFromPoint(500, 400)?.closest('a[data-product]')?.getAttribute('data-product'));
    await page.mouse.click(500, 400);
    await waitForUrl(page, (u) => u.pathname === `/product/${id}`);
    r.product = Number(id);
    r.onProductPage = await scrollY(page);

    await page.evaluate(() => history.back());
    await waitForUrl(page, onList('in-stock'));
    r.backToFiltered = await scrollY(page);

    await page.evaluate(() => history.back());
    await waitForUrl(page, onList(null));
    r.backToUnfiltered = await scrollY(page);

    await page.evaluate(() => history.forward());
    await waitForUrl(page, onList('in-stock'));
    r.forwardToFiltered = await scrollY(page);
    return r;
  } finally {
    await page.close();
  }
}
