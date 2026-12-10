import mongoose from 'mongoose';

const taxonomySchema = new mongoose.Schema(
  {
    gender: { type: String, default: 'Men' },
    category: { type: String, default: '' },
    category_id: { type: Number, default: null },
    sub_category: { type: String, default: '' },
    sub_category_id: { type: Number, default: null },
  },
  { _id: false }
);

const attributesSchema = new mongoose.Schema(
  {
    color: { type: String, default: '' },
    fabric: { type: String, default: '' },
    fit: { type: String, default: 'Regular Fit' },
    pattern: { type: String, default: 'Solid' },
    sleeve_type: { type: String, default: '' },
    collar_style: { type: String, default: '' },
    occasion: { type: [String], default: [] },
  },
  { _id: false }
);

const inventorySchema = new mongoose.Schema(
  {
    stock: { type: Number, default: 0 },
    min_stock: { type: Number, default: 5 },
    status: {
      type: String,
      enum: ['active', 'inactive', 'out_of_stock', 'low_stock'],
      default: 'active',
    },
    sizes: { type: [String], default: [] },
    size_stock: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { _id: false }
);

const pricingSchema = new mongoose.Schema(
  {
    price: { type: Number, required: true, default: 0 },
    original_price: { type: Number, default: null },
    cost_price: { type: Number, default: 0 },
    currency: { type: String, default: 'INR' },
  },
  { _id: false }
);

const mediaSchema = new mongoose.Schema(
  {
    primary_image: { type: String, default: '' },
    gallery: { type: [String], default: [] },
  },
  { _id: false }
);

const contentSchema = new mongoose.Schema(
  {
    short_description: { type: String, default: '' },
    long_description: { type: String, default: '' },
    highlights: { type: [String], default: [] },
    care_instructions: { type: String, default: '' },
  },
  { _id: false }
);

const aiMetadataSchema = new mongoose.Schema(
  {
    searchable_summary: { type: String, default: '' },
    embedding_version: { type: String, default: 'v1.0' },
    embedding_updated_at: { type: Date, default: null },
    tags: { type: [String], default: [] },
    embedding: { type: [Number], default: [] },
  },
  { _id: false }
);

const productSchema = new mongoose.Schema(
  {
    // Primary Identifiers
    product_id: { type: Number, unique: true },
    product_name: { type: String, required: true, trim: true },
    sku: { type: String, trim: true },

    // Standardized Core Taxonomy (Clean, Non-duplicate)
    category: { type: String, default: 'Shirt' },
    sub_category: { type: String, default: 'Casual Shirt' },
    category_id: { type: Number, default: 1 },
    sub_category_id: { type: Number, default: 1 },

    // Single Primary Color String (Duplicate 'colors' array removed)
    color: { type: String, default: '' },

    // Structured AI & Modern Commerce Sub-Documents
    taxonomy: { type: taxonomySchema, default: () => ({}) },
    attributes: { type: attributesSchema, default: () => ({}) },
    inventory: { type: inventorySchema, default: () => ({}) },
    pricing: { type: pricingSchema, default: () => ({}) },
    media: { type: mediaSchema, default: () => ({}) },
    content: { type: contentSchema, default: () => ({}) },
    ai_metadata: { type: aiMetadataSchema, default: () => ({}) },

    // Preserved Specifications
    sleeve_type: { type: String, default: 'Full Sleeve' },
    size: { type: String, default: '' },
    sizes: { type: [String], default: [] },
    size_stock: { type: mongoose.Schema.Types.Mixed, default: {} },
    sleeves: { type: String, default: 'Full Sleeve' },
    descriptions: { type: String, default: '' },
    price: { type: Number, required: true, default: 0 },
    cost_price: { type: Number, default: 0 },
    stock: { type: Number, default: 0 },
    min_stock: { type: Number, default: 5 },
    status: {
      type: String,
      enum: ['active', 'inactive', 'out_of_stock', 'low_stock'],
      default: 'active',
    },
    image: { type: String, default: '' },
    caption: {
      type: String,
      enum: ['', 'Bestseller', 'Hot Sale', 'Price Drop', 'New Arrival', 'Trending', 'Limited Edition'],
      default: '',
    },
  },
  {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Backward compatibility virtual getters/setters:
productSchema
  .virtual('base')
  .get(function () {
    return this.category;
  })
  .set(function (v) {
    this.category = v;
  });

productSchema
  .virtual('type')
  .get(function () {
    return this.sub_category;
  })
  .set(function (v) {
    this.sub_category = v;
  });

productSchema
  .virtual('shirt_type')
  .get(function () {
    return this.sub_category;
  })
  .set(function (v) {
    this.sub_category = v;
  });

productSchema
  .virtual('category_name')
  .get(function () {
    return this.category;
  })
  .set(function (v) {
    this.category = v;
  });

productSchema
  .virtual('colors')
  .get(function () {
    return this.color ? [this.color] : [];
  })
  .set(function (v) {
    if (Array.isArray(v) && v.length) {
      this.color = v[0];
    } else if (typeof v === 'string') {
      this.color = v;
    }
  });

// Pre-save synchronization hook: guarantees root fields and nested objects stay in sync
productSchema.pre('save', function (next) {
  // Sync category & sub_category
  if (!this.category && this.base) this.category = this.base;
  if (!this.sub_category && this.type) this.sub_category = this.type;

  // Sync taxonomy
  if (!this.taxonomy) this.taxonomy = {};
  this.taxonomy.gender = 'Men';
  this.taxonomy.category = this.category;
  this.taxonomy.sub_category = this.sub_category;
  this.taxonomy.category_id = this.category_id;
  this.taxonomy.sub_category_id = this.sub_category_id;

  // Sync attributes
  if (!this.attributes) this.attributes = {};
  this.attributes.color = this.color || '';
  if (this.sleeve_type) this.attributes.sleeve_type = this.sleeve_type;

  // Sync inventory
  if (!this.inventory) this.inventory = {};
  if (this.stock !== undefined) this.inventory.stock = this.stock;
  if (this.min_stock !== undefined) this.inventory.min_stock = this.min_stock;
  if (this.status) this.inventory.status = this.status;
  if (this.sizes && this.sizes.length) this.inventory.sizes = this.sizes;
  if (this.size_stock) this.inventory.size_stock = this.size_stock;

  // Sync pricing
  if (!this.pricing) this.pricing = {};
  if (this.price !== undefined) this.pricing.price = this.price;
  if (this.cost_price !== undefined) this.pricing.cost_price = this.cost_price;

  // Sync media
  if (!this.media) this.media = {};
  if (this.image && !this.media.primary_image) this.media.primary_image = this.image;
  if (this.image && (!this.media.gallery || this.media.gallery.length === 0)) this.media.gallery = [this.image];

  // Sync content
  if (!this.content) this.content = {};
  if (this.descriptions && !this.content.long_description) this.content.long_description = this.descriptions;

  // Update searchable summary for AI
  if (!this.ai_metadata) this.ai_metadata = {};
  this.ai_metadata.searchable_summary = [
    this.product_name,
    'Men',
    this.category,
    this.sub_category,
    this.color && `Color: ${this.color}`,
    this.attributes.fabric && `Fabric: ${this.attributes.fabric}`,
    this.attributes.fit && `Fit: ${this.attributes.fit}`,
    this.sleeve_type && this.sleeve_type !== 'N/A' && `Sleeve: ${this.sleeve_type}`,
  ]
    .filter(Boolean)
    .join(' | ');

  next();
});

// Helper method to safely return public & AI-ready product object (stripping sensitive cost_price)
productSchema.methods.toSafeObject = function () {
  const obj = this.toObject ? this.toObject() : { ...this };
  delete obj.cost_price;
  if (obj.pricing) {
    const safePricing = { ...obj.pricing };
    delete safePricing.cost_price;
    obj.pricing = safePricing;
  }
  delete obj.__v;
  return obj;
};

export const Product = mongoose.models.Product || mongoose.model('Product', productSchema);
export default Product;
