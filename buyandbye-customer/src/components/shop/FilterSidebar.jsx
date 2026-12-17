import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useStore } from '../../context/StoreContext';
import {
  RotateCcw,
  Shirt,
  Sparkles,
  Smile,
  Layers,
  Watch,
  Briefcase,
  Coffee,
  Award,
  Feather,
  Footprints,
  ChevronDown,
  ChevronRight,
  SlidersHorizontal,
} from 'lucide-react';
import { HIERARCHICAL_FILTERS } from '../../data/catalogData';

// Icons tailored to each category type
const getCategoryIcon = (parentId) => {
  switch (parentId) {
    case 'all':
      return Sparkles;
    case 'shirt':
      return Shirt;
    case 't-shirts':
      return Smile;
    case 'pants':
      return Layers;
    case 'accessories':
      return Watch;
    default:
      return Sparkles;
  }
};

// Icons tailored to each sub-category type
const getSubCategoryIcon = (subId) => {
  const s = String(subId).toLowerCase();
  if (s.includes('formal')) return Briefcase;
  if (s.includes('casual')) return Coffee;
  if (s.includes('polo')) return Award;
  if (s.includes('round')) return Smile;
  if (s.includes('oversized')) return Layers;
  if (s.includes('jeans')) return Layers;
  if (s.includes('cotton')) return Feather;
  if (s.includes('watch')) return Watch;
  if (s.includes('shoe')) return Footprints;
  return Shirt;
};

