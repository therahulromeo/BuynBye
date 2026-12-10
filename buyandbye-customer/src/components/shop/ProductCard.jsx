import React, { useEffect, useRef, useState } from 'react';
import { useStore } from '../../context/StoreContext';
import { Star, Heart, ShoppingBag, Eye, Zap } from 'lucide-react';

export default function ProductCard({ product }) {
  const {
    addToCart,
    toggleWishlist,
    isInWishlist,
    setQuickViewProduct,
    setCartOpen,
    openProductDetailPage,
    setSelectedProduct,
  } = useStore();

  const cardRef = useRef(null);
  const imgRef = useRef(null);
  const [isVisible, setIsVisible] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);

  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;

    if (typeof IntersectionObserver === 'undefined') {
      setIsVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setIsVisible(true);
            observer.unobserve(entry.target);
          }
        });
      },
      {
        threshold: 0.08,
        rootMargin: '0px 0px -24px 0px',
      }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (imgRef.current && imgRef.current.complete) {
      setImgLoaded(true);
    }
  }, [product.image]);

  const isFavorited = isInWishlist(product.product_id);

  const handleOpenProduct = (e) => {
    e?.stopPropagation();
    if (openProductDetailPage) {
      openProductDetailPage(product);
    } else if (setSelectedProduct) {
      setSelectedProduct(product);
    } else {
      setQuickViewProduct(product);
    }
  };

  const handleQuickAdd = (e) => {
    e.stopPropagation();
    const firstSize = (product.sizes && product.sizes.length > 0)
      ? product.sizes[0]
      : (product.size || 'L');
    addToCart(product, 1, firstSize);
    setCartOpen(true);
  };

  return (
    <div
      ref={cardRef}
      className={`product-card-reveal ${isVisible ? 'is-visible' : ''}`}
    >
      <div className="product-card" onClick={handleOpenProduct} style={{ cursor: 'pointer' }}>
        {/* Image & Action Overlays */}
        <div className="product-img-box" onClick={handleOpenProduct}>
          <img
            ref={imgRef}
            src={product.image}
            alt={product.product_name}
            className={`product-img ${imgLoaded || !product.image ? 'is-loaded' : ''}`}
            loading="lazy"
            onLoad={() => setImgLoaded(true)}
            onError={() => setImgLoaded(true)}
          />

        {/* Caption Badge - Top Right */}
        {product.caption && (
          <div className="caption-badge-wrap">
            <span className={`caption-badge ${
              product.caption === 'Bestseller' ? 'caption-yellow' :
              product.caption === 'Hot Sale' ? 'caption-red' :
              product.caption === 'Price Drop' ? 'caption-green' :
              product.caption === 'New Arrival' ? 'caption-blue' :
              product.caption === 'Trending' ? 'caption-purple' :
              product.caption === 'Limited Edition' ? 'caption-gold' :
              'caption-yellow'
            }`}>
              {product.caption === 'Bestseller' ? '★ Bestseller' :
               product.caption === 'Hot Sale' ? '🔥 Hot Sale' :
               product.caption === 'Price Drop' ? '💰 Price Drop' :
               product.caption === 'New Arrival' ? '🆕 New Arrival' :
               product.caption === 'Trending' ? '📈 Trending' :
               product.caption === 'Limited Edition' ? '💎 Limited Edition' :
               product.caption}
            </span>
          </div>
        )}
        {!product.caption && product.is_bestseller && (
          <div className="caption-badge-wrap">
            <span className="caption-badge caption-yellow">★ Bestseller</span>
          </div>
        )}

        {/* Wishlist Heart */}
        <button
          className={`card-wishlist-btn ${isFavorited ? 'active' : ''}`}
          onClick={(e) => {
            e.stopPropagation();
            toggleWishlist(product);
          }}
          title={isFavorited ? 'Remove from Wishlist' : 'Save to Wishlist'}
        >
          <Heart size={18} fill={isFavorited ? '#EF4444' : 'none'} />
        </button>

        {/* Hover Quick Actions */}
        <div className="card-quick-actions">
          <button
            className="btn btn-yellow btn-sm"
            style={{ flex: 1, padding: '0.6rem 0.8rem' }}
            onClick={handleQuickAdd}
          >
            <ShoppingBag size={16} /> Quick Add
          </button>
          <button
            className="btn btn-outline btn-sm"
            style={{ width: '40px', padding: 0 }}
            onClick={(e) => {
              e.stopPropagation();
              setQuickViewProduct(product);
            }}
            title="Quick View Details"
          >
            <Eye size={16} />
          </button>
        </div>
      </div>

      {/* Product Content */}
      <div className="product-content">
        <div className="product-meta-row">
          <div className="product-rating-box">
            <Star size={13} fill="var(--yellow-500)" color="var(--yellow-500)" />
            <span>{product.rating || '4.8'}</span>
            <span style={{ color: 'var(--dark-400)', fontSize: '0.75rem' }}>
              ({product.reviews_count || 42})
            </span>
          </div>
        </div>

        <h3
          className="product-title"
          onClick={handleOpenProduct}
          title={product.product_name}
        >
          {product.product_name}
        </h3>

        <div className="product-fabric-tag">
          {product.shirt_type || product.sleeves ? `${product.shirt_type || product.sleeves} • ` : ''}
          {product.fabric || product.fit || '100% Breathable Cotton'}
        </div>

        {/* Pricing */}
        <div className="product-pricing-row">
          <span className="price-current">₹{Math.round(product.price)}</span>
        </div>

        {/* Stock Alert */}
        {product.stock <= 10 && product.stock > 0 && (
          <div className="stock-warning-tag">
            <Zap size={12} style={{ display: 'inline', verticalAlign: 'middle' }} /> Only {product.stock} left in stock!
          </div>
        )}

        {/* Mobile Direct Add to Bag CTA */}
        <button
          className="mobile-card-quick-add"
          onClick={handleQuickAdd}
          aria-label={`Add ${product.product_name} to cart`}
        >
          <ShoppingBag size={14} /> Add to Bag
        </button>
      </div>
    </div>
    </div>
  );
}
