import React, { useMemo, useState } from 'react';
import { Check, Download, ExternalLink, Search, ShoppingBag, X } from 'lucide-react';
import { formatCurrency } from '../../lib/economics';
import type { CurrencyCode, DigitalProduct } from '../../types/index';

interface MarketplacePageProps {
  products: DigitalProduct[];
  currency: CurrencyCode;
  onChangeCurrency: (currency: CurrencyCode) => void;
  cartIds: string[];
  entitledIds: string[];
  onAddToCart: (productId: string) => void;
  onOpenCart: () => void;
  onDownloadProduct: (productId: string) => void;
  selectedProduct: DigitalProduct | null;
  onSelectProduct: (product: DigitalProduct | null) => void;
}

export function MarketplacePage({
  products,
  currency,
  onChangeCurrency,
  cartIds,
  entitledIds,
  onAddToCart,
  onOpenCart,
  onDownloadProduct,
  selectedProduct,
  onSelectProduct,
}: MarketplacePageProps) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(products.map((p) => p.category)))],
    [products],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const catOk = category === 'All' || p.category === category;
      const queryOk =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.subtitle.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);
      return catOk && queryOk;
    });
  }, [products, category, search]);

  return (
    <div className="bg-[#F8F6EF] text-[#0E0E0E] min-h-screen">
      {/* Header */}
      <section className="bg-[#0E0E0E] text-[#F8F6EF] border-b border-[#D4AF7C]/20 py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-3">
            <p className="text-xs tracking-[0.2em] uppercase text-[#D4AF7C]">
              Digital Products Storefront
            </p>
            <h1 className="font-editorial text-4xl sm:text-5xl">Marketplace</h1>
            <p className="text-sm sm:text-base text-[#F8F6EF]/75 max-w-2xl">
              Practical AI video prompts, creative workflows, digital playbooks, and templates
              crafted for creators and entrepreneurs. Instant digital delivery upon checkout
              verification.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="flex items-center p-1 bg-[#161513] border border-[#D4AF7C]/30 rounded-sm">
              <button
                type="button"
                onClick={() => onChangeCurrency('USD')}
                className={`px-3 py-1.5 text-xs font-mono rounded-sm transition-colors ${
                  currency === 'USD' ? 'bg-[#D4AF7C] text-[#0E0E0E]' : 'text-[#F8F6EF]/70'
                }`}
              >
                USD $
              </button>
              <button
                type="button"
                onClick={() => onChangeCurrency('NGN')}
                className={`px-3 py-1.5 text-xs font-mono rounded-sm transition-colors ${
                  currency === 'NGN' ? 'bg-[#D4AF7C] text-[#0E0E0E]' : 'text-[#F8F6EF]/70'
                }`}
              >
                NGN ₦
              </button>
            </div>
            <button
              type="button"
              onClick={onOpenCart}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium tracking-wider uppercase bg-[#D4AF7C] text-[#0E0E0E] rounded-sm hover:bg-[#E8CFC6]"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              Bag ({cartIds.length})
            </button>
          </div>
        </div>
      </section>

      {/* Filters */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-[#6B5B4E]/20">
          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3.5 py-2 text-xs font-medium rounded-sm transition-colors whitespace-nowrap ${
                  category === cat
                    ? 'bg-[#0E0E0E] text-[#F8F6EF]'
                    : 'bg-white text-[#6B5B4E] border border-[#6B5B4E]/25 hover:text-[#0E0E0E]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="w-4 h-4 text-[#6B5B4E] absolute left-3 top-1/2 -translate-y-1/2" />
            <label htmlFor="marketplace-search" className="sr-only">
              Search digital products
            </label>
            <input
              id="marketplace-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search prompts, playbooks..."
              className="w-full pl-9 pr-3.5 py-2 text-sm bg-white border border-[#6B5B4E]/30 rounded-sm focus:outline-none focus:border-[#D4AF7C]"
            />
          </div>
        </div>

        {/* Product Grid */}
        {filtered.length === 0 ? (
          <div className="py-16 text-center text-sm text-[#6B5B4E]">
            No digital products matched your search criteria.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {filtered.map((product) => {
              const isOwned = entitledIds.includes(product.id);
              const inCart = cartIds.includes(product.id);
              const price = currency === 'NGN' ? product.priceNgn : product.priceUsd;

              return (
                <article
                  key={product.id}
                  className="bg-white border border-[#6B5B4E]/20 rounded-sm overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <button
                      type="button"
                      onClick={() => onSelectProduct(product)}
                      className="block w-full aspect-[4/3] bg-[#0E0E0E] overflow-hidden text-left"
                    >
                      <img
                        src={product.coverImageUrl}
                        alt={product.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover hover:scale-[1.02] transition-transform duration-300"
                      />
                    </button>
                    <div className="p-6 space-y-2.5">
                      <p className="text-[11px] tracking-[0.12em] uppercase text-[#6B5B4E]">
                        {product.category} · {product.format}
                      </p>
                      <h2 className="font-editorial text-xl text-[#0E0E0E] leading-snug">
                        <button
                          type="button"
                          onClick={() => onSelectProduct(product)}
                          className="text-left hover:text-[#6B5B4E]"
                        >
                          {product.title}
                        </button>
                      </h2>
                      <p className="text-sm text-[#6B5B4E] leading-relaxed">{product.subtitle}</p>
                    </div>
                  </div>

                  <div className="px-6 pb-6 pt-4 border-t border-[#6B5B4E]/15 flex items-center justify-between gap-3">
                    <span className="font-mono text-base font-medium tabular-nums text-[#0E0E0E]">
                      {formatCurrency(price, currency)}
                    </span>
                    {isOwned ? (
                      <button
                        type="button"
                        onClick={() => onDownloadProduct(product.id)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium tracking-wider uppercase bg-[#16A34A]/10 text-[#15803D] border border-[#16A34A]/30 rounded-sm hover:bg-[#16A34A]/20"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download
                      </button>
                    ) : inCart ? (
                      <button
                        type="button"
                        onClick={onOpenCart}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium tracking-wider uppercase bg-[#E8CFC6] text-[#0E0E0E] rounded-sm"
                      >
                        <Check className="w-3.5 h-3.5" />
                        In Bag
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onAddToCart(product.id)}
                        className="px-4 py-2 text-xs font-medium tracking-wider uppercase bg-[#0E0E0E] text-[#F8F6EF] rounded-sm hover:bg-[#0E0E0E]/90 transition-colors"
                      >
                        Add to Bag
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Product Detail Modal */}
      {selectedProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pdp-title"
        >
          <div className="w-full max-w-3xl bg-[#F8F6EF] text-[#0E0E0E] border border-[#D4AF7C]/40 rounded-sm overflow-hidden max-h-[90vh] overflow-y-auto">
            <div className="bg-[#0E0E0E] text-[#F8F6EF] px-6 py-4 flex items-center justify-between">
              <span className="text-xs tracking-wider uppercase text-[#D4AF7C]">
                {selectedProduct.category}
              </span>
              <button
                type="button"
                onClick={() => onSelectProduct(null)}
                aria-label="Close product details"
                className="p-1 text-[#F8F6EF]/70 hover:text-[#F8F6EF]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 p-6">
              <div className="md:col-span-5">
                <div className="aspect-[4/3] bg-[#0E0E0E] rounded-sm overflow-hidden border border-[#6B5B4E]/20">
                  <img
                    src={selectedProduct.coverImageUrl}
                    alt={selectedProduct.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
              <div className="md:col-span-7 space-y-4">
                <h2 id="pdp-title" className="font-editorial text-2xl sm:text-3xl">
                  {selectedProduct.title}
                </h2>
                <p className="text-xs font-mono text-[#6B5B4E]">
                  Format: {selectedProduct.format}
                </p>
                <p className="text-sm text-[#0E0E0E]/85 leading-relaxed">
                  {selectedProduct.description}
                </p>
                <div className="p-3.5 bg-white border border-[#6B5B4E]/20 rounded-sm text-xs text-[#6B5B4E]">
                  <strong className="text-[#0E0E0E]">Included Preview: </strong>
                  {selectedProduct.previewExcerpt}
                </div>
                <div className="pt-3 flex flex-wrap items-center justify-between gap-4 border-t border-[#6B5B4E]/20">
                  <span className="font-mono text-2xl font-medium tabular-nums">
                    {formatCurrency(
                      currency === 'NGN' ? selectedProduct.priceNgn : selectedProduct.priceUsd,
                      currency,
                    )}
                  </span>
                  <div className="flex flex-wrap items-center gap-3">
                    {selectedProduct.selarUrl && (
                      <a
                        href={selectedProduct.selarUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium tracking-wider uppercase border border-[#6B5B4E]/35 rounded-sm hover:border-[#0E0E0E]"
                      >
                        Selar Store
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                    {entitledIds.includes(selectedProduct.id) ? (
                      <button
                        type="button"
                        onClick={() => onDownloadProduct(selectedProduct.id)}
                        className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-medium tracking-wider uppercase bg-[#16A34A] text-white rounded-sm"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download Asset
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          onAddToCart(selectedProduct.id);
                          onSelectProduct(null);
                          onOpenCart();
                        }}
                        className="px-5 py-2.5 text-xs font-medium tracking-wider uppercase bg-[#0E0E0E] text-[#F8F6EF] rounded-sm hover:bg-[#0E0E0E]/90"
                      >
                        Add to Bag & Checkout
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
