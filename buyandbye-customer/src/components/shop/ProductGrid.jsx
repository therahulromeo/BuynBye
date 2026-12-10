import React, { useEffect, useState } from 'react';
import { useStore } from '../../context/StoreContext';
import ProductCard from './ProductCard';
import { PackageX, Sparkles, ChevronLeft, ChevronRight } from 'lucide-react';

const PAGE_SIZE = 12;

export default function ProductGrid() {
  const {
    products,
    filteredProducts,
    loadingProducts,
    setSearchQuery,
    setSelectedCategory,
  } = useStore();

  const [currentPage, setCurrentPage] = useState(1);

  // Reset to page 1 when filtered product list changes
  useEffect(() => {
    setCurrentPage(1);
  }, [filteredProducts]);

  const totalItems = filteredProducts.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const endIndex = Math.min(startIndex + PAGE_SIZE, totalItems);
  const visibleProducts = filteredProducts.slice(startIndex, endIndex);

  const handlePageChange = (page) => {
    if (page < 1 || page > totalPages || page === safePage) return;
    setCurrentPage(page);
    const catalogEl = document.getElementById('catalog-section');
    if (catalogEl) {
      catalogEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Build page numbers with ellipsis for large page counts
  const getPageNumbers = () => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const pages = [1];
    if (safePage > 3) pages.push('ellipsis-start');
    const rangeStart = Math.max(2, safePage - 1);
    const rangeEnd = Math.min(totalPages - 1, safePage + 1);
    for (let i = rangeStart; i <= rangeEnd; i++) {
      pages.push(i);
    }
    if (safePage < totalPages - 2) pages.push('ellipsis-end');
    pages.push(totalPages);
    return pages;
  };

  if (loadingProducts) {
    return (
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
          gap: '1.75rem',
        }}
      >
        {[1, 2, 3, 4, 5, 6].map((n) => (
          <div
            key={n}
            style={{
              height: '380px',
              borderRadius: '16px',
              backgroundColor: '#E2E8F0',
              animation: 'pulse 1.5s infinite ease-in-out',
            }}
          />
        ))}
      </div>
    );
  }

  if (products.length === 0) {
    return (
      <div
        style={{
          textAlign: 'center',
          padding: '4.5rem 2rem',
          background: '#FFFFFF',
          borderRadius: '16px',
          border: '1.5px dashed var(--border-light)',
        }}
      >
        <PackageX size={56} color="var(--dark-400)" style={{ margin: '0 auto 1.25rem' }} />
        <h3 style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--dark-900)' }}>
          Catalog Currently Empty
        </h3>
        <p style={{ color: 'var(--dark-500)', maxWidth: '440px', margin: '0.5rem auto 1.5rem', lineHeight: 1.6 }}>
          All previous product data has been cleared. Products added via the Admin Portal will automatically appear here.
        </p>
      </div>
    );
  }

  if (filteredProducts.length === 0) {
    return (
      <div
        style={{
          textAlign: 'center',
          padding: '4rem 2rem',
          background: '#FFFFFF',
          borderRadius: '16px',
          border: '1.5px dashed var(--border-light)',
        }}
      >
        <PackageX size={52} color="var(--dark-400)" style={{ margin: '0 auto 1rem' }} />
        <h3 style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--dark-900)' }}>
          No Matching Men's Apparel Found
        </h3>
        <p style={{ color: 'var(--dark-500)', maxWidth: '420px', margin: '0.5rem auto 1.5rem' }}>
          We couldn't find items matching your search or active filter combination. Try resetting
          your filters to see all available garments.
        </p>
        <button
          className="btn btn-primary"
          onClick={() => {
            setSearchQuery('');
            setSelectedCategory('all');
          }}
        >
          <Sparkles size={16} /> View All Menswear Catalog
        </button>
      </div>
    );
  }

  return (
    <>
      <div className="products-grid">
        {visibleProducts.map((product) => (
          <ProductCard key={product.product_id} product={product} />
        ))}
      </div>

      {totalPages > 1 && (
        <nav className="catalog-pagination" aria-label="Product catalog pagination">
          <div className="pagination-controls">
            <button
              type="button"
              className="pagination-btn pagination-nav-btn"
              onClick={() => handlePageChange(safePage - 1)}
              disabled={safePage === 1}
              aria-label="Previous page"
            >
              <ChevronLeft size={16} />
              <span>Prev</span>
            </button>

            <div className="pagination-pages">
              {getPageNumbers().map((item) =>
                typeof item === 'string' ? (
                  <span key={item} className="pagination-ellipsis" aria-hidden="true">
                    ...
                  </span>
                ) : (
                  <button
                    key={item}
                    type="button"
                    className={`pagination-btn ${item === safePage ? 'active' : ''}`}
                    onClick={() => handlePageChange(item)}
                    aria-current={item === safePage ? 'page' : undefined}
                    aria-label={`Page ${item}`}
                  >
                    {item}
                  </button>
                )
              )}
            </div>

            <button
              type="button"
              className="pagination-btn pagination-nav-btn"
              onClick={() => handlePageChange(safePage + 1)}
              disabled={safePage === totalPages}
              aria-label="Next page"
            >
              <span>Next</span>
              <ChevronRight size={16} />
            </button>
          </div>
        </nav>
      )}
    </>
  );
}
