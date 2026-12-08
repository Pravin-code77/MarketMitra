import { IProduct } from '../../models/Product.js';

export interface AmazonCategorySpec {
  productType: string;
  requiredFields: Array<{
    key: string;
    label: string;
    check: (product: IProduct) => boolean;
  }>;
}

const CATEGORY_MAP: Array<{ match: RegExp; spec: AmazonCategorySpec }> = [
  {
    match: /(wallet|bag|luggage|handbag|purse|leather)/i,
    spec: {
      productType: 'WALLET',
      requiredFields: [
        { key: 'material', label: 'Material (e.g., Leather, Cotton Canvas)', check: (p) => Boolean(p.material?.trim()) },
        { key: 'color', label: 'Color', check: (p) => Boolean(p.color?.trim()) },
      ],
    },
  },
  {
    match: /(saree|textile|clothing|apparel|kurta|fabric|handloom|shawl)/i,
    spec: {
      productType: 'SAREE',
      requiredFields: [
        { key: 'material', label: 'Fabric / Material composition', check: (p) => Boolean(p.material?.trim()) },
        { key: 'color', label: 'Primary color', check: (p) => Boolean(p.color?.trim()) },
      ],
    },
  },
  {
    match: /(pottery|terracotta|earthenware|home|decor|pooja|wood|carving|utensil|kitchen)/i,
    spec: {
      productType: 'HOME',
      requiredFields: [
        { key: 'material', label: 'Material', check: (p) => Boolean(p.material?.trim()) },
        { key: 'dimensions', label: 'Dimensions / Size', check: (p) => Boolean(p.dimensions?.trim()) },
      ],
    },
  },
  {
    match: /(food|spice|masala|pickle|ghee|honey|grocery|tea|turmeric)/i,
    spec: {
      productType: 'GROCERY',
      requiredFields: [
        { key: 'weight', label: 'Net weight / volume', check: (p) => Boolean(p.weight?.trim()) },
      ],
    },
  },
  {
    match: /(footwear|chappal|shoe|sandal|kolhapuri)/i,
    spec: {
      productType: 'SHOES',
      requiredFields: [
        { key: 'material', label: 'Outer/sole material', check: (p) => Boolean(p.material?.trim()) },
        { key: 'dimensions', label: 'Size', check: (p) => Boolean(p.dimensions?.trim()) },
        { key: 'color', label: 'Color', check: (p) => Boolean(p.color?.trim()) },
      ],
    },
  },
  {
    match: /(jewel|necklace|bangle|earring|accessory)/i,
    spec: {
      productType: 'FASHION_JEWELRY',
      requiredFields: [
        { key: 'material', label: 'Base/metal material', check: (p) => Boolean(p.material?.trim()) },
      ],
    },
  },
];

export function resolveAmazonCategorySpec(category: string): AmazonCategorySpec {
  const cat = category || '';
  for (const entry of CATEGORY_MAP) {
    if (entry.match.test(cat)) {
      return entry.spec;
    }
  }
  return {
    productType: 'PRODUCT',
    requiredFields: [],
  };
}

export function buildAmazonListingsItemPayload(
  product: IProduct,
  marketplaceId: string,
  basePublicUrl?: string
): { productType: string; requirements: 'LISTING' | 'LISTING_PRODUCT_ONLY'; attributes: Record<string, any> } {
  const spec = resolveAmazonCategorySpec(
    product.optimizationResult?.recommendedCategory || product.category
  );

  const title = (product.generatedTitle || product.productNameOriginal || '').trim();
  const description = (product.generatedDescription || product.originalDescription || '').trim();
  const bullets = (product.generatedFeatures || []).slice(0, 5);

  const imageUrl = product.originalImageUrl?.startsWith('http')
    ? product.originalImageUrl
    : product.originalImageUrl && basePublicUrl
    ? `${basePublicUrl.replace(/\/$/, '')}${product.originalImageUrl}`
    : product.originalImageUrl || '';

  const attributes: Record<string, any> = {
    item_name: [{ value: title, language_tag: 'en_IN', marketplace_id: marketplaceId }],
    brand: [
      {
        value: product.brand?.trim() || 'Generic',
        language_tag: 'en_IN',
        marketplace_id: marketplaceId,
      },
    ],
    product_description: [
      { value: description, language_tag: 'en_IN', marketplace_id: marketplaceId },
    ],
    bullet_point: bullets.map((b) => ({
      value: b,
      language_tag: 'en_IN',
      marketplace_id: marketplaceId,
    })),
    country_of_origin: [
      {
        value: 'IN',
        marketplace_id: marketplaceId,
      },
    ],
    supplier_declared_dg_hz_regulation: [
      { value: 'not_applicable', marketplace_id: marketplaceId },
    ],
  };

  if (product.color?.trim()) {
    attributes.color = [
      { value: product.color.trim(), language_tag: 'en_IN', marketplace_id: marketplaceId },
    ];
  }

  if (product.material?.trim()) {
    attributes.material = [
      { value: product.material.trim(), language_tag: 'en_IN', marketplace_id: marketplaceId },
    ];
  }

  if (product.dimensions?.trim()) {
    attributes.size = [
      { value: product.dimensions.trim(), language_tag: 'en_IN', marketplace_id: marketplaceId },
    ];
  }

  if (product.weight?.trim()) {
    attributes.item_weight_description = [
      { value: product.weight.trim(), language_tag: 'en_IN', marketplace_id: marketplaceId },
    ];
  }

  if (imageUrl) {
    attributes.main_product_image_locator = [
      { media_location: imageUrl, marketplace_id: marketplaceId },
    ];
  }

  if (typeof product.price === 'number' && product.price > 0) {
    attributes.purchasable_offer = [
      {
        currency: 'INR',
        our_price: [{ schedule: [{ value_with_tax: product.price }] }],
        marketplace_id: marketplaceId,
      },
    ];
  }

  if (typeof product.stock === 'number' && product.stock >= 0) {
    attributes.fulfillment_availability = [
      {
        fulfillment_channel_code: 'DEFAULT',
        quantity: product.stock,
      },
    ];
  }

  const ids = product.productIdentifiers;
  if (ids?.gtin) {
    attributes.externally_assigned_product_identifier = [
      { type: 'gtin', value: ids.gtin, marketplace_id: marketplaceId },
    ];
  } else if (ids?.ean) {
    attributes.externally_assigned_product_identifier = [
      { type: 'ean', value: ids.ean, marketplace_id: marketplaceId },
    ];
  } else if (ids?.upc) {
    attributes.externally_assigned_product_identifier = [
      { type: 'upc', value: ids.upc, marketplace_id: marketplaceId },
    ];
  }

  return {
    productType: spec.productType,
    requirements: 'LISTING',
    attributes,
  };
}

