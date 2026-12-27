import { Component, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Product, PRODUCTS } from './products';

@Component({
  selector: 'app-product-list',
  imports: [RouterLink],
  templateUrl: './product-list.html',
})
export class ProductList {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly optOut = this.route.snapshot.data['optOut'] === true;
  private readonly loading = this.route.snapshot.data['loading'] as 'blank' | 'keep' | undefined;

  private readonly query = toSignal(this.route.queryParamMap, { requireSync: true });
  readonly show = computed(() => this.query().get('show') ?? 'all');

  readonly items = computed(() => {
    const show = this.show();
    let list = PRODUCTS;
    if (show === 'in-stock') list = list.filter((p) => p.inStock);
    if (show === 'on-sale') list = list.filter((p) => p.onSale);
    if (this.query().get('sort') === 'price') list = [...list].sort((a, b) => a.price - b.price || a.id - b.id);
    return list;
  });

  // Only the two /opt-out-slow* routes use this: the list arrives 400 ms after
  // the URL changes, the way it would from an HTTP call.
  readonly late = signal<readonly Product[]>(PRODUCTS);
  readonly shown = computed(() => (this.loading ? this.late() : this.items()));
  private first = true;

  constructor() {
    if (!this.loading) return;
    effect((onCleanup) => {
      const list = this.items();
      if (this.first) {
        this.first = false;
        this.late.set(list);
        return;
      }
      if (this.loading === 'blank') this.late.set([]);
      const timer = setTimeout(() => this.late.set(list), 400);
      onCleanup(() => clearTimeout(timer));
    });
  }

  // The sort box goes through code. On /default it uses the router's default.
  sortWithDefault(sort: string) {
    this.router.navigate([], {
      queryParams: { sort: sort || null },
      queryParamsHandling: 'merge',
    });
  }

  // On /opt-out it asks the router to leave the scroll position alone.
  sortKeepingPosition(sort: string) {
    this.router.navigate([], {
      queryParams: { sort: sort || null },
      queryParamsHandling: 'merge',
      scroll: 'manual',
    });
  }
}