export default function FilterSidebar({ isMobile = false, onClose }) {
  const {
    selectedCategory,
    setSelectedCategory,
    sleeveFilter,
    setSleeveFilter,
  } = useStore();

  const location = useLocation();
  const navigate = useNavigate();
  const [mobileDropdownOpen, setMobileDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  // Close mobile dropdown when clicking outside
  useEffect(() => {
    if (!mobileDropdownOpen) return;
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setMobileDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [mobileDropdownOpen]);

  // Close mobile dropdown on route change
  useEffect(() => {
    setMobileDropdownOpen(false);
  }, [location.pathname]);

  const isCatalogView =
    location.pathname === '/' || location.pathname.startsWith('/category/');

  const navigateIfOutsideCatalog = (catId) => {
    if (isCatalogView) return;
    if (!catId || catId === 'all') {
      navigate('/');
      setTimeout(() => {
        const el = document.getElementById('catalog-section');
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      navigate(`/category/${encodeURIComponent(catId)}`);
    }
  };

  const [openCategoryId, setOpenCategoryId] = useState(() => {
    if (selectedCategory && selectedCategory !== 'all') {
      const cat = String(selectedCategory).toLowerCase();
      if (cat.includes('t-shirt') || cat.includes('tshirt') || cat.includes('polo')) return 't-shirts';
      if (cat.includes('pant') || cat.includes('trouser') || cat.includes('jean') || cat.includes('cotton')) return 'pants';
      if (cat.includes('accessor') || cat.includes('watch') || cat.includes('shoe')) return 'accessories';
      if (
        cat.includes('shirt') ||
        cat === 'formal-shirts' ||
        cat === 'casual-shirts' ||
        cat === 'full-sleeve' ||
        cat === 'half-sleeve'
      ) {
        return 'shirt';
      }
    }
    return null;
  });

  // Synchronize open category when external triggers (like hero pills) change selectedCategory
  useEffect(() => {
    if (selectedCategory === 'all') {
      setOpenCategoryId(null);
      return;
    }
    const cat = String(selectedCategory).toLowerCase();
    let newParent = null;
    if (cat.includes('t-shirt') || cat.includes('tshirt') || cat.includes('polo')) {
      newParent = 't-shirts';
    } else if (cat.includes('pant') || cat.includes('trouser') || cat.includes('jean') || cat.includes('cotton')) {
      newParent = 'pants';
    } else if (cat.includes('accessor') || cat.includes('watch') || cat.includes('shoe')) {
      newParent = 'accessories';
    } else if (
      cat.includes('shirt') ||
      cat === 'formal-shirts' ||
      cat === 'casual-shirts' ||
      cat === 'full-sleeve' ||
      cat === 'half-sleeve'
    ) {
      newParent = 'shirt';
    }

    if (newParent && openCategoryId !== newParent) {
      setOpenCategoryId(newParent);
    }
  }, [selectedCategory]);

  const handleReset = () => {
    setSelectedCategory('all');
    setOpenCategoryId(null);
    setSleeveFilter('all');
    setMobileDropdownOpen(false);
    if (!isCatalogView) {
      navigateIfOutsideCatalog('all');
    }
  };

  const isFilterActive = (filterId, altMatches = []) => {
    if (selectedCategory === filterId) return true;
    return altMatches.includes(selectedCategory);
  };

  // Toggle category open / close on click
  const handleParentClick = (parent) => {
    if (openCategoryId === parent.id) {
      // Closes when clicked again!
      setOpenCategoryId(null);
    } else {
      // Opens on click
      setOpenCategoryId(parent.id);
      setSelectedCategory(parent.id);
    }
  };

  const handleParentTabClick = (parent) => {
    if (openCategoryId === parent.id && selectedCategory === parent.id) {
      setOpenCategoryId(null);
    } else {
      setOpenCategoryId(parent.id);
      setSelectedCategory(parent.id);
      if (!isCatalogView) {
        navigateIfOutsideCatalog(parent.id);
      }
    }
  };

  const handleSelectCategory = (catId, { closeMobile = false } = {}) => {
    setSelectedCategory(catId);
    if (closeMobile) {
      setMobileDropdownOpen(false);
    }
    navigateIfOutsideCatalog(catId);
  };

  const handleSelectSleeve = (val, { closeMobile = false } = {}) => {
    setSleeveFilter(val);
    if (closeMobile) {
      setMobileDropdownOpen(false);
    }
    if (!isCatalogView) {
      const targetCat = selectedCategory && selectedCategory !== 'all' ? selectedCategory : 'shirt';
      navigateIfOutsideCatalog(targetCat);
    }
  };

  // Check if Shirt is currently selected
  const isShirtSelected = (() => {
    const cat = String(selectedCategory || '').toLowerCase();
    if (cat.includes('t-shirt') || cat.includes('tshirt') || cat.includes('polo')) return false;
    return (
      cat === 'shirt' ||
      cat === 'shirts' ||
      cat === '1' ||
      cat === 'formal-shirts' ||
      cat === 'casual-shirts' ||
      cat === 'full-sleeve' ||
      cat === 'half-sleeve' ||
      cat.startsWith('shirt-') ||
      cat.includes('shirt') ||
      openCategoryId === 'shirt'
    );
  })();

  const activeParent = (() => {
    if (openCategoryId) {
      return HIERARCHICAL_FILTERS.find((g) => g.id === openCategoryId) || null;
    }
    if (selectedCategory && selectedCategory !== 'all') {
      const cat = String(selectedCategory).toLowerCase();
      if (cat.includes('t-shirt') || cat.includes('tshirt') || cat.includes('polo')) {
        return HIERARCHICAL_FILTERS.find((g) => g.id === 't-shirts') || null;
      }
      if (cat.includes('pant') || cat.includes('trouser') || cat.includes('jean') || cat.includes('cotton')) {
        return HIERARCHICAL_FILTERS.find((g) => g.id === 'pants') || null;
      }
      if (cat.includes('accessor') || cat.includes('watch') || cat.includes('shoe')) {
        return HIERARCHICAL_FILTERS.find((g) => g.id === 'accessories') || null;
      }
      if (
        cat.includes('shirt') ||
        cat === 'formal-shirts' ||
        cat === 'casual-shirts' ||
        cat === 'full-sleeve' ||
        cat === 'half-sleeve'
      ) {
        return HIERARCHICAL_FILTERS.find((g) => g.id === 'shirt') || null;
      }
    }
    return null;
  })();

  // Active label for mobile dropdown button
  const activeFilterSummary = (() => {
    if (!selectedCategory || selectedCategory === 'all') {
      return sleeveFilter && sleeveFilter !== 'all' ? sleeveFilter : 'All Menswear';
    }
    const clean = String(selectedCategory).replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
    if (sleeveFilter && sleeveFilter !== 'all') {
      return `${clean} • ${sleeveFilter}`;
    }
    return clean;
  })();

  // Render Horizontal Section (Desktop/Tablet) + Collapsible Dropdown (Mobile)
  if (!isMobile) {
    const hasActiveFilters = selectedCategory !== 'all' || sleeveFilter !== 'all' || openCategoryId !== null;

    return (
      <>
        {/* Desktop & Tablet Horizontal Categories Bar */}
        <section className="categories-horizontal-section" aria-label="Product Categories & Filters">
          <div className="categories-horizontal-primary-row">
            <div className="categories-horizontal-tabs">
              {/* All Menswear Tab */}
              <button
                type="button"
                className={`category-horizontal-btn ${selectedCategory === 'all' && !openCategoryId ? 'active' : ''}`}
                onClick={() => {
                  setSelectedCategory('all');
                  setOpenCategoryId(null);
                  setSleeveFilter('all');
                  navigateIfOutsideCatalog('all');
                }}
              >
                <Sparkles size={16} />
                <span>All Menswear</span>
              </button>

              {/* Hierarchical Categories */}
              {HIERARCHICAL_FILTERS.filter((group) => group.id !== 'all').map((parent) => {
                const ParentIcon = getCategoryIcon(parent.id);
                const isParentSelected =
                  activeParent?.id === parent.id ||
                  selectedCategory === parent.id ||
                  isFilterActive(parent.id, [parent.slug, `${parent.slug}s`]);
                const isOpen = openCategoryId === parent.id;

                return (
                  <button
                    key={parent.id}
                    type="button"
                    className={`category-horizontal-btn ${isParentSelected ? 'active' : ''}`}
                    onClick={() => handleParentTabClick(parent)}
                  >
                    <ParentIcon size={16} />
                    <span>{parent.label}</span>
                    {parent.subCategories && (
                      <ChevronDown
                        size={14}
                        className={`tab-chevron ${isOpen ? 'rotated' : ''}`}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Reset Action */}
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleReset}
                className="categories-reset-btn"
                title="Reset All Filters"
              >
                <RotateCcw size={13} />
                <span>Reset</span>
              </button>
            )}
          </div>

          {/* Sub-Categories & Sleeve Filters Row */}
          {activeParent && (
            <div className="categories-horizontal-sub-row">
              <div className="categories-sub-chips-wrap">
                <span className="sub-category-label">{activeParent.label}:</span>

                {/* All for this parent */}
                <button
                  type="button"
                  className={`category-sub-chip ${selectedCategory === activeParent.id ? 'active' : ''}`}
                  onClick={() => handleSelectCategory(activeParent.id)}
                >
                  <span>All {activeParent.label}</span>
                </button>

                {/* Subcategories */}
                {activeParent.subCategories?.map((sub) => {
                  const SubIcon = getSubCategoryIcon(sub.id);
                  const isSubActive = isFilterActive(sub.id, [
                    sub.filterKey,
                    sub.name.toLowerCase(),
                    sub.name.toLowerCase().replace(/\s+/g, '-'),
                    `${sub.name.toLowerCase().replace(/\s+/g, '-')}s`,
                  ]);

                  return (
                    <button
                      key={sub.id}
                      type="button"
                      className={`category-sub-chip ${isSubActive ? 'active' : ''}`}
                      onClick={() => handleSelectCategory(sub.id)}
                    >
                      <SubIcon size={13} />
                      <span>{sub.name}</span>
                    </button>
                  );
                })}
              </div>

              {/* Sleeve Style Pills - Appears when Shirt is active */}
              {isShirtSelected && (
                <div className="sleeve-filters-inline">
                  <span className="sub-category-label">Sleeve:</span>
                  {[
                    { id: 'all', label: 'All' },
                    { id: 'Full Sleeve', label: 'Full Sleeve' },
                    { id: 'Half Sleeve', label: 'Half Sleeve' },
                  ].map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      className={`category-sub-chip ${sleeveFilter === s.id ? 'active' : ''}`}
                      onClick={() => handleSelectSleeve(s.id)}
                    >
                      <span>{s.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>

        {/* Mobile Collapsible Dropdown Filter Section */}
        <div className="mobile-filter-dropdown-section" ref={dropdownRef}>
          <button
            type="button"
            className={`mobile-filter-dropdown-trigger ${mobileDropdownOpen ? 'open' : ''}`}
            onClick={() => setMobileDropdownOpen((prev) => !prev)}
            aria-expanded={mobileDropdownOpen}
            aria-label="Toggle product filters"
          >
            <div className="mobile-filter-trigger-left">
              <SlidersHorizontal size={15} color="var(--primary-600)" />
              <span className="mobile-filter-trigger-title">Filters</span>
              <span className="mobile-filter-active-chip">{activeFilterSummary}</span>
            </div>
            <div className="mobile-filter-trigger-right">
              {hasActiveFilters && (
                <span className="mobile-filter-active-dot" aria-hidden="true" />
              )}
              <ChevronDown
                size={17}
                className={`mobile-filter-chevron ${mobileDropdownOpen ? 'rotated' : ''}`}
              />
            </div>
          </button>

          {mobileDropdownOpen && (
            <div className="mobile-filter-dropdown-menu">
              <div className="mobile-filter-dropdown-top">
                <span style={{ fontWeight: 800, fontSize: '0.82rem', color: 'var(--dark-700)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  Select Category
                </span>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={handleReset}
                    className="mobile-filter-dropdown-reset"
                  >
                    <RotateCcw size={12} /> Reset
                  </button>
                )}
              </div>

              {/* All Menswear */}
              <button
                type="button"
                className={`mobile-dropdown-item ${selectedCategory === 'all' && !openCategoryId ? 'active' : ''}`}
                onClick={() => {
                  setOpenCategoryId(null);
                  setSleeveFilter('all');
                  handleSelectCategory('all', { closeMobile: true });
                }}
              >
                <span className="mobile-dropdown-item-label">
                  <Sparkles size={15} color="var(--primary-500)" />
                  <span>All Menswear</span>
                </span>
                {selectedCategory === 'all' && <span className="mobile-dropdown-check">Active</span>}
              </button>

              {/* Hierarchical Parent & Sub-categories */}
              {HIERARCHICAL_FILTERS.filter((group) => group.id !== 'all').map((parent) => {
                const ParentIcon = getCategoryIcon(parent.id);
                const isParentActive =
                  activeParent?.id === parent.id ||
                  isFilterActive(parent.id, [parent.slug, `${parent.slug}s`]);
                const isOpen = openCategoryId === parent.id;

                return (
                  <div key={parent.id} className="mobile-dropdown-group">
                    <button
                      type="button"
                      className={`mobile-dropdown-item ${isParentActive ? 'active' : ''}`}
                      onClick={() => {
                        if (isOpen) {
                          setOpenCategoryId(null);
                        } else {
                          setOpenCategoryId(parent.id);
                          setSelectedCategory(parent.id);
                        }
                      }}
                    >
                      <span className="mobile-dropdown-item-label">
                        <ParentIcon size={15} color="var(--primary-500)" />
                        <span>{parent.label}</span>
                      </span>
                      <ChevronDown
                        size={15}
                        className={`mobile-filter-chevron ${isOpen ? 'rotated' : ''}`}
                      />
                    </button>

                    {isOpen && parent.subCategories && (
                      <div className="mobile-dropdown-sublist">
                        <button
                          type="button"
                          className={`mobile-dropdown-subchip ${selectedCategory === parent.id ? 'active' : ''}`}
                          onClick={() => handleSelectCategory(parent.id, { closeMobile: true })}
                        >
                          All {parent.label}
                        </button>
                        {parent.subCategories.map((sub) => {
                          const isSubActive = isFilterActive(sub.id, [
                            sub.filterKey,
                            sub.name.toLowerCase(),
                            sub.name.toLowerCase().replace(/\s+/g, '-'),
                            `${sub.name.toLowerCase().replace(/\s+/g, '-')}s`,
                          ]);
                          return (
                            <button
                              key={sub.id}
                              type="button"
                              className={`mobile-dropdown-subchip ${isSubActive ? 'active' : ''}`}
                              onClick={() => handleSelectCategory(sub.id, { closeMobile: true })}
                            >
                              {sub.name}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Sleeve Style Section when Shirt is active */}
              {isShirtSelected && (
                <div className="mobile-dropdown-sleeve-box">
                  <div style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--dark-500)', textTransform: 'uppercase', marginBottom: '6px' }}>
                    Sleeve Style
                  </div>
                  <div className="mobile-dropdown-sublist">
                    {[
                      { id: 'all', label: 'All Sleeves' },
                      { id: 'Full Sleeve', label: 'Full Sleeve' },
                      { id: 'Half Sleeve', label: 'Half Sleeve' },
                    ].map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        className={`mobile-dropdown-subchip ${sleeveFilter === s.id ? 'active' : ''}`}
                        onClick={() => handleSelectSleeve(s.id, { closeMobile: true })}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {!isCatalogView && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  style={{ width: '100%', marginTop: '0.5rem' }}
                  onClick={() => {
                    setMobileDropdownOpen(false);
                    navigateIfOutsideCatalog(selectedCategory || 'all');
                  }}
                >
                  View Matching Products
                </button>
              )}
            </div>
          )}
        </div>
      </>
    );
  }

  // Mobile Drawer Layout (Vertical Accordion)
  return (
    <aside className="filter-sidebar-mobile">
      {/* Categories Header & Reset */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '1rem',
          paddingBottom: '0.75rem',
          borderBottom: '1px solid var(--border-light, #E2E8F0)',
        }}
      >
        <span style={{ fontWeight: 800, fontSize: '1.05rem', color: 'var(--dark-900)' }}>
          Categories
        </span>
        <button
          onClick={handleReset}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '4px',
            fontSize: '0.75rem',
            fontWeight: 700,
            color: 'var(--primary-600)',
            cursor: 'pointer',
            background: 'none',
            border: 'none',
            padding: 0,
          }}
          title="Reset All Filters"
        >
          <RotateCcw size={12} /> Reset
        </button>
      </div>

      {/* Category List */}
      <div className="filter-group">
        {/* All Menswear */}
        <div
          className={`filter-option ${selectedCategory === 'all' ? 'active' : ''}`}
          onClick={() => {
            setSelectedCategory('all');
            setOpenCategoryId(null);
          }}
          style={{
            fontWeight: selectedCategory === 'all' ? 700 : 500,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '6px 0',
            cursor: 'pointer',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Sparkles size={16} color="var(--primary-500)" />
            <span>All Menswear</span>
          </div>
          <input
            type="radio"
            checked={selectedCategory === 'all'}
            onChange={() => {}}
            style={{ accentColor: 'var(--primary-500)' }}
          />
        </div>

        {/* Hierarchical Categories */}
        {HIERARCHICAL_FILTERS.filter((group) => group.id !== 'all').map((parent) => {
          const ParentIcon = getCategoryIcon(parent.id);
          const isParentActive = isFilterActive(parent.id, [
            parent.slug,
            `${parent.slug}s`,
          ]);
          const isOpen = openCategoryId === parent.id;

          return (
            <div key={parent.id} style={{ marginTop: '0.5rem' }}>
              {/* Category Header */}
              <div
                className={`filter-option ${isParentActive ? 'active' : ''}`}
                onClick={() => handleParentClick(parent)}
                style={{
                  fontWeight: 700,
                  fontSize: '0.92rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '6px 0',
                  cursor: 'pointer',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <ParentIcon size={16} color="var(--primary-500)" />
                  <span>{parent.label}</span>
                  {parent.subCategories && (
                    <span style={{ color: 'var(--dark-400)', display: 'inline-flex', alignItems: 'center' }}>
                      {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                    </span>
                  )}
                </div>
                <input
                  type="radio"
                  checked={isParentActive}
                  onChange={() => {}}
                  style={{ accentColor: 'var(--primary-500)' }}
                />
              </div>

              {/* Sub-Categories: ONLY open when this category is clicked/expanded */}
              {isOpen && parent.subCategories && (
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px',
                    paddingLeft: '1.25rem',
                    borderLeft: '2px solid rgba(226, 232, 240, 0.9)',
                    marginLeft: '8px',
                    marginTop: '4px',
                    marginBottom: '8px',
                  }}
                >
                  {parent.subCategories.map((sub) => {
                    const SubIcon = getSubCategoryIcon(sub.id);
                    const isSubActive = isFilterActive(sub.id, [
                      sub.filterKey,
                      sub.name.toLowerCase(),
                      sub.name.toLowerCase().replace(/\s+/g, '-'),
                      `${sub.name.toLowerCase().replace(/\s+/g, '-')}s`,
                    ]);

                    return (
                      <div
                        key={sub.id}
                        className={`filter-option ${isSubActive ? 'active' : ''}`}
                        onClick={() => setSelectedCategory(sub.id)}
                        style={{
                          fontSize: '0.825rem',
                          padding: '4px 0',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          cursor: 'pointer',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <SubIcon size={13} color="var(--dark-400)" />
                          <span style={{ fontWeight: isSubActive ? 700 : 400 }}>{sub.name}</span>
                        </div>
                        <input
                          type="radio"
                          checked={isSubActive}
                          onChange={() => {}}
                          style={{ accentColor: 'var(--primary-500)' }}
                        />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Sleeve Style Section - Appears ONLY when Shirt is selected */}
      {isShirtSelected && (
        <div
          className="filter-group"
          style={{
            marginTop: '1.25rem',
            paddingTop: '1.25rem',
            borderTop: '1px solid var(--border-light, #E2E8F0)',
          }}
        >
          <label
            className="filter-title"
            style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '0.75rem' }}
          >
            <Shirt size={15} color="var(--primary-500)" />
            <span>Sleeve Style</span>
          </label>
          {[
            { id: 'all', label: 'All Sleeves' },
            { id: 'Full Sleeve', label: 'Full Sleeve' },
            { id: 'Half Sleeve', label: 'Half Sleeve / Cuban' },
            { id: 'Other', label: 'Other' },
          ].map((s) => (
            <div
              key={s.id}
              className={`filter-option ${sleeveFilter === s.id ? 'active' : ''}`}
              onClick={() => setSleeveFilter(s.id)}
              style={{ padding: '4px 0', cursor: 'pointer' }}
            >
              <span>{s.label}</span>
              <input
                type="radio"
                checked={sleeveFilter === s.id}
                onChange={() => {}}
                style={{ accentColor: 'var(--primary-500)' }}
              />
            </div>
          ))}
        </div>
      )}

      {isMobile && onClose && (
        <div style={{ marginTop: '1.5rem', paddingTop: '1rem', borderTop: '1px solid var(--border-light)' }}>
          <button
            className="btn btn-primary"
            style={{ width: '100%', justifyContent: 'center', padding: '0.75rem', fontWeight: 800 }}
            onClick={onClose}
          >
            Apply & View Products
          </button>
        </div>
      )}
    </aside>
  );
}
