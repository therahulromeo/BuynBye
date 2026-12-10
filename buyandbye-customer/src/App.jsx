import React, { useState, useEffect } from 'react';
import { Routes, Route, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { SlidersHorizontal, X } from 'lucide-react';
import { ToastProvider } from './context/ToastContext';
import { StoreProvider, useStore } from './context/StoreContext';
import AnnouncementBar from './components/layout/AnnouncementBar';
import Navbar from './components/layout/Navbar';
import HeroBanner from './components/home/HeroBanner';
import CategoryShowcaseGrid from './components/home/CategoryShowcaseGrid';
import WhatsNewSection from './components/home/WhatsNewSection';
import FilterSidebar from './components/shop/FilterSidebar';
import ProductGrid from './components/shop/ProductGrid';
import CustomerReviews from './components/home/CustomerReviews';
import Footer from './components/layout/Footer';

// Pages & Modals
import QuickCartDrawer from './components/layout/QuickCartDrawer';
import WishlistDrawer from './components/shop/WishlistDrawer';
import ProductQuickViewModal from './components/shop/ProductQuickViewModal';
import SizeGuideModal from './components/common/SizeGuideModal';
import CustomerDetailsPage from './components/checkout/CustomerDetailsPage';
import OrderSuccessModal from './components/checkout/OrderSuccessModal';
import OrderHistoryPage from './components/orders/OrderHistoryPage';
import CustomerProfileModal from './components/profile/CustomerProfileModal';
import ProductDetailPage from './components/shop/ProductDetailPage';
import AIStylistPage from './components/shop/AIStylistPage';
import CuteAIRobot from './components/common/CuteAIRobot';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  componentDidCatch(error, errorInfo) {
    console.error('Customer Storefront Error:', error, errorInfo);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: '4rem 1.5rem', textAlign: 'center', background: '#F8FAFC', minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
          <h2 style={{ fontSize: '1.8rem', fontWeight: 800, color: '#0F172A', marginBottom: '0.5rem' }}>
            Something went wrong
          </h2>
          <p style={{ color: '#64748B', maxWidth: '440px', marginBottom: '1.5rem' }}>
            We encountered a temporary issue loading this view. You can safely return to the home catalog.
          </p>
          <button
            onClick={() => {
              this.setState({ hasError: false, error: null });
              window.location.href = '/';
            }}
            style={{
              padding: '0.75rem 1.5rem',
              borderRadius: '8px',
              backgroundColor: '#2563EB',
              color: '#FFFFFF',
              fontWeight: 700,
              border: 'none',
              cursor: 'pointer',
            }}
          >
            Return to Store
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

import './styles/global.css';
import './styles/products.css';

function CategoryPage({ setMobileFilterOpen }) {
  const { categoryName } = useParams();
  const { selectedCategory, setSelectedCategory, filteredProducts } = useStore();

  useEffect(() => {
    if (!categoryName) return;
    const raw = decodeURIComponent(categoryName).trim().toLowerCase();
    const normalized =
      raw === 'shirts' || raw === 'shirt'
        ? 'shirt'
        : raw === 't-shirts' || raw === 't-shirt' || raw === 'tshirts'
        ? 't-shirts'
        : raw === 'pants' || raw === 'pant'
        ? 'pants'
        : raw === 'accessories' || raw === 'accessory'
        ? 'accessories'
        : raw;
    setSelectedCategory(normalized);
  }, [categoryName, setSelectedCategory]);

  return (
    <div className="store-app-wrapper">
      <AnnouncementBar />
      <Navbar />
      <main id="catalog-section" className="catalog-section" style={{ paddingTop: '2rem' }}>
        <div className="container-wide">
          <div className="catalog-header">
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                <span className="badge badge-blue">Category Collection</span>
              </div>
              <h2 className="catalog-title" style={{ textTransform: 'capitalize' }}>
                {selectedCategory === 'all' ? 'All Menswear' : selectedCategory.replace(/-/g, ' ')}
              </h2>
              <p className="catalog-subtitle">
                Showing {filteredProducts.length} items
              </p>
            </div>
          </div>

          <div className="mobile-filter-strip">
            <button
              className="mobile-filter-open-btn"
              onClick={() => setMobileFilterOpen(true)}
              aria-label="Open Filter Options"
            >
              <SlidersHorizontal size={14} />
              <span>Filters</span>
              {selectedCategory && selectedCategory !== 'all' && (
                <span className="mobile-filter-badge">1</span>
              )}
            </button>

            <div className="mobile-filter-quick-pills">
              {[
                { id: 'all', label: 'All' },
                { id: 'shirt', label: 'Shirts' },
                { id: 't-shirts', label: 'T-Shirts' },
                { id: 'pants', label: 'Pants' },
                { id: 'accessories', label: 'Accessories' },
              ].map((cat) => {
                const isActive =
                  selectedCategory === cat.id ||
                  (cat.id === 'shirt' && (selectedCategory?.includes('shirt') || selectedCategory === 'formal-shirts' || selectedCategory === 'casual-shirts'));
                return (
                  <button
                    key={cat.id}
                    className={`quick-filter-chip ${isActive ? 'active' : ''}`}
                    onClick={() => setSelectedCategory(cat.id)}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="catalog-layout">
            <FilterSidebar />
            <ProductGrid />
          </div>
        </div>
      </main>
      <Footer />
      <QuickCartDrawer />
      <WishlistDrawer />
      <ProductQuickViewModal />
      <SizeGuideModal />
    </div>
  );
}

function MainStore() {
  const {
    filteredProducts,
    searchQuery,
    checkoutOpen,
    setCheckoutOpen,
    orderHistoryPageOpen,
    setOrderHistoryPageOpen,
    selectedProduct,
    setSelectedProduct,
    selectedCategory,
    setSelectedCategory,
    aiStylistOpen,
    setAiStylistOpen,
    profileModalOpen,
  } = useStore();

  const [placedOrder, setPlacedOrder] = useState(null);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [botHovered, setBotHovered] = useState(false);
  const [pastHero, setPastHero] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setPastHero(window.scrollY > 420);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const path = location.pathname;
    if (path === '/profile') {
      document.title = 'My Account | BUY & BYE';
    } else if (path === '/orders') {
      document.title = 'Order History | BUY & BYE';
    } else if (path === '/checkout') {
      document.title = 'Checkout | BUY & BYE';
    } else if (path === '/order-success') {
      document.title = 'Thank You for Your Order | BUY & BYE';
    } else if (path === '/ai-stylist') {
      document.title = 'AI Stylist | BUY & BYE';
    } else if (path.startsWith('/category/')) {
      const catLabel = decodeURIComponent(path.replace('/category/', '')).toUpperCase();
      document.title = `${catLabel || 'Categories'} | BUY & BYE`;
    } else if (path.startsWith('/product/')) {
      document.title = selectedProduct?.product_name
        ? `${selectedProduct.product_name} | BUY & BYE`
        : 'Product Details | BUY & BYE';
    } else if (path === '/') {
      setSelectedCategory('all');
      document.title = "BUY & BYE | Premium Men's Clothing";
    } else {
      document.title = "BUY & BYE | Premium Men's Clothing";
    }
  }, [location.pathname, selectedProduct, setSelectedCategory]);

  const ProductRoute = () => {
    const { id } = useParams();
    const activeProduct =
      (selectedProduct && Number(selectedProduct.product_id) === Number(id) ? selectedProduct : null) ||
      products.find((p) => Number(p.product_id) === Number(id));

    useEffect(() => {
      if (activeProduct?.product_name) {
        document.title = `${activeProduct.product_name} | BUY & BYE`;
      }
    }, [activeProduct]);

    if (!activeProduct) {
      return <Navigate to="/" replace />;
    }

    return (
      <div className="store-app-wrapper">
        <AnnouncementBar />
        <Navbar />
        <ProductDetailPage
          key={activeProduct.product_id}
          product={activeProduct}
          onBack={() => navigate('/')}
        />
        <Footer />
        <QuickCartDrawer />
        <WishlistDrawer />
        <ProductQuickViewModal />
        <SizeGuideModal />
        <OrderSuccessModal order={placedOrder} onClose={() => setPlacedOrder(null)} />
      </div>
    );
  };

  const homePage = (
    <div className="store-app-wrapper">
      {/* Top Banner & Navbar */}
      <AnnouncementBar />
      <Navbar />

      {/* Hero Showcase */}
      <HeroBanner />

      {/* 363x484 Category Grid (4 in a single row) */}
      <CategoryShowcaseGrid />

      {/* What's New (Last 3 items added by Admin) */}
      <WhatsNewSection />

      {/* Main Catalog Section (All products, no category buttons on homepage) */}
      <main id="catalog-section" className="catalog-section">
        <div className="container-wide">
          <div className="catalog-header">
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                <span className="badge badge-blue">Handpicked Collection</span>
                {searchQuery && (
                  <span className="badge badge-yellow">Search: "{searchQuery}"</span>
                )}
              </div>
              <h2 className="catalog-title">Curated Men's Apparel</h2>
              <p className="catalog-subtitle">
                Showing {filteredProducts.length} products across our collection
              </p>
            </div>
          </div>

          <div className="catalog-layout">
            <ProductGrid />
          </div>
        </div>
      </main>

      {/* Verified Customer Reviews */}
      <CustomerReviews />

      {/* Brand Footer */}
      <Footer />

      {/* Interactive Drawers & Modals */}
      <QuickCartDrawer />
      <WishlistDrawer />
      <ProductQuickViewModal />
      <SizeGuideModal />
      <OrderSuccessModal order={placedOrder} onClose={() => setPlacedOrder(null)} />
      <CustomerProfileModal />

      {/* Mobile Filter Drawer */}
      {mobileFilterOpen && (
        <div className="mobile-filter-modal-overlay" onClick={() => setMobileFilterOpen(false)}>
          <div className="mobile-filter-modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="mobile-filter-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 800, fontSize: '1.05rem', color: 'var(--dark-900)' }}>
                <SlidersHorizontal size={17} color="var(--primary-600)" />
                <span>Filters &amp; Categories</span>
              </div>
              <button className="drawer-close-btn" onClick={() => setMobileFilterOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <div className="mobile-filter-body">
              <FilterSidebar isMobile onClose={() => setMobileFilterOpen(false)} />
            </div>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      <Routes>
        <Route path="/" element={homePage} />
        <Route
          path="/profile"
          element={
            <div className="store-app-wrapper">
              <Navbar />
              <CustomerProfileModal />
              <Footer />
            </div>
          }
        />
        <Route
          path="/orders"
          element={
            <div className="store-app-wrapper">
              <OrderHistoryPage onBack={() => navigate('/')} />
            </div>
          }
        />
        <Route
          path="/checkout"
          element={
            <div className="store-app-wrapper">
              <CustomerDetailsPage
                onBack={() => navigate('/')}
                onOrderSuccess={(order) => {
                  setPlacedOrder(order);
                  navigate('/order-success');
                }}
              />
            </div>
          }
        />
        <Route
          path="/order-success"
          element={
            placedOrder ? (
              <div className="store-app-wrapper">
                <AnnouncementBar />
                <Navbar />
                <OrderSuccessModal
                  order={placedOrder}
                  onClose={() => {
                    setPlacedOrder(null);
                    navigate('/');
                  }}
                />
                <Footer />
              </div>
            ) : (
              <Navigate to="/" replace />
            )
          }
        />
        <Route
          path="/ai-stylist"
          element={
            <div className="store-app-wrapper" style={{ height: '100vh', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
              <AnnouncementBar />
              <Navbar />
              <AIStylistPage onBack={() => navigate('/')} />
              <QuickCartDrawer />
              <WishlistDrawer />
              <ProductQuickViewModal />
              <SizeGuideModal />
            </div>
          }
        />
        <Route path="/category/:categoryName" element={<CategoryPage setMobileFilterOpen={setMobileFilterOpen} />} />
        <Route path="/product/:id" element={<ProductRoute />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      {location.pathname === '/' && (() => {
        const isVisible = pastHero;
        return (
          <div
            style={{
              position: 'fixed',
              right: '28px',
              bottom: '28px',
              zIndex: 999,
              opacity: isVisible ? 1 : 0,
              transform: isVisible ? 'translateY(0)' : 'translateY(16px)',
              pointerEvents: isVisible ? 'auto' : 'none',
              transition: 'opacity 0.35s ease, transform 0.35s ease',
            }}
          >
            <button
              type="button"
              onClick={() => navigate('/ai-stylist')}
              aria-label="Enter AI Mode!"
              onMouseEnter={() => setBotHovered(true)}
              onMouseLeave={() => setBotHovered(false)}
              style={{
                background: 'linear-gradient(135deg, rgba(56, 189, 248, 0.62) 0%, rgba(37, 99, 235, 0.56) 100%)',
                backdropFilter: 'blur(16px)',
                WebkitBackdropFilter: 'blur(16px)',
                color: '#FFFFFF',
                textShadow: '0 1px 2px rgba(15, 23, 42, 0.35)',
                border: '2px solid rgba(224, 242, 254, 0.95)',
                borderRadius: '9999px',
                width: botHovered ? '205px' : '64px',
                height: '64px',
                padding: botHovered ? '0 20px' : '0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: botHovered ? '10px' : '0px',
                cursor: 'pointer',
                fontWeight: 800,
                fontSize: '0.92rem',
                letterSpacing: '0.4px',
                boxShadow: botHovered
                  ? '0 14px 36px rgba(37, 99, 235, 0.55), 0 0 22px rgba(56, 189, 248, 0.55), inset 0 2px 4px rgba(255, 255, 255, 0.8)'
                  : '0 10px 28px rgba(37, 99, 235, 0.42), 0 0 16px rgba(56, 189, 248, 0.4), inset 0 2px 4px rgba(255, 255, 255, 0.75)',
                overflow: 'hidden',
                transition: 'all 0.28s cubic-bezier(0.16, 1, 0.3, 1)',
                whiteSpace: 'nowrap',
              }}
            >
              <div style={{ flexShrink: 0, display: 'flex', alignItems: 'center' }}>
                <CuteAIRobot size={botHovered ? 32 : 40} variant="wave" headOnly />
              </div>
              {botHovered && <span>Enter AI Mode!</span>}
            </button>
          </div>
        );
      })()}
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <StoreProvider>
          <MainStore />
        </StoreProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}
