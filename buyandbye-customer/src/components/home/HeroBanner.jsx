import React from 'react';
import { useStore } from '../../context/StoreContext';
import { ArrowRight, ShieldCheck, Truck, RotateCcw, CreditCard } from 'lucide-react';
import '../../styles/hero.css';

export default function HeroBanner() {
  const { setSelectedCategory } = useStore();

  const scrollToCatalog = (catId = 'all') => {
    setSelectedCategory(catId);
    const el = document.getElementById('catalog-section');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <>
      <section className="hero-section normal-mode">
        {/* Text and Actions on Left - Diwali layout style */}
        <div className="container-wide hero-grid normal-hero-grid">
          <div className="hero-text-left">
            <div className="hero-badge-pill">
              <span className="hero-badge-text">PONDICHERRY'S FAVORITE FASHION STORE • NEHRU STREET</span>
            </div>

            <h1 className="hero-title hero-trendy-title">
              <span className="title-lead">EVERYTHING UNDER</span>
              <span className="price-500-pop">
                <span className="rupee-char">₹</span>500!
              </span>
            </h1>

            <p className="hero-subtitle">
              Upgrade your everyday style with premium linen shirts, formal fits, casual chinos,
              and comfort cotton wear — <strong style={{ color: '#00A3FF' }}>every single item under flat ₹500!</strong> Top tier menswear in Pondicherry without breaking the bank.
            </p>

            <div className="hero-actions">
              <button className="btn hero-cta-btn" onClick={() => scrollToCatalog('all')}>
                <span>Shop ₹500 Collection</span> <ArrowRight size={18} />
              </button>
              <button
                className="btn hero-secondary-btn"
                onClick={() => scrollToCatalog('formal-shirts')}
              >
                Formals @ ₹500
              </button>
              <button
                className="btn hero-secondary-btn"
                onClick={() => scrollToCatalog('casual-shirts')}
              >
                Casuals @ ₹500
              </button>
            </div>

            <div className="hero-stats">
              <div className="stat-item">
                <span className="stat-number stat-highlight">₹500</span>
                <span className="stat-label">Flat Any Item</span>
              </div>
              <div className="stat-item">
                <span className="stat-number">100%</span>
                <span className="stat-label">Pure Cotton & Linen</span>
              </div>
              <div className="stat-item">
                <span className="stat-number stat-highlight">★ 4.9/5</span>
                <span className="stat-label">Customer Rating</span>
              </div>
              <div className="stat-item">
                <span className="stat-number">Nehru St.</span>
                <span className="stat-label">Opposite to Girias</span>
              </div>
            </div>
          </div>

          {/* Grid column spacer to balance 2-column layout on desktop */}
          <div className="normal-hero-spacer" aria-hidden="true"></div>
        </div>

        {/* Character Background Image on Right Side */}
        <div className="hero-character-bg-wrapper">
          <img
            src="/hero-character-cropped.png"
            alt="Everything under 500 - Buy & Bye"
            className="hero-character-bg-img"
          />
        </div>
      </section>

      {/* Value Props Strip */}
      <div className="value-props-strip">
        <div className="container-wide value-props-grid">
          <div className="prop-card">
            <div className="prop-icon-box">
              <Truck size={24} />
            </div>
            <div>
              <div className="prop-title">Free Express Shipping</div>
              <div className="prop-desc">Across all Indian states on orders above ₹499</div>
            </div>
          </div>

          <div className="prop-card">
            <div className="prop-icon-box">
              <ShieldCheck size={24} />
            </div>
            <div>
              <div className="prop-title">100% Quality Fabric</div>
              <div className="prop-desc">Egyptian cotton, flax linen, and wrinkle-free finish</div>
            </div>
          </div>

          <div className="prop-card">
            <div className="prop-icon-box">
              <RotateCcw size={24} />
            </div>
            <div>
              <div className="prop-title">7-Day Doorstep Returns</div>
              <div className="prop-desc">Instant size exchanges or full refund guarantee</div>
            </div>
          </div>

          <div className="prop-card">
            <div className="prop-icon-box">
              <CreditCard size={24} />
            </div>
            <div>
              <div className="prop-title">Flexible Payments</div>
              <div className="prop-desc">UPI, Google Pay, PhonePe, Cards & Cash on Delivery</div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
