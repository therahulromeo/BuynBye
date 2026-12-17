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
    window.scrollTo(0, 0);
  };

  return (
    <section className="category-showcase-section">
      <div className="container-wide">
        <h2
          style={{
            textAlign: 'center',
            fontSize: 'clamp(1.05rem, 2.5vw, 1.25rem)',
            fontWeight: 800,
            letterSpacing: '2px',
            textTransform: 'uppercase',
            color: 'var(--dark-900)',
            marginBottom: '1.5rem',
          }}
        >
          Shop By Category
        </h2>

        <div className="category-showcase-row">
          {displayCategories.map((cat) => {
            const bgImage = getCategoryImage(cat);
            return (
              <button
                key={cat.category_id || cat.category_name}
                type="button"
                className="category-showcase-card"
                onClick={() => handleCategoryClick(cat.category_name)}
              >
                {bgImage && (
                  <img
                    src={bgImage}
                    alt={cat.category_name}
                    className="category-showcase-img"
                    style={{
                      position: 'absolute',
                      inset: 0,
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                      transition: 'transform 0.35s ease',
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
                <span className="category-showcase-label">
                  {cat.category_name}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
