import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { PRODUCTS } from './products';

// A real page change. The page is tall on purpose, so a navigation that does
// not scroll leaves the reader in the middle of it.
@Component({
  selector: 'app-product-page',
  template: `
    <article class="product">
      <h1 data-title>{{ product().name }}</h1>
      <p class="price">{{ product().price }} QAR</p>
      @for (n of reviews; track n) {
        <p class="review">Review {{ n }}: does what it says.</p>
      }
    </article>
  `,
})
export class ProductPage {
  private readonly params = toSignal(inject(ActivatedRoute).paramMap, { requireSync: true });
  readonly product = computed(() => PRODUCTS[Number(this.params().get('id')) - 1]);
  readonly reviews = Array.from({ length: 60 }, (_, i) => i + 1);
}
