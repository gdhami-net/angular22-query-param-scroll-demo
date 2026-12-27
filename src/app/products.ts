export interface Product {
  id: number;
  name: string;
  price: number;
  inStock: boolean;
  onSale: boolean;
}

// 120 products: 80 in stock, 12 on sale. No randomness, so every run lays the
// page out the same way.
export const PRODUCTS: Product[] = Array.from({ length: 120 }, (_, i) => ({
  id: i + 1,
  name: `Product ${i + 1}`,
  price: 5 + ((i * 37) % 95),
  inStock: i % 3 !== 2,
  onSale: i % 10 === 4,
}));
