import { IProduct } from '../../models/Product.js';

export interface AmazonCategorySpec {
  productType: string;
  requiredFields: Array<{
    key: string;
    label: string;
    check: (product: IProduct) => boolean;
  }>;
}

export function getEffectiveProductSpecs(product: IProduct) {
  const attrs = product.attributes || {};
  return {
    material: (
      product.material ||
      attrs.material ||
      attrs.fabric ||
      ''
    )
      .toString()
      .trim(),
    color: (product.color || attrs.color || '').toString().trim(),
    dimensions: (
      product.dimensions ||
      attrs.dimensions ||
      attrs.length ||
      attrs.size ||
      ''
    )
      .toString()
      .trim(),
    weight: (
      product.weight ||
      attrs.weight ||
      attrs.packWeight ||
      ''
    )
      .toString()
      .trim(),
    origin: (product.manufacturingLocation || attrs.origin || '')
      .toString()
      .trim(),
  };
}

const CATEGORY_MAP: Array<{ match: RegExp; spec: AmazonCategorySpec }> = [
  {
    match: /(wallet|bag|luggage|handbag|purse|leather)/i,
    spec: {
      productType: 'WALLET',
      requiredFields: [
        {
          key: 'material',
          label: 'Material (e.g., Leather, Cotton Canvas)',
          check: (p) => Boolean(getEffectiveProductSpecs(p).material),
        },
        {
          key: 'color',
          label: 'Color',
          check: (p) => Boolean(getEffectiveProductSpecs(p).color),
        },
      ],
    },
  },
  {
    match: /(saree|साडी|साड़ी|lehenga|dupatta)/i,
    spec: {
      productType: 'SAREE',
      requiredFields: [
        {
          key: 'material',
          label: 'Fabric / Material composition',
          check: (p) => Boolean(getEffectiveProductSpecs(p).material),
        },
        {
          key: 'color',
          label: 'Primary color',
          check: (p) => Boolean(getEffectiveProductSpecs(p).color),
        },
      ],
    },
  },
  {
    match: /(clothing|apparel|kurta|shirt|shawl|garment|dress)/i,
    spec: {
      productType: 'SHIRT',
      requiredFields: [
        {
          key: 'material',
          label: 'Fabric / Material composition',
          check: (p) => Boolean(getEffectiveProductSpecs(p).material),
        },
        {
          key: 'color',
          label: 'Primary color',
          check: (p) => Boolean(getEffectiveProductSpecs(p).color),
        },
      ],
    },
  },
  {
    match: /(pottery|terracotta|earthenware|home|decor|pooja|wood|carving|utensil|kitchen|handicraft|textile)/i,
    spec: {
      productType: 'HOME',
      requiredFields: [
        {
          key: 'material',
          label: 'Material',
          check: (p) => Boolean(getEffectiveProductSpecs(p).material),
        },
      ],
    },
  },
  {
    match: /(food|spice|masala|pickle|ghee|honey|grocery|tea|turmeric)/i,
    spec: {
      productType: 'GROCERY',
      requiredFields: [
        {
          key: 'weight',
          label: 'Net weight / volume',
          check: (p) => Boolean(getEffectiveProductSpecs(p).weight),
        },
      ],
    },
  },
  {
    match: /(footwear|chappal|shoe|sandal|kolhapuri)/i,
    spec: {
      productType: 'SHOES',
      requiredFields: [
        {
          key: 'material',
          label: 'Outer/sole material',
          check: (p) => Boolean(getEffectiveProductSpecs(p).material),
        },
        {
          key: 'dimensions',
          label: 'Size',
          check: (p) => Boolean(getEffectiveProductSpecs(p).dimensions),
        },
        {
          key: 'color',
          label: 'Color',
          check: (p) => Boolean(getEffectiveProductSpecs(p).color),
        },
      ],
    },
  },
  {
    match: /(jewel|necklace|bangle|earring|accessory)/i,
    spec: {
      productType: 'FASHION_JEWELRY',
      requiredFields: [
        {
          key: 'material',
          label: 'Base/metal material',
          check: (p) => Boolean(getEffectiveProductSpecs(p).material),
        },
      ],
    },
  },
];

export function resolveAmazonCategorySpec(
  category: string,
  titleOrDescription: string = ''
): AmazonCategorySpec {
  const combined = `${category || ''} ${titleOrDescription || ''}`.trim();
  // Prioritize explicit product keywords (e.g. "Saree") before generic category names
  for (const entry of CATEGORY_MAP) {
    if (entry.match.test(titleOrDescription) || entry.match.test(category)) {
      return entry.spec;
    }
  }
  if (combined) {
    for (const entry of CATEGORY_MAP) {
      if (entry.match.test(combined)) {
        return entry.spec;
      }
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
): {
  productType: string;
  requirements: 'LISTING' | 'LISTING_PRODUCT_ONLY';
  attributes: Record<string, any>;
} {
  const title = (product.generatedTitle || product.productNameOriginal || '').trim();
  const description = (product.generatedDescription || product.originalDescription || '').trim();
  const spec = resolveAmazonCategorySpec(
    product.optimizationResult?.recommendedCategory || product.category,
    `${title} ${product.originalDescription || ''}`
  );
  const effective = getEffectiveProductSpecs(product);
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

  if (effective.color) {
    attributes.color = [
      { value: effective.color, language_tag: 'en_IN', marketplace_id: marketplaceId },
    ];
  }

  if (effective.material) {
    attributes.material = [
      { value: effective.material, language_tag: 'en_IN', marketplace_id: marketplaceId },
    ];
  }

  if (effective.dimensions) {
    attributes.size = [
      { value: effective.dimensions, language_tag: 'en_IN', marketplace_id: marketplaceId },
    ];
  }

  if (effective.weight) {
    attributes.item_weight_description = [
      { value: effective.weight, language_tag: 'en_IN', marketplace_id: marketplaceId },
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
