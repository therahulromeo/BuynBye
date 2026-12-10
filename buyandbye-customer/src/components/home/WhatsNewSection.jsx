import React, { useMemo } from 'react';
import { useStore } from '../../context/StoreContext';
import ProductCard from '../shop/ProductCard';

export default function WhatsNewSection() {
  const { products } = useStore();

  const latestProducts = useMemo(() => {
    if (!Array.isArray(products) || products.length === 0) return [];
    return [...products]
      .sort((a, b) => {
        const timeB = new Date(b.created_at || 0).getTime();
        const timeA = new Date(a.created_at || 0).getTime();
        if (timeB !== timeA) return timeB - timeA;
        return Number(b.product_id || 0) - Number(a.product_id || 0);
      })
      .slice(0, 3);
  }, [products]);

  if (latestProducts.length === 0) return null;

  return (
    <section
      style={{
        padding: '2.5rem 1.5rem',
        background: '#F8FAFC',
        borderTop: '1px solid var(--border-light)',
        borderBottom: '1px solid var(--border-light)',
      }}
    >
      <div className="container-wide">
        <div style={{ textAlign: 'center', marginBottom: '1.75rem' }}>
          <span className="badge badge-blue" style={{ marginBottom: '6px' }}>
            Just Dropped
          </span>
          <h2
            style={{
              fontSize: '1.35rem',
              fontWeight: 800,
              letterSpacing: '1.5px',
              textTransform: 'uppercase',
              color: 'var(--dark-900)',
              margin: 0,
            }}
          >
            What&apos;s New
          </h2>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
            gap: '1.5rem',
          }}
        >
          {latestProducts.map((product) => (
            <ProductCard key={product.product_id} product={product} />
          ))}
        </div>
      </div>
    </section>
  );
}
