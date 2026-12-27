import { Routes } from '@angular/router';
import { ProductList } from './product-list';
import { ProductPage } from './product-page';

// The same list twice. On /default the filter links and the sort box use the
// router's default; on /opt-out they ask for scroll: 'manual'.
// The two /opt-out-slow* routes load the filtered list 400 ms late, first with
// the list emptied while it loads, then with the old list kept on screen.
export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'default' },
  { path: 'default', component: ProductList, data: { optOut: false } },
  { path: 'opt-out', component: ProductList, data: { optOut: true } },
  { path: 'opt-out-slow', component: ProductList, data: { optOut: true, loading: 'blank' } },
  { path: 'opt-out-slow-keep', component: ProductList, data: { optOut: true, loading: 'keep' } },
  { path: 'product/:id', component: ProductPage },
];
