import { connectDB, disconnectDB } from '../config/db.js';
import { User } from '../models/User.js';
import { Product } from '../models/Product.js';

export const sampleProducts = [
  {
    productNameOriginal: 'हातमाग पैठणी साडी',
    sourceLanguage: 'marathi' as const,
    originalDescription: 'शुद्ध रेशमी हातमाग पैठणी साडी, पारंपरिक मोर आणि पोपट पदर, अस्सल जरी काम. येवला, महाराष्ट्र येथील विणकरांनी बनवलेली.',
    category: 'Handicrafts & Textiles',
    brand: 'Yeola Weavers Heritage',
    attributes: {
      fabric: '100% Pure Mulberry Silk',
      weaveType: 'Handloom Paithani',
      color: 'Royal Peacock Green & Gold',
      length: '6.3 meters including blouse',
    },
    originalImageUrl: '',
    generatedTitle: 'Authentic Handwoven Pure Silk Paithani Saree with Peacock Zari Border (Yeola Heritage)',
    generatedDescription: 'Immerse in the timeless opulence of Maharashtra with this authentic handwoven Paithani silk saree. Meticulously handcrafted by master weavers in Yeola using pure mulberry silk and golden zari, this heirloom piece showcases the celebrated royal peacock (mor) pallu motifs. A masterwork of Indian heritage tailored for weddings, festive milestones, and cherished cultural celebrations.',
    generatedFeatures: [
      'Authentic Handloom Weave: Hand-crafted by traditional weavers from Yeola, Maharashtra',
      'Pure Mulberry Silk: Woven from lustrous natural silk with heirloom-grade longevity',
      'Artisanal Peacock Motif Pallu: Traditional gold zari borders and opulent festive pallu',
      'Complete Ensemble: 6.3 meters total length including matching unstitched blouse piece',
      'Care Instructions: Dry clean only; store folded in muslin cloth away from direct sunlight',
    ],
    generatedKeywords: [
      'paithani saree',
      'handwoven silk saree',
      'yeola paithani',
      'pure mulberry silk',
      'indian wedding saree',
      'traditional zari border',
      'handloom sarees india',
      'peacock pallu saree',
    ],
    missingInformation: [
      'Approximate shipping weight (grams) was not specified.',
    ],
    status: 'approved' as const,
  },
  {
    productNameOriginal: 'हस्तनिर्मित मिट्टी का घड़ा / मटका',
    sourceLanguage: 'hindi' as const,
    originalDescription: 'प्राकृतिक लाल मिट्टी से बना पारंपरिक मटका। इसमें प्राकृतिक रूप से पानी ठंडा रहता है। बिना किसी हानिकारक रसायन या प्लास्टिक के बनाया गया। ढक्कन सहित।',
    category: 'Earthenware & Pottery',
    brand: 'Maati Shilp Kendra',
    attributes: {
      material: '100% Natural Red Terracotta Clay',
      capacity: '5 Litres',
      finish: 'Unglazed traditional earthen finish',
    },
    originalImageUrl: '',
    generatedTitle: 'Traditional Terracotta Clay Water Jug & Matka with Lid - Natural Alkaline Cooling (5L)',
    generatedDescription: 'Experience the pure, mineral-rich taste of naturally cooled water with this handcrafted terracotta clay matka. Made by rural Indian potters using unglazed natural clay, its micro-porous structure facilitates natural evaporative cooling, naturally alkalizing water for better digestion and health. Free of all chemicals, lead, and plastics.',
    generatedFeatures: [
      'Natural Evaporative Cooling: Keeps drinking water refreshingly cool without electricity',
      'Mineral Enriched & Alkaline: Clay naturally balances pH level for gut health and hydration',
      'Chemical-Free Craftsmanship: 100% eco-friendly, non-toxic red clay without artificial coatings',
      'Includes Clay Lid: Protective lid prevents dust while preserving natural airflow',
    ],
    generatedKeywords: [
      'clay matka',
      'terracotta water jug',
      'earthen pot for drinking water',
      'natural water cooling',
      'indian pottery',
      'alkaline water clay pot',
      'handmade earthenware',
    ],
    missingInformation: [
      'Height and diameter measurements in centimeters should be confirmed.',
    ],
    status: 'approved' as const,
  },
  {
    productNameOriginal: 'Handcarved Sheesham Wood Spice Box',
    sourceLanguage: 'english' as const,
    originalDescription: 'Traditional round masala dabba made of natural sheesham wood with glass lid and 7 removable spice compartments with miniature wooden spoon.',
    category: 'Kitchen & Dining',
    brand: 'Kala Vriksha',
    attributes: {
      material: 'Indian Sheesham Wood (Rosewood)',
      compartments: 7,
      lidType: 'Clear Glass Top',
    },
    originalImageUrl: '',
    generatedTitle: 'Handcrafted Sheesham Wooden Masala Dabba - 7 Compartment Round Spice Box with Glass Lid',
    generatedDescription: 'Bring rustic charm and organized elegance to your kitchen with this traditional Indian spice box handcrafted from solid Sheesham wood. Featuring 7 removable internal cups and a transparent glass lid, it allows easy visibility of whole spices while keeping them fresh and aromatic.',
    generatedFeatures: [
      'Solid Sheesham Wood: Naturally durable rosewood with rich natural grain patterns',
      '7 Removable Spice Cups: Keeps daily spices neatly separated and easy to refill',
      'See-Through Glass Lid: Easily view remaining spice levels without lifting lid',
      'Handmade Wooden Spoon: Comes with matching handcrafted miniature measuring spoon',
    ],
    generatedKeywords: [
      'wooden masala box',
      'sheesham wood spice container',
      'traditional spice dabba',
      'kitchen organizers',
      'handcrafted wooden box',
      'indian kitchenware',
    ],
    missingInformation: [],
    status: 'generated' as const,
  },
  {
    productNameOriginal: 'सेंद्रिय हळद पावडर',
    sourceLanguage: 'marathi' as const,
    originalDescription: 'आमच्या शेतात पिकवलेली नैसर्गिक सेंद्रिय हळद. उच्च कर्क्युमिन प्रमाण. कोणतेही रंग किंवा भेसळ नाही. ५०० ग्रॅम पॅक.',
    category: 'Spices & Food Essentials',
    brand: 'Kisan Krushi Utpadane',
    attributes: {
      packWeight: '500g',
      type: 'Farm-fresh ground turmeric powder',
    },
    originalImageUrl: '',
    generatedTitle: 'Farm-Fresh High Curcumin Natural Turmeric Powder (500g Pack) - Unadulterated Pure Spices',
    generatedDescription: 'Grown on family farms using age-old regenerative farming practices, this pure golden turmeric powder is harvested, sundried, and stone-ground to preserve its essential oils and potent curcumin content. Free from artificial colors, fillers, preservatives, or chemical processing.',
    generatedFeatures: [
      'High Natural Curcumin: Rich golden hue with intense natural aroma and antioxidant potency',
      'Single-Farm Origin: Sourced directly from local cultivators with complete traceability',
      'Zero Preservatives or Additives: 100% pure dried turmeric root ground under hygienic conditions',
    ],
    generatedKeywords: [
      'pure turmeric powder',
      'natural haldi',
      'high curcumin turmeric',
      'farm fresh spices',
      'authentic indian turmeric 500g',
    ],
    missingInformation: [
      'FSSAI registration number and exact packaging expiry date are recommended.',
    ],
    status: 'draft' as const,
  },
];

export const seedDatabase = async () => {
  await connectDB();
  console.log('[Seed] Seeding sample seller and products...');

  let testSeller = await User.findOne({ email: 'seller@marketmitra.com' });
  if (!testSeller) {
    testSeller = await User.create({
      name: 'Ramesh Patil',
      email: 'seller@marketmitra.com',
      password: 'password123',
      businessName: 'Patil Rural Arts & Handlooms',
      phone: '+91 98765 43210',
    });
    console.log('[Seed] Created default demo seller: seller@marketmitra.com / password123');
  }

  // Clear existing seeded products for this seller
  await Product.deleteMany({ sellerId: testSeller._id });

  for (const item of sampleProducts) {
    await Product.create({
      ...item,
      sellerId: testSeller._id,
    });
  }

  console.log(`[Seed] Seeded ${sampleProducts.length} sample multilingual products successfully.`);
  await disconnectDB();
};

if (process.argv[1]?.endsWith('seedData.ts') || process.argv[1]?.endsWith('seedData.js')) {
  seedDatabase().then(() => process.exit(0));
}
