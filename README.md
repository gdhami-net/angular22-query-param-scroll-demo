# angular22-query-param-scroll-demo

A shop list in Angular 22.3 with the router's scroll restoration on, and filter links that change
only the query string (`?show=in-stock`). It measures, in Chromium, Firefox and WebKit, where the
page is after each click:

- with `withInMemoryScrolling({ scrollPositionRestoration: 'enabled' })` and with `'top'`, a
  query-only click sends the page to the top, and so does a sort that calls `router.navigate()`;
- `scroll="manual"` on the `RouterLink` (new in Angular 22.3.0) keeps the reader on the rows they
  were reading, and `scroll: 'manual'` in `router.navigate()` does the same from code;
- with `'enabled'`, Back and Forward still restore each list position after opt-out clicks, and a
  product page still opens at the top;
- built with Angular 22.2.7, `scroll="manual"` on a link compiles with no error and no warning and
  does nothing, while `scroll: 'manual'` in `router.navigate()` already works.

It goes with the post
[Stop the page jumping to the top when a filter changes the URL in Angular](https://gdhami.net/blog/stop-the-page-jumping-to-the-top-when-a-filter-changes-the-url-in-angular).

## Run it

```
npm install
npm install --prefix old-angular
npx playwright-core install chromium firefox webkit
npm run check
```

`npm run check` builds the app three times (`dist/enabled`, `dist/top`, `dist/no-scrolling`; only
`app.config.ts` differs), serves each build from a small static server on a free port, and runs
every scenario in each installed browser. Each line prints PASS, FAIL, SKIP or INFO, and the run
exits 1 on any FAIL. It also builds the same sources with Angular 22.2.7 in `old-angular/`. Firefox
and WebKit are skipped, with a SKIP line, when Playwright doesn't have them.

`npm run measure` prints the raw positions without the checks (run `npm run build` first), and
`npm run old` runs only the Angular 22.2.7 part. `npm start` serves the app for a look by hand:
`/default` uses the router's default links, `/opt-out` the links with `scroll="manual"`.

## The page

Fixed heights, so the numbers are easy to follow: header 56 px, intro 600 px, a sticky filter bar
of 64 px, then 120 product rows of 60 px. 80 products are in stock and 12 on sale. The window is
1000 x 800. Every scenario scrolls to 2,400 px (product 29 at the top of the window), then clicks
with a real mouse click. The page records `scrollY` itself, in a capture listener, at the moment of
the click.

The check counts the in-stock rows that were on screen before the click and are still on screen
after it. That count, more than `scrollY`, is what "the reader kept their place" means here (see
scroll anchoring below).

## Tool versions

- Node 26.12.1, npm 11.20.0, Windows 11
- Angular 22.3.4 (`@angular/core`, `common`, `compiler`, `compiler-cli`, `platform-browser`,
  `router`), `@angular/build` and `@angular/cli` 22.3.2, TypeScript 6.0.3, RxJS 7.8.2
- `old-angular/`: Angular 22.2.7 (the last 22.2 release), `@angular/build` and `@angular/cli` 22.2.8
- playwright-core 1.66.0, with Chromium 160.0.8195.19 (headless shell), Firefox 162.0 and WebKit
  27.2. 1.66.1 is out; 1.66.0 is pinned because its browser builds were the ones already installed.

## What the post leaves out

- **Scroll anchoring.** After an opt-out filter click, `scrollY` goes from 2,400 to 1,860, not
  2,400. The filter removes nine out-of-stock rows above the window (9 x 60 = 540 px), and the
  browser's scroll anchoring moves the position so the rows on screen stay where they were. With
  `overflow-anchor: none`, `scrollY` stays at 2,400 and the list slides under the reader. A test that
  asserts `scrollY === before` fails for the right behaviour.
- **The filter that's already on.** Clicking it again doesn't change the URL, and the router skips
  the navigation, yet with `'enabled'` or `'top'` the page still goes to the top. With
  `scroll="manual"` it stays.
- **A shorter list.** "On sale" leaves 12 rows, so the page can only scroll 680 px. After the click
  it sits at 540 (Chromium, Firefox) or 680 (WebKit): higher up, never at the top.
- **A list that loads late.** `/opt-out-slow` empties the list for 400 ms before the filtered rows
  arrive. Firefox and WebKit end near the top (20 px), even with the opt-out, because there's
  nothing left to scroll. Chromium ended where it started. `/opt-out-slow-keep` keeps the old rows on
  screen until the new ones arrive, and the reader stays on the same rows in all three browsers.
- **`'top'` and history.** With `'top'`, Back and Forward also go to the top, opt-out or not. Only
  `'enabled'` restores positions.
- **No scroll setting at all** (the router's default, `'disabled'`). Filter clicks stay put, but
  history doesn't come back right: the second Back puts the list at 3,240 instead of 2,400 in all
  three browsers, and in WebKit a product page opens 1,800 px down, where the list was. Firefox does
  that in most runs and opens it at the top in the others. Chromium opened it at the top here. The
  check tests WebKit and prints the other two as INFO.
- **Page loads on a busy machine.** On the laptop this ran on, Chromium sometimes held a page's
  first request back for 30 s or more. The static server answers with `connection: close`, and a
  page load over 15 s is retried on a new page (at most twice). The check prints how many loads
  were retried. It has nothing to do with scrolling.

## Output of `npm run check`

A real run on 2026-12-28 (it took 200 s on this laptop), pasted from its log. After a run,
`results/check.json` holds every number for every browser.

```
PASS  @angular/router is 22.3.4
PASS  RouterLink 22.3.4 declares a scroll input that takes "manual" or "after-transition"
PASS  RouterLink 22.2.7 has no scroll input

ng build x3 (enabled, top, no-scrolling) ...
PASS  the three builds succeed with no warning
PASS  Chromium is installed for this Playwright
measuring in chromium, firefox, webkit ...

chromium 160.0.8195.19, window 1000 x 800, scrollY before -> after
  enabled
    filter link, router default       2400 -> 0     in-stock rows still on screen 0/8, top row 30 -> 1
    filter link, scroll="manual"      2400 -> 1860  in-stock rows still on screen 8/8, top row 30 -> 31
    same, overflow-anchor: none       2400 -> 2400  in-stock rows still on screen 0/8, top row 30 -> 44
    sort from code, default           2400 -> 0
    sort from code, scroll: manual    2400 -> 2400
    history, default links           filter 2400->0, scroll to 1800, product 0, Back 1800, Back 2400, Forward 1800
    history, scroll="manual" links   filter 2400->1860, scroll to 1800, product 0, Back 1800, Back 2400, Forward 1800
    "On sale" (12 left), manual        2400 -> 540  (max scroll 680)
    list emptied while loading        2400 -> 2400  in-stock rows still on screen 0/8, top row 30 -> 44
    old list kept while loading       2400 -> 1860  in-stock rows still on screen 8/8, top row 30 -> 31
    same filter again, default        2400 -> 0
    same filter again, manual         2400 -> 2400
  top
    filter link, router default       2400 -> 0     in-stock rows still on screen 0/8, top row 30 -> 1
    filter link, scroll="manual"      2400 -> 1860  in-stock rows still on screen 8/8, top row 30 -> 31
    same, overflow-anchor: none       2400 -> 2400  in-stock rows still on screen 0/8, top row 30 -> 44
    sort from code, default           2400 -> 0
    sort from code, scroll: manual    2400 -> 2400
    history, default links           filter 2400->0, scroll to 1800, product 0, Back 0, Back 0, Forward 0
    history, scroll="manual" links   filter 2400->1860, scroll to 1800, product 0, Back 0, Back 0, Forward 0
    "On sale" (12 left), manual        2400 -> 540  (max scroll 680)
    list emptied while loading        2400 -> 2400  in-stock rows still on screen 0/8, top row 30 -> 44
    old list kept while loading       2400 -> 1860  in-stock rows still on screen 8/8, top row 30 -> 31
    same filter again, default        2400 -> 0
    same filter again, manual         2400 -> 2400
  no-scrolling
    filter link, router default       2400 -> 1860  in-stock rows still on screen 8/8, top row 30 -> 31
    filter link, scroll="manual"      2400 -> 1860  in-stock rows still on screen 8/8, top row 30 -> 31
    same, overflow-anchor: none       2400 -> 2400  in-stock rows still on screen 0/8, top row 30 -> 44
    sort from code, default           2400 -> 2400
    sort from code, scroll: manual    2400 -> 2400
    history, default links           filter 2400->1860, scroll to 1800, product 0, Back 1800, Back 3240, Forward 1440
    history, scroll="manual" links   filter 2400->1860, scroll to 1800, product 0, Back 1800, Back 3240, Forward 1440
    "On sale" (12 left), manual        2400 -> 540  (max scroll 680)
    list emptied while loading        2400 -> 2400  in-stock rows still on screen 0/8, top row 30 -> 44
    old list kept while loading       2400 -> 1860  in-stock rows still on screen 8/8, top row 30 -> 31
    same filter again, default        2400 -> 2400
    same filter again, manual         2400 -> 2400

firefox 162.0, window 1000 x 800, scrollY before -> after
  enabled
    filter link, router default       2400 -> 0     in-stock rows still on screen 0/8, top row 30 -> 1
    filter link, scroll="manual"      2400 -> 1860  in-stock rows still on screen 8/8, top row 30 -> 31
    same, overflow-anchor: none       2400 -> 2400  in-stock rows still on screen 0/8, top row 30 -> 44
    sort from code, default           2400 -> 0
    sort from code, scroll: manual    2400 -> 2400
    history, default links           filter 2400->0, scroll to 1800, product 0, Back 1800, Back 2400, Forward 1800
    history, scroll="manual" links   filter 2400->1860, scroll to 1800, product 0, Back 1800, Back 2400, Forward 1800
    "On sale" (12 left), manual        2400 -> 540  (max scroll 680)
    list emptied while loading        2400 -> 20    in-stock rows still on screen 0/8, top row 30 -> 1
    old list kept while loading       2400 -> 1860  in-stock rows still on screen 8/8, top row 30 -> 31
    same filter again, default        2400 -> 0
    same filter again, manual         2400 -> 2400
  top
    filter link, router default       2400 -> 0     in-stock rows still on screen 0/8, top row 30 -> 1
    filter link, scroll="manual"      2400 -> 1860  in-stock rows still on screen 8/8, top row 30 -> 31
    same, overflow-anchor: none       2400 -> 2400  in-stock rows still on screen 0/8, top row 30 -> 44
    sort from code, default           2400 -> 0
    sort from code, scroll: manual    2400 -> 2400
    history, default links           filter 2400->0, scroll to 1800, product 0, Back 0, Back 0, Forward 0
    history, scroll="manual" links   filter 2400->1860, scroll to 1800, product 0, Back 0, Back 0, Forward 0
    "On sale" (12 left), manual        2400 -> 540  (max scroll 680)
    list emptied while loading        2400 -> 20    in-stock rows still on screen 0/8, top row 30 -> 1
    old list kept while loading       2400 -> 1860  in-stock rows still on screen 8/8, top row 30 -> 31
    same filter again, default        2400 -> 0
    same filter again, manual         2400 -> 2400
  no-scrolling
    filter link, router default       2400 -> 1860  in-stock rows still on screen 8/8, top row 30 -> 31
    filter link, scroll="manual"      2400 -> 1860  in-stock rows still on screen 8/8, top row 30 -> 31
    same, overflow-anchor: none       2400 -> 2400  in-stock rows still on screen 0/8, top row 30 -> 44
    sort from code, default           2400 -> 2400
    sort from code, scroll: manual    2400 -> 2400
    history, default links           filter 2400->1860, scroll to 1800, product 1800, Back 1800, Back 3240, Forward 1440
    history, scroll="manual" links   filter 2400->1860, scroll to 1800, product 1800, Back 1800, Back 3240, Forward 1440
    "On sale" (12 left), manual        2400 -> 540  (max scroll 680)
    list emptied while loading        2400 -> 20    in-stock rows still on screen 0/8, top row 30 -> 1
    old list kept while loading       2400 -> 1860  in-stock rows still on screen 8/8, top row 30 -> 31
    same filter again, default        2400 -> 2400
    same filter again, manual         2400 -> 2400

webkit 27.2, window 1000 x 800, scrollY before -> after
  enabled
    filter link, router default       2400 -> 0     in-stock rows still on screen 0/8, top row 30 -> 1
    filter link, scroll="manual"      2400 -> 1860  in-stock rows still on screen 8/8, top row 30 -> 31
    same, overflow-anchor: none       2400 -> 2400  in-stock rows still on screen 0/8, top row 30 -> 44
    sort from code, default           2400 -> 0
    sort from code, scroll: manual    2400 -> 2400
    history, default links           filter 2400->0, scroll to 1800, product 0, Back 1800, Back 2400, Forward 1800
    history, scroll="manual" links   filter 2400->1860, scroll to 1800, product 0, Back 1800, Back 2400, Forward 1800
    "On sale" (12 left), manual        2400 -> 680  (max scroll 680)
    list emptied while loading        2400 -> 20    in-stock rows still on screen 0/8, top row 30 -> 1
    old list kept while loading       2400 -> 1860  in-stock rows still on screen 8/8, top row 30 -> 31
    same filter again, default        2400 -> 0
    same filter again, manual         2400 -> 2400
  top
    filter link, router default       2400 -> 0     in-stock rows still on screen 0/8, top row 30 -> 1
    filter link, scroll="manual"      2400 -> 1860  in-stock rows still on screen 8/8, top row 30 -> 31
    same, overflow-anchor: none       2400 -> 2400  in-stock rows still on screen 0/8, top row 30 -> 44
    sort from code, default           2400 -> 0
    sort from code, scroll: manual    2400 -> 2400
    history, default links           filter 2400->0, scroll to 1800, product 0, Back 0, Back 0, Forward 0
    history, scroll="manual" links   filter 2400->1860, scroll to 1800, product 0, Back 0, Back 0, Forward 0
    "On sale" (12 left), manual        2400 -> 680  (max scroll 680)
    list emptied while loading        2400 -> 20    in-stock rows still on screen 0/8, top row 30 -> 1
    old list kept while loading       2400 -> 1860  in-stock rows still on screen 8/8, top row 30 -> 31
    same filter again, default        2400 -> 0
    same filter again, manual         2400 -> 2400
  no-scrolling
    filter link, router default       2400 -> 1860  in-stock rows still on screen 8/8, top row 30 -> 31
    filter link, scroll="manual"      2400 -> 1860  in-stock rows still on screen 8/8, top row 30 -> 31
    same, overflow-anchor: none       2400 -> 2400  in-stock rows still on screen 0/8, top row 30 -> 44
    sort from code, default           2400 -> 2400
    sort from code, scroll: manual    2400 -> 2400
    history, default links           filter 2400->1860, scroll to 1800, product 1800, Back 0, Back 3240, Forward 0
    history, scroll="manual" links   filter 2400->1860, scroll to 1800, product 1800, Back 0, Back 3240, Forward 0
    "On sale" (12 left), manual        2400 -> 680  (max scroll 680)
    list emptied while loading        2400 -> 20    in-stock rows still on screen 0/8, top row 30 -> 1
    old list kept while loading       2400 -> 1860  in-stock rows still on screen 8/8, top row 30 -> 31
    same filter again, default        2400 -> 2400
    same filter again, manual         2400 -> 2400

PASS  chromium: no withInMemoryScrolling: a filter click leaves the shopper on the same rows  (scrollY 2400 -> 1860, in-stock rows still on screen 8/8)
PASS  chromium: no withInMemoryScrolling: the sort leaves scrollY alone
PASS  chromium: 'enabled': a filter click jumps to the top
PASS  chromium: 'top': a filter click jumps to the top
PASS  chromium: 'enabled' and 'top': router.navigate() for the sort jumps to the top
PASS  chromium: 'enabled' and 'top': clicking the filter that is already on jumps to the top too
PASS  chromium: 'enabled': scroll="manual" on the link leaves the shopper on the same rows  (scrollY 2400 -> 1860, in-stock rows still on screen 8/8)
PASS  chromium: 'top': scroll="manual" on the link leaves the shopper on the same rows  (scrollY 2400 -> 1860, in-stock rows still on screen 8/8)
PASS  chromium: with overflow-anchor: none, scrollY stays put and the list slides under the shopper  (scrollY 2400 -> 2400, in-stock rows still on screen 0/8)
PASS  chromium: 'enabled' and 'top': scroll: 'manual' in router.navigate() leaves scrollY alone
PASS  chromium: 'enabled' and 'top': the active filter clicked again with scroll="manual" stays
PASS  chromium: 'enabled': after an opt-out filter click, a product page still starts at the top
PASS  chromium: 'enabled': Back, Back, Forward restore each list position  (Back 1800, Back 2400, Forward 1800)
PASS  chromium: 'enabled': with default links the filter jumps, and Back still finds the old position  (filter -> 0, second Back -> 2400)
PASS  chromium: 'top': Back and Forward go to the top even after opt-out clicks
PASS  chromium: no withInMemoryScrolling: the second Back does not find the list where the shopper left it  (second Back -> 3240, the list was left at 2400)
INFO  chromium: no withInMemoryScrolling: the product page opened at 0 and 0 in two tries
PASS  chromium: a filter that leaves 12 products: the page ends higher up, never at the top  (540, max 680)
PASS  chromium: list emptied while it loads: none of the rows the shopper was reading are left, even with scroll="manual"  (ends at 2400, in-stock rows still on screen 0/8)
PASS  chromium: old list kept on screen while it loads: the shopper stays on the same rows  (scrollY 2400 -> 1860, in-stock rows still on screen 8/8)
PASS  firefox: no withInMemoryScrolling: a filter click leaves the shopper on the same rows  (scrollY 2400 -> 1860, in-stock rows still on screen 8/8)
PASS  firefox: no withInMemoryScrolling: the sort leaves scrollY alone
PASS  firefox: 'enabled': a filter click jumps to the top
PASS  firefox: 'top': a filter click jumps to the top
PASS  firefox: 'enabled' and 'top': router.navigate() for the sort jumps to the top
PASS  firefox: 'enabled' and 'top': clicking the filter that is already on jumps to the top too
PASS  firefox: 'enabled': scroll="manual" on the link leaves the shopper on the same rows  (scrollY 2400 -> 1860, in-stock rows still on screen 8/8)
PASS  firefox: 'top': scroll="manual" on the link leaves the shopper on the same rows  (scrollY 2400 -> 1860, in-stock rows still on screen 8/8)
PASS  firefox: with overflow-anchor: none, scrollY stays put and the list slides under the shopper  (scrollY 2400 -> 2400, in-stock rows still on screen 0/8)
PASS  firefox: 'enabled' and 'top': scroll: 'manual' in router.navigate() leaves scrollY alone
PASS  firefox: 'enabled' and 'top': the active filter clicked again with scroll="manual" stays
PASS  firefox: 'enabled': after an opt-out filter click, a product page still starts at the top
PASS  firefox: 'enabled': Back, Back, Forward restore each list position  (Back 1800, Back 2400, Forward 1800)
PASS  firefox: 'enabled': with default links the filter jumps, and Back still finds the old position  (filter -> 0, second Back -> 2400)
PASS  firefox: 'top': Back and Forward go to the top even after opt-out clicks
PASS  firefox: no withInMemoryScrolling: the second Back does not find the list where the shopper left it  (second Back -> 3240, the list was left at 2400)
INFO  firefox: no withInMemoryScrolling: the product page opened at 1800 and 1800 in two tries
PASS  firefox: a filter that leaves 12 products: the page ends higher up, never at the top  (540, max 680)
PASS  firefox: list emptied while it loads: none of the rows the shopper was reading are left, even with scroll="manual"  (ends at 20, in-stock rows still on screen 0/8)
PASS  firefox: old list kept on screen while it loads: the shopper stays on the same rows  (scrollY 2400 -> 1860, in-stock rows still on screen 8/8)
PASS  webkit: no withInMemoryScrolling: a filter click leaves the shopper on the same rows  (scrollY 2400 -> 1860, in-stock rows still on screen 8/8)
PASS  webkit: no withInMemoryScrolling: the sort leaves scrollY alone
PASS  webkit: 'enabled': a filter click jumps to the top
PASS  webkit: 'top': a filter click jumps to the top
PASS  webkit: 'enabled' and 'top': router.navigate() for the sort jumps to the top
PASS  webkit: 'enabled' and 'top': clicking the filter that is already on jumps to the top too
PASS  webkit: 'enabled': scroll="manual" on the link leaves the shopper on the same rows  (scrollY 2400 -> 1860, in-stock rows still on screen 8/8)
PASS  webkit: 'top': scroll="manual" on the link leaves the shopper on the same rows  (scrollY 2400 -> 1860, in-stock rows still on screen 8/8)
PASS  webkit: with overflow-anchor: none, scrollY stays put and the list slides under the shopper  (scrollY 2400 -> 2400, in-stock rows still on screen 0/8)
PASS  webkit: 'enabled' and 'top': scroll: 'manual' in router.navigate() leaves scrollY alone
PASS  webkit: 'enabled' and 'top': the active filter clicked again with scroll="manual" stays
PASS  webkit: 'enabled': after an opt-out filter click, a product page still starts at the top
PASS  webkit: 'enabled': Back, Back, Forward restore each list position  (Back 1800, Back 2400, Forward 1800)
PASS  webkit: 'enabled': with default links the filter jumps, and Back still finds the old position  (filter -> 0, second Back -> 2400)
PASS  webkit: 'top': Back and Forward go to the top even after opt-out clicks
PASS  webkit: no withInMemoryScrolling: the second Back does not find the list where the shopper left it  (second Back -> 3240, the list was left at 2400)
PASS  webkit: no withInMemoryScrolling: the product page opens part-way down, where the list was  (product page at 1800 and 1800)
PASS  webkit: a filter that leaves 12 products: the page ends higher up, never at the top  (680, max 680)
PASS  webkit: list emptied while it loads: none of the rows the shopper was reading are left, even with scroll="manual"  (ends at 20, in-stock rows still on screen 0/8)
PASS  webkit: old list kept on screen while it loads: the shopper stays on the same rows  (scrollY 2400 -> 1860, in-stock rows still on screen 8/8)

ng build with Angular 22.2.7 ...
PASS  Angular 22.2.7: scroll="manual" on a RouterLink compiles with no error and no warning
  chromium 160.0.8195.19: filter link 2400 -> 0, sort 2400 -> 2400
PASS  Angular 22.2.7: the attribute is only an attribute, and the page still jumps
PASS  Angular 22.2.7: scroll: 'manual' in router.navigate() already works
PASS  no browser profile folder is left behind
INFO  page loads that stalled and were tried again on a new page: 0

all checks passed
```

## License

MIT, see LICENSE.
