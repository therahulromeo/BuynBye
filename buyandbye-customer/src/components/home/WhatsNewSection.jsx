import React, { useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import ProductCard from '../shop/ProductCard';

export default function WhatsNewSection() {
  const { products } = useStore();
  const [activeIndex, setActiveIndex] = useState(0);
  const touchStartRef = useRef({ x: 0, y: 0 });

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

  const total = latestProducts.length;
  const safeIndex = activeIndex % total;

  const handlePrev = () => {
    setActiveIndex((prev) => (prev - 1 + total) % total);
  };

  const handleNext = () => {
    setActiveIndex((prev) => (prev + 1) % total);
  };

  const handleTouchStart = (e) => {
    if (!e.touches || e.touches.length === 0) return;
    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
    };
  };

  const handleTouchEnd = (e) => {
    if (!e.changedTouches || e.changedTouches.length === 0 || total <= 1) return;
    const dx = e.changedTouches[0].clientX - touchStartRef.current.x;
    const dy = e.changedTouches[0].clientY - touchStartRef.current.y;
    if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) {
        handleNext();
      } else {
        handlePrev();
      }
    }
  };

  return (
    <section className="whats-new-section">
      <div className="container-wide">
        <div style={{ textAlign: 'center', marginBottom: '1.25rem' }}>
          <span className="badge badge-blue" style={{ marginBottom: '6px' }}>
            Just Dropped
          </span>
          <h2
            style={{
              fontSize: 'clamp(1.05rem, 2.5vw, 1.35rem)',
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

        {/* Desktop & Tablet Grid */}
        <div className="whats-new-grid">
          {latestProducts.map((product) => (
            <ProductCard key={product.product_id} product={product} />
          ))}
        </div>

        {/* Mobile Single-Product Swipe & Arrow Carousel */}
        <div className="whats-new-mobile-carousel">
          <div
            className="whats-new-carousel-stage"
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
            {total > 1 && (
              <button
                type="button"
                className="whats-new-arrow-btn prev"
                onClick={handlePrev}
                aria-label="Previous new arrival"
              >
                <ChevronLeft size={20} />
              </button>
            )}

            <div className="whats-new-carousel-viewport">
              <div
                className="whats-new-carousel-track"
                style={{ transform: `translateX(-${safeIndex * 100}%)` }}
              >
                {latestProducts.map((product) => (
                  <div key={product.product_id} className="whats-new-carousel-slide">
                    <div className="whats-new-carousel-card-wrap">
                      <ProductCard product={product} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {total > 1 && (
              <button
                type="button"
                className="whats-new-arrow-btn next"
                onClick={handleNext}
                aria-label="Next new arrival"
              >
                <ChevronRight size={20} />
              </button>
            )}
          </div>

          {total > 1 && (
            <div className="whats-new-carousel-dots">
              {latestProducts.map((product, idx) => (
                <button
                  key={product.product_id}
                  type="button"
                  className={`whats-new-dot ${idx === safeIndex ? 'active' : ''}`}
                  onClick={() => setActiveIndex(idx)}
                  aria-label={`View new product ${idx + 1}`}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
