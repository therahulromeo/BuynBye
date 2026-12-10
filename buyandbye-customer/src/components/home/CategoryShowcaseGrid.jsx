import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../../context/StoreContext';

export default function CategoryShowcaseGrid() {
  const { categories, products, setSelectedCategory } = useStore();
  const navigate = useNavigate();

  // Pick main/parent categories (up to 4 in a single row)
  const parentCategories = (categories || []).filter((c) => !c.parent_category_id);
  const displayCategories = (
    parentCategories.length > 0
      ? parentCategories
      : Array.from(
          new Map(
            (products || [])
              .filter((p) => p.category_name)
              .map((p) => [p.category_name, { category_id: p.category_id, category_name: p.category_name }])
          ).values()
        )
  ).slice(0, 4);

  if (displayCategories.length === 0) return null;

  const getCategoryImage = (cat) => {
    const catNameLower = String(cat.category_name || '').toLowerCase();
    const matchingProduct = (products || []).find((p) => {
      const pCat = String(p.category_name || p.base || '').toLowerCase();
      return (
        Number(p.category_id) === Number(cat.category_id) ||
        Number(p.parent_category_id) === Number(cat.category_id) ||
        (catNameLower && pCat.includes(catNameLower))
      );
    });
    return (
      matchingProduct?.media?.primary_image ||
      matchingProduct?.image ||
      cat.image ||
      ''
    );
  };

  const handleCategoryClick = (catName) => {
    setSelectedCategory(catName);
    navigate(`/category/${encodeURIComponent(String(catName).toLowerCase())}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <section
      style={{
        padding: '2.5rem 1.5rem',
        background: '#FFFFFF',
      }}
    >
      <div className="container-wide">
        <h2
          style={{
            textAlign: 'center',
            fontSize: '1.25rem',
            fontWeight: 800,
            letterSpacing: '2px',
            textTransform: 'uppercase',
            color: 'var(--dark-900)',
            marginBottom: '1.75rem',
          }}
        >
          Shop By Category
        </h2>

        <div
          className="category-showcase-row"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
            gap: '18px',
          }}
        >
          {displayCategories.map((cat) => {
            const bgImage = getCategoryImage(cat);
            return (
              <button
                key={cat.category_id || cat.category_name}
                type="button"
                onClick={() => handleCategoryClick(cat.category_name)}
                style={{
                  position: 'relative',
                  width: '100%',
                  aspectRatio: '363 / 484',
                  border: 'none',
                  padding: 0,
                  overflow: 'hidden',
                  cursor: 'pointer',
                  backgroundColor: '#F1F5F9',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {bgImage && (
                  <img
                    src={bgImage}
                    alt={cat.category_name}
                    style={{
                      position: 'absolute',
                      inset: 0,
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                      transition: 'transform 0.35s ease',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.transform = 'scale(1.05)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.transform = 'scale(1)';
                    }}
                  />
                )}
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    background: 'rgba(15, 23, 42, 0.32)',
                    pointerEvents: 'none',
                  }}
                />
                <span
                  style={{
                    position: 'relative',
                    zIndex: 2,
                    color: '#FFFFFF',
                    fontSize: '1.25rem',
                    fontWeight: 800,
                    letterSpacing: '3px',
                    textTransform: 'uppercase',
                    textShadow: '0 2px 12px rgba(0, 0, 0, 0.7)',
                    pointerEvents: 'none',
                    padding: '0 0.75rem',
                    textAlign: 'center',
                  }}
                >
                  {cat.category_name}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <style>{`
        @media (max-width: 900px) {
          .category-showcase-row {
            grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
          }
        }
      `}</style>
    </section>
  );
}
