import { StoreCategory, StoreProduct } from './saas.models';

export interface PanjabiSizeGuideRow {
  size: string;
  chest: string;
  length: string;
  sleeve: string;
}

export const PANJABI_HERO_SLIDES = [
  {
    url: 'https://panjabi.borbila.net/wp-content/uploads/2026/11/ChatGPT-Image-Nov-25-2026-02_45_29-AM.png',
    alt: 'Crafted for Every Celebration — Festive Eid Panjabi Collection',
  },
  {
    url: 'https://panjabi.borbila.net/wp-content/uploads/2026/11/ChatGPT-Image-Nov-25-2026-02_44_29-AM-1-1.png',
    alt: 'New Collection Premium Panjabi — Traditional Style Modern Elegance',
  },
];

export const PANJABI_SIZE_GUIDE: PanjabiSizeGuideRow[] = [
  { size: 'S', chest: '40', length: '41', sleeve: '24' },
  { size: 'M', chest: '42', length: '42', sleeve: '24.5' },
  { size: 'L', chest: '44', length: '43', sleeve: '25' },
  { size: 'XL', chest: '46', length: '44', sleeve: '25.5' },
  { size: 'XXL', chest: '48', length: '45', sleeve: '26' },
];

export const PANJABI_FEATURED_IDS: string[] = [
  "pj_6744",
  "pj_6738",
  "pj_6732",
  "pj_6726",
  "pj_6720",
  "pj_6702"
];

export const PANJABI_DEMO_CATEGORIES: StoreCategory[] = [
  {
    "id": "pj_cat_panjabi",
    "tenantId": "panjabi_demo",
    "ownerUid": "demo",
    "name": "Panjabi",
    "slug": "panjabi",
    "imageUrl": "https://panjabi.borbila.net/wp-content/uploads/2026/11/panjabi-exclusive-collection-10.jpg",
    "priority": 1,
    "active": true
  },
  {
    "id": "pj_cat_embroidered_panjabi",
    "tenantId": "panjabi_demo",
    "ownerUid": "demo",
    "name": "Embroidered Panjabi",
    "slug": "embroidered-panjabi",
    "imageUrl": "https://panjabi.borbila.net/wp-content/uploads/2026/11/panjabi-exclusive-collection-10.jpg",
    "priority": 2,
    "active": true
  },
  {
    "id": "pj_cat_semi_formal_panjabi",
    "tenantId": "panjabi_demo",
    "ownerUid": "demo",
    "name": "Semi-Formal Panjabi",
    "slug": "semi-formal-panjabi",
    "imageUrl": "https://panjabi.borbila.net/wp-content/uploads/2026/11/panjabi-exclusive-collection-8.jpg",
    "priority": 3,
    "active": true
  },
  {
    "id": "pj_cat_formal_panjabi",
    "tenantId": "panjabi_demo",
    "ownerUid": "demo",
    "name": "Formal Panjabi",
    "slug": "formal-panjabi",
    "imageUrl": "https://panjabi.borbila.net/wp-content/uploads/2026/11/panjabi-exclusive-collection-10.jpg",
    "priority": 4,
    "active": true
  },
  {
    "id": "pj_cat_casual_solid_panjabi",
    "tenantId": "panjabi_demo",
    "ownerUid": "demo",
    "name": "Casual & Solid Panjabi",
    "slug": "casual-solid-panjabi",
    "imageUrl": "https://panjabi.borbila.net/wp-content/uploads/2026/11/panjabi-exclusive-collection-1.jpg",
    "priority": 5,
    "active": true
  },
  {
    "id": "pj_cat_printed_panjabi",
    "tenantId": "panjabi_demo",
    "ownerUid": "demo",
    "name": "Printed Panjabi",
    "slug": "printed-panjabi",
    "imageUrl": "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC09886_e2873634-e4c6-4eb7-bb4e-7be4b52a39ec.jpg",
    "priority": 6,
    "active": true
  }
];

export const PANJABI_DEMO_PRODUCTS: StoreProduct[] = [
  {
    "id": "pj_6750",
    "tenantId": "panjabi_demo",
    "ownerUid": "demo",
    "status": "ACTIVE",
    "name": "Grand Embroidered Celebration Panjabi – Emerald Bottle Green",
    "slug": "grand-embroidered-celebration-panjabi-emerald-bottle-green",
    "categoryId": "pj_cat_embroidered_panjabi",
    "categoryName": "Embroidered Panjabi",
    "sku": "PJ-6750",
    "regularPrice": 4195,
    "salePrice": 4195,
    "purchaseCost": 2601,
    "stockQty": 24,
    "desktopImage": "https://panjabi.borbila.net/wp-content/uploads/2026/11/panjabi-exclusive-collection-10.jpg",
    "galleryImages": [
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/panjabi-exclusive-collection-10.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/panjabi-exclusive-collection-9.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/panjabi-exclusive-collection-3.jpg"
    ],
    "description": "Product Overview\n\nThe Grand Embroidered Celebration Panjabi – Emerald Bottle Green embodies the perfect balance of traditional South Asian heritage and contemporary menswear sophistication. Meticulously designed for festive gatherings, Eid prayers, wedding celebrations, and special evenings, this panjabi offers a sharp, distinguished appearance without sacrificing personal comfort. The rich Emerald Bottle Green tone exudes masculine refinement, complemented by clean tailoring lines and tasteful craftsmanship that make it a standout centerpiece in any ethnic wardrobe.\n\nFabric & Craftsmanship\n\nTailored from Exquisite Pre-Shrunk Cotton Blend with Intricate Placket Work, this garment is chosen specifically for the sub-continental climate. It ensures natural air permeability, thermal comfort, and a subtle textured sheen that catches ambient light gracefully. The fabric is pre-washed and treated to minimize shrinkage, color fading, or fiber pilling, ensuring that the silhouette retains its crisp showroom form even after repeated wears and washes.\n\nSignature Design Details\n\n• Neckline: Structured mandarin band collar reinforced with shape-retaining interlining for a crisp, dignified posture.\n\n• Placket Styling: Elegant front placket accentuated with intricate artisan needlework and matching designer buttons.\n\n• Sleeve Finishing: Full-length tailored sleeves finished with matching embroidered cuffs that allow formal wrist display or easy rolling.\n\n• Silhouette & Fit: Comfortable regular fit cut that accommodates effortless movement, kneeling during prayers, and social dining.\n\n• Pockets: Deep dual side welt pockets reinforced at stress points to securely hold smartphones, wallets, and car keys.\n\nStyling & Pairing Suggestions\n\nFor high-profile ceremonies, weddings, or Eid morning prayers, pair this Emerald Bottle Green panjabi with crisp white, cream, or off-white cotton churidar or tailored pajama trousers. For semi-formal banquets or casual family dinners, it pairs effortlessly with slim-cut beige chinos or dark denim. Complete the ensemble with handcrafted leather nagras, traditional kolhapuris, or slip-on leather loafers for a polished gentleman’s look.\n\nGarment Care Instructions\n\nTo preserve embroidery brilliance and fabric luster, dry cleaning is recommended for best results. If hand-washing at home, use cool water with mild liquid detergent. Do not bleach or wring aggressively. Drip dry in shade and iron inside out on a medium heat setting.\n\nCategories: Panjabi, Formal Panjabi, Embroidered Panjabi | Size Options: S, M, L, XL, XXL | Authentic Panjabi Brand Guarantee",
    "tags": [
      "embroidered-panjabi",
      "formal-panjabi",
      "panjabi",
      "color:Emerald Bottle Green",
      "Eid Collection",
      "Emerald Bottle Green",
      "Festive Wear",
      "Men's Panjabi",
      "Panjabi"
    ],
    "variants": [
      {
        "sku": "PJ-6750-S",
        "size": "S",
        "color": "Emerald Bottle Green",
        "price": 4195,
        "stock": 8
      },
      {
        "sku": "PJ-6750-M",
        "size": "M",
        "color": "Emerald Bottle Green",
        "price": 4195,
        "stock": 8
      },
      {
        "sku": "PJ-6750-L",
        "size": "L",
        "color": "Emerald Bottle Green",
        "price": 4195,
        "stock": 8
      },
      {
        "sku": "PJ-6750-XL",
        "size": "XL",
        "color": "Emerald Bottle Green",
        "price": 4195,
        "stock": 8
      },
      {
        "sku": "PJ-6750-XXL",
        "size": "XXL",
        "color": "Emerald Bottle Green",
        "price": 4195,
        "stock": 8
      }
    ]
  },
  {
    "id": "pj_6744",
    "tenantId": "panjabi_demo",
    "ownerUid": "demo",
    "status": "ACTIVE",
    "name": "Luxury Zari Embroidered Formal Panjabi – Deep Teal Green",
    "slug": "luxury-zari-embroidered-formal-panjabi-deep-teal-green",
    "categoryId": "pj_cat_embroidered_panjabi",
    "categoryName": "Embroidered Panjabi",
    "sku": "PJ-6744",
    "regularPrice": 4595,
    "salePrice": 3995,
    "purchaseCost": 2477,
    "stockQty": 24,
    "desktopImage": "https://panjabi.borbila.net/wp-content/uploads/2026/11/panjabi-exclusive-collection-9.jpg",
    "galleryImages": [
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/panjabi-exclusive-collection-9.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/panjabi-exclusive-collection-10.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/panjabi-exclusive-collection-4.jpg"
    ],
    "description": "Product Overview\n\nThe Luxury Zari Embroidered Formal Panjabi – Deep Teal Green embodies the perfect balance of traditional South Asian heritage and contemporary menswear sophistication. Meticulously designed for festive gatherings, Eid prayers, wedding celebrations, and special evenings, this panjabi offers a sharp, distinguished appearance without sacrificing personal comfort. The rich Deep Teal Green tone exudes masculine refinement, complemented by clean tailoring lines and tasteful craftsmanship that make it a standout centerpiece in any ethnic wardrobe.\n\nSpecial Promotional Offer: Enjoy an exclusive festive discount on this signature panjabi. Available for a limited time while stocks last.\n\nFabric & Craftsmanship\n\nTailored from Silk-Cotton Jacquard with Gold Metallic Embroidery, this garment is chosen specifically for the sub-continental climate. It ensures natural air permeability, thermal comfort, and a subtle textured sheen that catches ambient light gracefully. The fabric is pre-washed and treated to minimize shrinkage, color fading, or fiber pilling, ensuring that the silhouette retains its crisp showroom form even after repeated wears and washes.\n\nSignature Design Details\n\n• Neckline: Structured mandarin band collar reinforced with shape-retaining interlining for a crisp, dignified posture.\n\n• Placket Styling: Elegant front placket accentuated with intricate artisan needlework and matching designer buttons.\n\n• Sleeve Finishing: Full-length tailored sleeves finished with matching embroidered cuffs that allow formal wrist display or easy rolling.\n\n• Silhouette & Fit: Comfortable regular fit cut that accommodates effortless movement, kneeling during prayers, and social dining.\n\n• Pockets: Deep dual side welt pockets reinforced at stress points to securely hold smartphones, wallets, and car keys.\n\nStyling & Pairing Suggestions\n\nFor high-profile ceremonies, weddings, or Eid morning prayers, pair this Deep Teal Green panjabi with crisp white, cream, or off-white cotton churidar or tailored pajama trousers. For semi-formal banquets or casual family dinners, it pairs effortlessly with slim-cut beige chinos or dark denim. Complete the ensemble with handcrafted leather nagras, traditional kolhapuris, or slip-on leather loafers for a polished gentleman’s look.\n\nGarment Care Instructions\n\nTo preserve embroidery brilliance and fabric luster, dry cleaning is recommended for best results. If hand-washing at home, use cool water with mild liquid detergent. Do not bleach or wring aggressively. Drip dry in shade and iron inside out on a medium heat setting.\n\nCategories: Panjabi, Formal Panjabi, Embroidered Panjabi | Size Options: S, M, L, XL, XXL | Authentic Panjabi Brand Guarantee",
    "tags": [
      "embroidered-panjabi",
      "formal-panjabi",
      "panjabi",
      "featured",
      "color:Deep Teal Green",
      "Deep Teal Green",
      "Eid Collection",
      "Festive Wear",
      "Men's Panjabi",
      "Panjabi"
    ],
    "variants": [
      {
        "sku": "PJ-6744-S",
        "size": "S",
        "color": "Deep Teal Green",
        "price": 3995,
        "stock": 8
      },
      {
        "sku": "PJ-6744-M",
        "size": "M",
        "color": "Deep Teal Green",
        "price": 3995,
        "stock": 8
      },
      {
        "sku": "PJ-6744-L",
        "size": "L",
        "color": "Deep Teal Green",
        "price": 3995,
        "stock": 8
      },
      {
        "sku": "PJ-6744-XL",
        "size": "XL",
        "color": "Deep Teal Green",
        "price": 3995,
        "stock": 8
      },
      {
        "sku": "PJ-6744-XXL",
        "size": "XXL",
        "color": "Deep Teal Green",
        "price": 3995,
        "stock": 8
      }
    ]
  },
  {
    "id": "pj_6738",
    "tenantId": "panjabi_demo",
    "ownerUid": "demo",
    "status": "ACTIVE",
    "name": "Traditional Embroidered Regular Fit Panjabi – Olive Khaki",
    "slug": "traditional-embroidered-regular-fit-panjabi-olive-khaki",
    "categoryId": "pj_cat_embroidered_panjabi",
    "categoryName": "Embroidered Panjabi",
    "sku": "PJ-6738",
    "regularPrice": 3195,
    "salePrice": 2750,
    "purchaseCost": 1705,
    "stockQty": 24,
    "desktopImage": "https://panjabi.borbila.net/wp-content/uploads/2026/11/panjabi-exclusive-collection-8.jpg",
    "galleryImages": [
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/panjabi-exclusive-collection-8.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/panjabi-exclusive-collection-5.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/panjabi-exclusive-collection-3.jpg"
    ],
    "description": "Product Overview\n\nThe Traditional Embroidered Regular Fit Panjabi – Olive Khaki embodies the perfect balance of traditional South Asian heritage and contemporary menswear sophistication. Meticulously designed for festive gatherings, Eid prayers, wedding celebrations, and special evenings, this panjabi offers a sharp, distinguished appearance without sacrificing personal comfort. The rich Olive Khaki tone exudes masculine refinement, complemented by clean tailoring lines and tasteful craftsmanship that make it a standout centerpiece in any ethnic wardrobe.\n\nSpecial Promotional Offer: Enjoy an exclusive festive discount on this signature panjabi. Available for a limited time while stocks last.\n\nFabric & Craftsmanship\n\nTailored from 100% Breathable Soft Handloom-Texture Cotton, this garment is chosen specifically for the sub-continental climate. It ensures natural air permeability, thermal comfort, and a subtle textured sheen that catches ambient light gracefully. The fabric is pre-washed and treated to minimize shrinkage, color fading, or fiber pilling, ensuring that the silhouette retains its crisp showroom form even after repeated wears and washes.\n\nSignature Design Details\n\n• Neckline: Structured mandarin band collar reinforced with shape-retaining interlining for a crisp, dignified posture.\n\n• Placket Styling: Elegant front placket accentuated with intricate artisan needlework and matching designer buttons.\n\n• Sleeve Finishing: Full-length tailored sleeves finished with matching embroidered cuffs that allow formal wrist display or easy rolling.\n\n• Silhouette & Fit: Comfortable regular fit cut that accommodates effortless movement, kneeling during prayers, and social dining.\n\n• Pockets: Deep dual side welt pockets reinforced at stress points to securely hold smartphones, wallets, and car keys.\n\nStyling & Pairing Suggestions\n\nFor high-profile ceremonies, weddings, or Eid morning prayers, pair this Olive Khaki panjabi with crisp white, cream, or off-white cotton churidar or tailored pajama trousers. For semi-formal banquets or casual family dinners, it pairs effortlessly with slim-cut beige chinos or dark denim. Complete the ensemble with handcrafted leather nagras, traditional kolhapuris, or slip-on leather loafers for a polished gentleman’s look.\n\nGarment Care Instructions\n\nTo preserve embroidery brilliance and fabric luster, dry cleaning is recommended for best results. If hand-washing at home, use cool water with mild liquid detergent. Do not bleach or wring aggressively. Drip dry in shade and iron inside out on a medium heat setting.\n\nCategories: Panjabi, Semi-Formal Panjabi, Embroidered Panjabi | Size Options: S, M, L, XL, XXL | Authentic Panjabi Brand Guarantee",
    "tags": [
      "embroidered-panjabi",
      "panjabi",
      "semi-formal-panjabi",
      "featured",
      "color:Olive Khaki",
      "Eid Collection",
      "Festive Wear",
      "Men's Panjabi",
      "Olive Khaki",
      "Panjabi"
    ],
    "variants": [
      {
        "sku": "PJ-6738-S",
        "size": "S",
        "color": "Olive Khaki",
        "price": 2750,
        "stock": 8
      },
      {
        "sku": "PJ-6738-M",
        "size": "M",
        "color": "Olive Khaki",
        "price": 2750,
        "stock": 8
      },
      {
        "sku": "PJ-6738-L",
        "size": "L",
        "color": "Olive Khaki",
        "price": 2750,
        "stock": 8
      },
      {
        "sku": "PJ-6738-XL",
        "size": "XL",
        "color": "Olive Khaki",
        "price": 2750,
        "stock": 8
      },
      {
        "sku": "PJ-6738-XXL",
        "size": "XXL",
        "color": "Olive Khaki",
        "price": 2750,
        "stock": 8
      }
    ]
  },
  {
    "id": "pj_6732",
    "tenantId": "panjabi_demo",
    "ownerUid": "demo",
    "status": "ACTIVE",
    "name": "Regal Embroidered Festive Panjabi – Dark Sapphire Navy",
    "slug": "regal-embroidered-festive-panjabi-dark-sapphire-navy",
    "categoryId": "pj_cat_embroidered_panjabi",
    "categoryName": "Embroidered Panjabi",
    "sku": "PJ-6732",
    "regularPrice": 3995,
    "salePrice": 3995,
    "purchaseCost": 2477,
    "stockQty": 24,
    "desktopImage": "https://panjabi.borbila.net/wp-content/uploads/2026/11/panjabi-exclusive-collection-7.jpg",
    "galleryImages": [
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/panjabi-exclusive-collection-7.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/panjabi-exclusive-collection-6.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/panjabi-exclusive-collection-2.jpg"
    ],
    "description": "Product Overview\n\nThe Regal Embroidered Festive Panjabi – Dark Sapphire Navy embodies the perfect balance of traditional South Asian heritage and contemporary menswear sophistication. Meticulously designed for festive gatherings, Eid prayers, wedding celebrations, and special evenings, this panjabi offers a sharp, distinguished appearance without sacrificing personal comfort. The rich Dark Sapphire Navy tone exudes masculine refinement, complemented by clean tailoring lines and tasteful craftsmanship that make it a standout centerpiece in any ethnic wardrobe.\n\nFabric & Craftsmanship\n\nTailored from Luxury Combed Cotton-Rich Blend with Antique Gold Zari, this garment is chosen specifically for the sub-continental climate. It ensures natural air permeability, thermal comfort, and a subtle textured sheen that catches ambient light gracefully. The fabric is pre-washed and treated to minimize shrinkage, color fading, or fiber pilling, ensuring that the silhouette retains its crisp showroom form even after repeated wears and washes.\n\nSignature Design Details\n\n• Neckline: Structured mandarin band collar reinforced with shape-retaining interlining for a crisp, dignified posture.\n\n• Placket Styling: Elegant front placket accentuated with intricate artisan needlework and matching designer buttons.\n\n• Sleeve Finishing: Full-length tailored sleeves finished with matching embroidered cuffs that allow formal wrist display or easy rolling.\n\n• Silhouette & Fit: Comfortable regular fit cut that accommodates effortless movement, kneeling during prayers, and social dining.\n\n• Pockets: Deep dual side welt pockets reinforced at stress points to securely hold smartphones, wallets, and car keys.\n\nStyling & Pairing Suggestions\n\nFor high-profile ceremonies, weddings, or Eid morning prayers, pair this Dark Sapphire Navy panjabi with crisp white, cream, or off-white cotton churidar or tailored pajama trousers. For semi-formal banquets or casual family dinners, it pairs effortlessly with slim-cut beige chinos or dark denim. Complete the ensemble with handcrafted leather nagras, traditional kolhapuris, or slip-on leather loafers for a polished gentleman’s look.\n\nGarment Care Instructions\n\nTo preserve embroidery brilliance and fabric luster, dry cleaning is recommended for best results. If hand-washing at home, use cool water with mild liquid detergent. Do not bleach or wring aggressively. Drip dry in shade and iron inside out on a medium heat setting.\n\nCategories: Panjabi, Formal Panjabi, Embroidered Panjabi | Size Options: S, M, L, XL, XXL | Authentic Panjabi Brand Guarantee",
    "tags": [
      "embroidered-panjabi",
      "formal-panjabi",
      "panjabi",
      "semi-formal-panjabi",
      "featured",
      "color:Dark Sapphire Navy",
      "Dark Sapphire Navy",
      "Eid Collection",
      "Festive Wear",
      "Men's Panjabi",
      "Panjabi"
    ],
    "variants": [
      {
        "sku": "PJ-6732-S",
        "size": "S",
        "color": "Dark Sapphire Navy",
        "price": 3995,
        "stock": 8
      },
      {
        "sku": "PJ-6732-M",
        "size": "M",
        "color": "Dark Sapphire Navy",
        "price": 3995,
        "stock": 8
      },
      {
        "sku": "PJ-6732-L",
        "size": "L",
        "color": "Dark Sapphire Navy",
        "price": 3995,
        "stock": 8
      },
      {
        "sku": "PJ-6732-XL",
        "size": "XL",
        "color": "Dark Sapphire Navy",
        "price": 3995,
        "stock": 8
      },
      {
        "sku": "PJ-6732-XXL",
        "size": "XXL",
        "color": "Dark Sapphire Navy",
        "price": 3995,
        "stock": 8
      }
    ]
  },
  {
    "id": "pj_6726",
    "tenantId": "panjabi_demo",
    "ownerUid": "demo",
    "status": "ACTIVE",
    "name": "Festive Embroidered Ethnic Panjabi – Midnight Blue",
    "slug": "festive-embroidered-ethnic-panjabi-midnight-blue",
    "categoryId": "pj_cat_embroidered_panjabi",
    "categoryName": "Embroidered Panjabi",
    "sku": "PJ-6726",
    "regularPrice": 3695,
    "salePrice": 3195,
    "purchaseCost": 1981,
    "stockQty": 24,
    "desktopImage": "https://panjabi.borbila.net/wp-content/uploads/2026/11/panjabi-exclusive-collection-6.jpg",
    "galleryImages": [
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/panjabi-exclusive-collection-6.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/panjabi-exclusive-collection-2.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/panjabi-exclusive-collection-7.jpg"
    ],
    "description": "Product Overview\n\nThe Festive Embroidered Ethnic Panjabi – Midnight Blue embodies the perfect balance of traditional South Asian heritage and contemporary menswear sophistication. Meticulously designed for festive gatherings, Eid prayers, wedding celebrations, and special evenings, this panjabi offers a sharp, distinguished appearance without sacrificing personal comfort. The rich Midnight Blue tone exudes masculine refinement, complemented by clean tailoring lines and tasteful craftsmanship that make it a standout centerpiece in any ethnic wardrobe.\n\nSpecial Promotional Offer: Enjoy an exclusive festive discount on this signature panjabi. Available for a limited time while stocks last.\n\nFabric & Craftsmanship\n\nTailored from Fine Sheen Cotton Blend with Resham Floral Embroidery, this garment is chosen specifically for the sub-continental climate. It ensures natural air permeability, thermal comfort, and a subtle textured sheen that catches ambient light gracefully. The fabric is pre-washed and treated to minimize shrinkage, color fading, or fiber pilling, ensuring that the silhouette retains its crisp showroom form even after repeated wears and washes.\n\nSignature Design Details\n\n• Neckline: Structured mandarin band collar reinforced with shape-retaining interlining for a crisp, dignified posture.\n\n• Placket Styling: Elegant front placket accentuated with intricate artisan needlework and matching designer buttons.\n\n• Sleeve Finishing: Full-length tailored sleeves finished with matching embroidered cuffs that allow formal wrist display or easy rolling.\n\n• Silhouette & Fit: Comfortable regular fit cut that accommodates effortless movement, kneeling during prayers, and social dining.\n\n• Pockets: Deep dual side welt pockets reinforced at stress points to securely hold smartphones, wallets, and car keys.\n\nStyling & Pairing Suggestions\n\nFor high-profile ceremonies, weddings, or Eid morning prayers, pair this Midnight Blue panjabi with crisp white, cream, or off-white cotton churidar or tailored pajama trousers. For semi-formal banquets or casual family dinners, it pairs effortlessly with slim-cut beige chinos or dark denim. Complete the ensemble with handcrafted leather nagras, traditional kolhapuris, or slip-on leather loafers for a polished gentleman’s look.\n\nGarment Care Instructions\n\nTo preserve embroidery brilliance and fabric luster, dry cleaning is recommended for best results. If hand-washing at home, use cool water with mild liquid detergent. Do not bleach or wring aggressively. Drip dry in shade and iron inside out on a medium heat setting.\n\nCategories: Panjabi, Semi-Formal Panjabi, Embroidered Panjabi | Size Options: S, M, L, XL, XXL | Authentic Panjabi Brand Guarantee",
    "tags": [
      "embroidered-panjabi",
      "panjabi",
      "semi-formal-panjabi",
      "featured",
      "color:Midnight Blue",
      "Eid Collection",
      "Festive Wear",
      "Men's Panjabi",
      "MIDNIGHT BLUE",
      "Panjabi"
    ],
    "variants": [
      {
        "sku": "PJ-6726-S",
        "size": "S",
        "color": "Midnight Blue",
        "price": 3195,
        "stock": 8
      },
      {
        "sku": "PJ-6726-M",
        "size": "M",
        "color": "Midnight Blue",
        "price": 3195,
        "stock": 8
      },
      {
        "sku": "PJ-6726-L",
        "size": "L",
        "color": "Midnight Blue",
        "price": 3195,
        "stock": 8
      },
      {
        "sku": "PJ-6726-XL",
        "size": "XL",
        "color": "Midnight Blue",
        "price": 3195,
        "stock": 8
      },
      {
        "sku": "PJ-6726-XXL",
        "size": "XXL",
        "color": "Midnight Blue",
        "price": 3195,
        "stock": 8
      }
    ]
  },
  {
    "id": "pj_6720",
    "tenantId": "panjabi_demo",
    "ownerUid": "demo",
    "status": "ACTIVE",
    "name": "Premium Embroidered Classic Panjabi – Olive Moss Green",
    "slug": "premium-embroidered-classic-panjabi-olive-moss-green",
    "categoryId": "pj_cat_embroidered_panjabi",
    "categoryName": "Embroidered Panjabi",
    "sku": "PJ-6720",
    "regularPrice": 3295,
    "salePrice": 3295,
    "purchaseCost": 2043,
    "stockQty": 24,
    "desktopImage": "https://panjabi.borbila.net/wp-content/uploads/2026/11/panjabi-exclusive-collection-5.jpg",
    "galleryImages": [
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/panjabi-exclusive-collection-5.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/panjabi-exclusive-collection-8.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/panjabi-exclusive-collection-4.jpg"
    ],
    "description": "Product Overview\n\nThe Premium Embroidered Classic Panjabi – Olive Moss Green embodies the perfect balance of traditional South Asian heritage and contemporary menswear sophistication. Meticulously designed for festive gatherings, Eid prayers, wedding celebrations, and special evenings, this panjabi offers a sharp, distinguished appearance without sacrificing personal comfort. The rich Olive Moss Green tone exudes masculine refinement, complemented by clean tailoring lines and tasteful craftsmanship that make it a standout centerpiece in any ethnic wardrobe.\n\nFabric & Craftsmanship\n\nTailored from 100% Pre-Washed Long-Staple Cotton, this garment is chosen specifically for the sub-continental climate. It ensures natural air permeability, thermal comfort, and a subtle textured sheen that catches ambient light gracefully. The fabric is pre-washed and treated to minimize shrinkage, color fading, or fiber pilling, ensuring that the silhouette retains its crisp showroom form even after repeated wears and washes.\n\nSignature Design Details\n\n• Neckline: Structured mandarin band collar reinforced with shape-retaining interlining for a crisp, dignified posture.\n\n• Placket Styling: Elegant front placket accentuated with intricate artisan needlework and matching designer buttons.\n\n• Sleeve Finishing: Full-length tailored sleeves finished with matching embroidered cuffs that allow formal wrist display or easy rolling.\n\n• Silhouette & Fit: Comfortable regular fit cut that accommodates effortless movement, kneeling during prayers, and social dining.\n\n• Pockets: Deep dual side welt pockets reinforced at stress points to securely hold smartphones, wallets, and car keys.\n\nStyling & Pairing Suggestions\n\nFor high-profile ceremonies, weddings, or Eid morning prayers, pair this Olive Moss Green panjabi with crisp white, cream, or off-white cotton churidar or tailored pajama trousers. For semi-formal banquets or casual family dinners, it pairs effortlessly with slim-cut beige chinos or dark denim. Complete the ensemble with handcrafted leather nagras, traditional kolhapuris, or slip-on leather loafers for a polished gentleman’s look.\n\nGarment Care Instructions\n\nTo preserve embroidery brilliance and fabric luster, dry cleaning is recommended for best results. If hand-washing at home, use cool water with mild liquid detergent. Do not bleach or wring aggressively. Drip dry in shade and iron inside out on a medium heat setting.\n\nCategories: Panjabi, Semi-Formal Panjabi, Embroidered Panjabi | Size Options: S, M, L, XL, XXL | Authentic Panjabi Brand Guarantee",
    "tags": [
      "embroidered-panjabi",
      "panjabi",
      "semi-formal-panjabi",
      "featured",
      "color:Olive Moss Green",
      "Eid Collection",
      "Festive Wear",
      "Men's Panjabi",
      "Olive Moss Green",
      "Panjabi"
    ],
    "variants": [
      {
        "sku": "PJ-6720-S",
        "size": "S",
        "color": "Olive Moss Green",
        "price": 3295,
        "stock": 8
      },
      {
        "sku": "PJ-6720-M",
        "size": "M",
        "color": "Olive Moss Green",
        "price": 3295,
        "stock": 8
      },
      {
        "sku": "PJ-6720-L",
        "size": "L",
        "color": "Olive Moss Green",
        "price": 3295,
        "stock": 8
      },
      {
        "sku": "PJ-6720-XL",
        "size": "XL",
        "color": "Olive Moss Green",
        "price": 3295,
        "stock": 8
      },
      {
        "sku": "PJ-6720-XXL",
        "size": "XXL",
        "color": "Olive Moss Green",
        "price": 3295,
        "stock": 8
      }
    ]
  },
  {
    "id": "pj_6714",
    "tenantId": "panjabi_demo",
    "ownerUid": "demo",
    "status": "ACTIVE",
    "name": "Heritage Embroidered Formal Panjabi – Dark Pine Green",
    "slug": "heritage-embroidered-formal-panjabi-dark-pine-green",
    "categoryId": "pj_cat_embroidered_panjabi",
    "categoryName": "Embroidered Panjabi",
    "sku": "PJ-6714",
    "regularPrice": 4295,
    "salePrice": 3750,
    "purchaseCost": 2325,
    "stockQty": 24,
    "desktopImage": "https://panjabi.borbila.net/wp-content/uploads/2026/11/panjabi-exclusive-collection-4.jpg",
    "galleryImages": [
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/panjabi-exclusive-collection-4.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/panjabi-exclusive-collection-3.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/panjabi-exclusive-collection-9.jpg"
    ],
    "description": "Product Overview\n\nThe Heritage Embroidered Formal Panjabi – Dark Pine Green embodies the perfect balance of traditional South Asian heritage and contemporary menswear sophistication. Meticulously designed for festive gatherings, Eid prayers, wedding celebrations, and special evenings, this panjabi offers a sharp, distinguished appearance without sacrificing personal comfort. The rich Dark Pine Green tone exudes masculine refinement, complemented by clean tailoring lines and tasteful craftsmanship that make it a standout centerpiece in any ethnic wardrobe.\n\nSpecial Promotional Offer: Enjoy an exclusive festive discount on this signature panjabi. Available for a limited time while stocks last.\n\nFabric & Craftsmanship\n\nTailored from Premium Cotton-Viscose blend with Zari Needlework, this garment is chosen specifically for the sub-continental climate. It ensures natural air permeability, thermal comfort, and a subtle textured sheen that catches ambient light gracefully. The fabric is pre-washed and treated to minimize shrinkage, color fading, or fiber pilling, ensuring that the silhouette retains its crisp showroom form even after repeated wears and washes.\n\nSignature Design Details\n\n• Neckline: Structured mandarin band collar reinforced with shape-retaining interlining for a crisp, dignified posture.\n\n• Placket Styling: Elegant front placket accentuated with intricate artisan needlework and matching designer buttons.\n\n• Sleeve Finishing: Full-length tailored sleeves finished with matching embroidered cuffs that allow formal wrist display or easy rolling.\n\n• Silhouette & Fit: Comfortable regular fit cut that accommodates effortless movement, kneeling during prayers, and social dining.\n\n• Pockets: Deep dual side welt pockets reinforced at stress points to securely hold smartphones, wallets, and car keys.\n\nStyling & Pairing Suggestions\n\nFor high-profile ceremonies, weddings, or Eid morning prayers, pair this Dark Pine Green panjabi with crisp white, cream, or off-white cotton churidar or tailored pajama trousers. For semi-formal banquets or casual family dinners, it pairs effortlessly with slim-cut beige chinos or dark denim. Complete the ensemble with handcrafted leather nagras, traditional kolhapuris, or slip-on leather loafers for a polished gentleman’s look.\n\nGarment Care Instructions\n\nTo preserve embroidery brilliance and fabric luster, dry cleaning is recommended for best results. If hand-washing at home, use cool water with mild liquid detergent. Do not bleach or wring aggressively. Drip dry in shade and iron inside out on a medium heat setting.\n\nCategories: Panjabi, Formal Panjabi, Embroidered Panjabi | Size Options: S, M, L, XL, XXL | Authentic Panjabi Brand Guarantee",
    "tags": [
      "embroidered-panjabi",
      "formal-panjabi",
      "panjabi",
      "color:Dark Pine Green",
      "Dark Pine Green",
      "Eid Collection",
      "Festive Wear",
      "Men's Panjabi",
      "Panjabi"
    ],
    "variants": [
      {
        "sku": "PJ-6714-S",
        "size": "S",
        "color": "Dark Pine Green",
        "price": 3750,
        "stock": 8
      },
      {
        "sku": "PJ-6714-M",
        "size": "M",
        "color": "Dark Pine Green",
        "price": 3750,
        "stock": 8
      },
      {
        "sku": "PJ-6714-L",
        "size": "L",
        "color": "Dark Pine Green",
        "price": 3750,
        "stock": 8
      },
      {
        "sku": "PJ-6714-XL",
        "size": "XL",
        "color": "Dark Pine Green",
        "price": 3750,
        "stock": 8
      },
      {
        "sku": "PJ-6714-XXL",
        "size": "XXL",
        "color": "Dark Pine Green",
        "price": 3750,
        "stock": 8
      }
    ]
  },
  {
    "id": "pj_6708",
    "tenantId": "panjabi_demo",
    "ownerUid": "demo",
    "status": "ACTIVE",
    "name": "Artisan Embroidered Semi-Formal Panjabi – Deep Forest Green",
    "slug": "artisan-embroidered-semi-formal-panjabi-deep-forest-green",
    "categoryId": "pj_cat_embroidered_panjabi",
    "categoryName": "Embroidered Panjabi",
    "sku": "PJ-6708",
    "regularPrice": 3495,
    "salePrice": 3495,
    "purchaseCost": 2167,
    "stockQty": 24,
    "desktopImage": "https://panjabi.borbila.net/wp-content/uploads/2026/11/panjabi-exclusive-collection-3.jpg",
    "galleryImages": [
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/panjabi-exclusive-collection-3.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/panjabi-exclusive-collection-4.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/panjabi-exclusive-collection-8.jpg"
    ],
    "description": "Product Overview\n\nThe Artisan Embroidered Semi-Formal Panjabi – Deep Forest Green embodies the perfect balance of traditional South Asian heritage and contemporary menswear sophistication. Meticulously designed for festive gatherings, Eid prayers, wedding celebrations, and special evenings, this panjabi offers a sharp, distinguished appearance without sacrificing personal comfort. The rich Deep Forest Green tone exudes masculine refinement, complemented by clean tailoring lines and tasteful craftsmanship that make it a standout centerpiece in any ethnic wardrobe.\n\nFabric & Craftsmanship\n\nTailored from Fine Count Combed Cotton with Silk-Finish Resham Thread, this garment is chosen specifically for the sub-continental climate. It ensures natural air permeability, thermal comfort, and a subtle textured sheen that catches ambient light gracefully. The fabric is pre-washed and treated to minimize shrinkage, color fading, or fiber pilling, ensuring that the silhouette retains its crisp showroom form even after repeated wears and washes.\n\nSignature Design Details\n\n• Neckline: Structured mandarin band collar reinforced with shape-retaining interlining for a crisp, dignified posture.\n\n• Placket Styling: Elegant front placket accentuated with intricate artisan needlework and matching designer buttons.\n\n• Sleeve Finishing: Full-length tailored sleeves finished with matching embroidered cuffs that allow formal wrist display or easy rolling.\n\n• Silhouette & Fit: Comfortable regular fit cut that accommodates effortless movement, kneeling during prayers, and social dining.\n\n• Pockets: Deep dual side welt pockets reinforced at stress points to securely hold smartphones, wallets, and car keys.\n\nStyling & Pairing Suggestions\n\nFor high-profile ceremonies, weddings, or Eid morning prayers, pair this Deep Forest Green panjabi with crisp white, cream, or off-white cotton churidar or tailored pajama trousers. For semi-formal banquets or casual family dinners, it pairs effortlessly with slim-cut beige chinos or dark denim. Complete the ensemble with handcrafted leather nagras, traditional kolhapuris, or slip-on leather loafers for a polished gentleman’s look.\n\nGarment Care Instructions\n\nTo preserve embroidery brilliance and fabric luster, dry cleaning is recommended for best results. If hand-washing at home, use cool water with mild liquid detergent. Do not bleach or wring aggressively. Drip dry in shade and iron inside out on a medium heat setting.\n\nCategories: Panjabi, Semi-Formal Panjabi, Embroidered Panjabi | Size Options: S, M, L, XL, XXL | Authentic Panjabi Brand Guarantee",
    "tags": [
      "embroidered-panjabi",
      "panjabi",
      "semi-formal-panjabi",
      "color:Deep Forest Green",
      "Deep Forest Green",
      "Eid Collection",
      "Festive Wear",
      "Men's Panjabi",
      "Panjabi"
    ],
    "variants": [
      {
        "sku": "PJ-6708-S",
        "size": "S",
        "color": "Deep Forest Green",
        "price": 3495,
        "stock": 8
      },
      {
        "sku": "PJ-6708-M",
        "size": "M",
        "color": "Deep Forest Green",
        "price": 3495,
        "stock": 8
      },
      {
        "sku": "PJ-6708-L",
        "size": "L",
        "color": "Deep Forest Green",
        "price": 3495,
        "stock": 8
      },
      {
        "sku": "PJ-6708-XL",
        "size": "XL",
        "color": "Deep Forest Green",
        "price": 3495,
        "stock": 8
      },
      {
        "sku": "PJ-6708-XXL",
        "size": "XXL",
        "color": "Deep Forest Green",
        "price": 3495,
        "stock": 8
      }
    ]
  },
  {
    "id": "pj_6702",
    "tenantId": "panjabi_demo",
    "ownerUid": "demo",
    "status": "ACTIVE",
    "name": "Exclusive Embroidered Festive Panjabi – Royal Navy Blue",
    "slug": "exclusive-embroidered-festive-panjabi-royal-navy-blue",
    "categoryId": "pj_cat_embroidered_panjabi",
    "categoryName": "Embroidered Panjabi",
    "sku": "PJ-6702",
    "regularPrice": 3895,
    "salePrice": 3395,
    "purchaseCost": 2105,
    "stockQty": 24,
    "desktopImage": "https://panjabi.borbila.net/wp-content/uploads/2026/11/panjabi-exclusive-collection-2.jpg",
    "galleryImages": [
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/panjabi-exclusive-collection-2.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/panjabi-exclusive-collection-6.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/panjabi-exclusive-collection-7.jpg"
    ],
    "description": "Product Overview\n\nThe Exclusive Embroidered Festive Panjabi – Royal Navy Blue embodies the perfect balance of traditional South Asian heritage and contemporary menswear sophistication. Meticulously designed for festive gatherings, Eid prayers, wedding celebrations, and special evenings, this panjabi offers a sharp, distinguished appearance without sacrificing personal comfort. The rich Royal Navy Blue tone exudes masculine refinement, complemented by clean tailoring lines and tasteful craftsmanship that make it a standout centerpiece in any ethnic wardrobe.\n\nSpecial Promotional Offer: Enjoy an exclusive festive discount on this signature panjabi. Available for a limited time while stocks last.\n\nFabric & Craftsmanship\n\nTailored from 65% Premium Cotton, 35% Silk-Touch Polyester blend, this garment is chosen specifically for the sub-continental climate. It ensures natural air permeability, thermal comfort, and a subtle textured sheen that catches ambient light gracefully. The fabric is pre-washed and treated to minimize shrinkage, color fading, or fiber pilling, ensuring that the silhouette retains its crisp showroom form even after repeated wears and washes.\n\nSignature Design Details\n\n• Neckline: Structured mandarin band collar reinforced with shape-retaining interlining for a crisp, dignified posture.\n\n• Placket Styling: Elegant front placket accentuated with intricate artisan needlework and matching designer buttons.\n\n• Sleeve Finishing: Full-length tailored sleeves finished with matching embroidered cuffs that allow formal wrist display or easy rolling.\n\n• Silhouette & Fit: Comfortable regular fit cut that accommodates effortless movement, kneeling during prayers, and social dining.\n\n• Pockets: Deep dual side welt pockets reinforced at stress points to securely hold smartphones, wallets, and car keys.\n\nStyling & Pairing Suggestions\n\nFor high-profile ceremonies, weddings, or Eid morning prayers, pair this Royal Navy Blue panjabi with crisp white, cream, or off-white cotton churidar or tailored pajama trousers. For semi-formal banquets or casual family dinners, it pairs effortlessly with slim-cut beige chinos or dark denim. Complete the ensemble with handcrafted leather nagras, traditional kolhapuris, or slip-on leather loafers for a polished gentleman’s look.\n\nGarment Care Instructions\n\nTo preserve embroidery brilliance and fabric luster, dry cleaning is recommended for best results. If hand-washing at home, use cool water with mild liquid detergent. Do not bleach or wring aggressively. Drip dry in shade and iron inside out on a medium heat setting.\n\nCategories: Panjabi, Formal Panjabi, Embroidered Panjabi | Size Options: S, M, L, XL, XXL | Authentic Panjabi Brand Guarantee",
    "tags": [
      "embroidered-panjabi",
      "formal-panjabi",
      "panjabi",
      "featured",
      "color:Royal Navy Blue",
      "Eid Collection",
      "Festive Wear",
      "Men's Panjabi",
      "Panjabi",
      "Royal Navy Blue"
    ],
    "variants": [
      {
        "sku": "PJ-6702-S",
        "size": "S",
        "color": "Royal Navy Blue",
        "price": 3395,
        "stock": 8
      },
      {
        "sku": "PJ-6702-M",
        "size": "M",
        "color": "Royal Navy Blue",
        "price": 3395,
        "stock": 8
      },
      {
        "sku": "PJ-6702-L",
        "size": "L",
        "color": "Royal Navy Blue",
        "price": 3395,
        "stock": 8
      },
      {
        "sku": "PJ-6702-XL",
        "size": "XL",
        "color": "Royal Navy Blue",
        "price": 3395,
        "stock": 8
      },
      {
        "sku": "PJ-6702-XXL",
        "size": "XXL",
        "color": "Royal Navy Blue",
        "price": 3395,
        "stock": 8
      }
    ]
  },
  {
    "id": "pj_6696",
    "tenantId": "panjabi_demo",
    "ownerUid": "demo",
    "status": "ACTIVE",
    "name": "Regular Fit Textured Self-Weave Panjabi – Muted Coffee Brown",
    "slug": "regular-fit-textured-self-weave-panjabi-muted-coffee-brown",
    "categoryId": "pj_cat_casual_solid_panjabi",
    "categoryName": "Casual & Solid Panjabi",
    "sku": "PJ-6696",
    "regularPrice": 2495,
    "salePrice": 2150,
    "purchaseCost": 1333,
    "stockQty": 24,
    "desktopImage": "https://panjabi.borbila.net/wp-content/uploads/2026/11/panjabi-exclusive-collection-1.jpg",
    "galleryImages": [
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/panjabi-exclusive-collection-1.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/panjabi-exclusive-collection-2.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/panjabi-exclusive-collection-3.jpg"
    ],
    "description": "Product Overview\n\nThe Regular Fit Textured Self-Weave Panjabi – Muted Coffee Brown embodies the perfect balance of traditional South Asian heritage and contemporary menswear sophistication. Meticulously designed for festive gatherings, Eid prayers, wedding celebrations, and special evenings, this panjabi offers a sharp, distinguished appearance without sacrificing personal comfort. The rich Muted Coffee Brown tone exudes masculine refinement, complemented by clean tailoring lines and tasteful craftsmanship that make it a standout centerpiece in any ethnic wardrobe.\n\nSpecial Promotional Offer: Enjoy an exclusive festive discount on this signature panjabi. Available for a limited time while stocks last.\n\nFabric & Craftsmanship\n\nTailored from 100% Breathable Combed Cotton with Self Jacquard Weave, this garment is chosen specifically for the sub-continental climate. It ensures natural air permeability, thermal comfort, and a subtle textured sheen that catches ambient light gracefully. The fabric is pre-washed and treated to minimize shrinkage, color fading, or fiber pilling, ensuring that the silhouette retains its crisp showroom form even after repeated wears and washes.\n\nSignature Design Details\n\n• Neckline: Structured mandarin band collar reinforced with shape-retaining interlining for a crisp, dignified posture.\n\n• Placket Styling: Elegant front placket accentuated with intricate artisan needlework and matching designer buttons.\n\n• Sleeve Finishing: Full-length tailored sleeves finished with matching embroidered cuffs that allow formal wrist display or easy rolling.\n\n• Silhouette & Fit: Comfortable regular fit cut that accommodates effortless movement, kneeling during prayers, and social dining.\n\n• Pockets: Deep dual side welt pockets reinforced at stress points to securely hold smartphones, wallets, and car keys.\n\nStyling & Pairing Suggestions\n\nFor high-profile ceremonies, weddings, or Eid morning prayers, pair this Muted Coffee Brown panjabi with crisp white, cream, or off-white cotton churidar or tailored pajama trousers. For semi-formal banquets or casual family dinners, it pairs effortlessly with slim-cut beige chinos or dark denim. Complete the ensemble with handcrafted leather nagras, traditional kolhapuris, or slip-on leather loafers for a polished gentleman’s look.\n\nGarment Care Instructions\n\nTo preserve embroidery brilliance and fabric luster, dry cleaning is recommended for best results. If hand-washing at home, use cool water with mild liquid detergent. Do not bleach or wring aggressively. Drip dry in shade and iron inside out on a medium heat setting.\n\nCategories: Panjabi, Casual & Solid Panjabi, Semi-Formal Panjabi | Size Options: S, M, L, XL, XXL | Authentic Panjabi Brand Guarantee",
    "tags": [
      "casual-solid-panjabi",
      "panjabi",
      "semi-formal-panjabi",
      "color:Muted Coffee Brown",
      "Eid Collection",
      "Festive Wear",
      "Men's Panjabi",
      "Muted Coffee Brown",
      "Panjabi"
    ],
    "variants": [
      {
        "sku": "PJ-6696-S",
        "size": "S",
        "color": "Muted Coffee Brown",
        "price": 2150,
        "stock": 8
      },
      {
        "sku": "PJ-6696-M",
        "size": "M",
        "color": "Muted Coffee Brown",
        "price": 2150,
        "stock": 8
      },
      {
        "sku": "PJ-6696-L",
        "size": "L",
        "color": "Muted Coffee Brown",
        "price": 2150,
        "stock": 8
      },
      {
        "sku": "PJ-6696-XL",
        "size": "XL",
        "color": "Muted Coffee Brown",
        "price": 2150,
        "stock": 8
      },
      {
        "sku": "PJ-6696-XXL",
        "size": "XXL",
        "color": "Muted Coffee Brown",
        "price": 2150,
        "stock": 8
      }
    ]
  },
  {
    "id": "pj_6457",
    "tenantId": "panjabi_demo",
    "ownerUid": "demo",
    "status": "ACTIVE",
    "name": "Regular Fit Printed Panjabi – Blue & White Stripe",
    "slug": "regular-fit-printed-panjabi-blue-white-stripe",
    "categoryId": "pj_cat_printed_panjabi",
    "categoryName": "Printed Panjabi",
    "sku": "PJ-6457",
    "regularPrice": 2795,
    "salePrice": 2395,
    "purchaseCost": 1485,
    "stockQty": 24,
    "desktopImage": "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC09886_e2873634-e4c6-4eb7-bb4e-7be4b52a39ec.jpg",
    "galleryImages": [
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC09886_e2873634-e4c6-4eb7-bb4e-7be4b52a39ec.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC09901_5e4a55ad-519a-4f54-b3d0-abebc51dfc2a.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC09875_1c50fe73-1943-4f82-90a6-23ad988ca296.jpg"
    ],
    "description": "Product Overview\n\nThe Regular Fit Printed Panjabi – Blue & White Stripe represents the pinnacle of contemporary ethnic menswear, blending cultural legacy with modern sartorial tailoring. Designed specifically for discerning gentlemen who value refined aesthetics, this piece stands out with its immaculate structure, comfortable drape, and sophisticated silhouette. Whether you are dressing for Eid festivities, an intimate wedding ceremony, or cultural gatherings, this panjabi effortlessly conveys distinguished taste and timeless heritage.\n\nSpecial Festive Offer: Enjoy an exclusive promotional discount on this signature panjabi. Available for a limited period only.\n\nFabric, Texture & Craftsmanship\n\nExpertly tailored from a 100% Breathable Fine Cotton, this attire offers exceptional breathability, wrinkle resistance, and a silky smooth tactile finish against the skin. The fabric has been specially pre-washed to prevent shrinkage and retain color brilliance through repeated cleans. Subtle weaving textures throughout the garment catch light naturally, highlighting the clean structural silhouette and providing an air of subtle luxury without excessive sheen.\n\nSignature Design Details\n\n• Neckline: Structured mandarin band collar engineered to maintain sharp form throughout long celebratory hours.\n\n• Placket Styling: Elegant front placket featuring artisan embroidery and matched decorative buttons.\n\n• Sleeve Finishing: Full-length tailored sleeves with comfortable cuffs allowing easy rolling and formal wrist styling.\n\n• Cut & Fit: Standard regular fit providing generous torso ease, flattering profile, and mobility for prayers and feasts.\n\n• Functional Utility: Reinforced deep side welt pockets designed to securely hold smartphones, keys, and wallets.\n\nStyling & Pairing Suggestions\n\nTo achieve a classic traditional aesthetic, complement this panjabi with off-white or cream cotton churidar or straight-cut tailored trousers. For casual evenings or semi-formal dinners, pair it with crisp slim-fit chinos or premium raw denim. Complete your refined look with handcrafted leather nagra, kolhapuri sandals, or classic loafers, accented with a minimalist leather wristwatch.\n\nGarment Care & Longevity\n\nTo preserve embroidery luster and fabric vitality, dry cleaning is recommended for best results. Alternatively, gentle hand wash in cold water using mild detergent without bleach. Avoid direct sun exposure during line drying and iron inside out on medium heat setting.\n\nCategory: Panjabi, Printed Panjabi | Standard Fit Guarantee | Authentic Designer Collection",
    "tags": [
      "panjabi",
      "printed-panjabi",
      "color:Blue & White Stripe",
      "BLUE & WHITE STRIPE",
      "Men",
      "Men's Panjabi",
      "Panjabi",
      "printed",
      "Regular Fit",
      "Yellow Clothing"
    ],
    "variants": [
      {
        "sku": "PJ-6457-S",
        "size": "S",
        "color": "Blue & White Stripe",
        "price": 2395,
        "stock": 8
      },
      {
        "sku": "PJ-6457-M",
        "size": "M",
        "color": "Blue & White Stripe",
        "price": 2395,
        "stock": 8
      },
      {
        "sku": "PJ-6457-L",
        "size": "L",
        "color": "Blue & White Stripe",
        "price": 2395,
        "stock": 8
      },
      {
        "sku": "PJ-6457-XL",
        "size": "XL",
        "color": "Blue & White Stripe",
        "price": 2395,
        "stock": 8
      },
      {
        "sku": "PJ-6457-XXL",
        "size": "XXL",
        "color": "Blue & White Stripe",
        "price": 2395,
        "stock": 8
      }
    ]
  },
  {
    "id": "pj_6448",
    "tenantId": "panjabi_demo",
    "ownerUid": "demo",
    "status": "ACTIVE",
    "name": "Regular Fit Embroidered Semi-Formal Panjabi – Opt White",
    "slug": "regular-fit-embroidered-semi-formal-panjabi-opt-white",
    "categoryId": "pj_cat_embroidered_panjabi",
    "categoryName": "Embroidered Panjabi",
    "sku": "PJ-6448",
    "regularPrice": 3295,
    "salePrice": 3295,
    "purchaseCost": 2043,
    "stockQty": 24,
    "desktopImage": "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC00133_011788fc-4103-4a04-8d23-3363dc916460.jpg",
    "galleryImages": [
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC00133_011788fc-4103-4a04-8d23-3363dc916460.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC00176_9767ca68-fa4f-4a3e-ad7a-71a5472a0da3.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC00157_efdc8ae6-5d66-423f-8c33-5686b000d1f0.jpg"
    ],
    "description": "Product Overview\n\nThe Regular Fit Embroidered Semi-Formal Panjabi – Opt White represents the pinnacle of contemporary ethnic menswear, blending cultural legacy with modern sartorial tailoring. Designed specifically for discerning gentlemen who value refined aesthetics, this piece stands out with its immaculate structure, comfortable drape, and sophisticated silhouette. Whether you are dressing for Eid festivities, an intimate wedding ceremony, or cultural gatherings, this panjabi effortlessly conveys distinguished taste and timeless heritage.\n\nFabric, Texture & Craftsmanship\n\nExpertly tailored from a 65% Premium Polyester, 35% Combed Cotton blend, this attire offers exceptional breathability, wrinkle resistance, and a silky smooth tactile finish against the skin. The fabric has been specially pre-washed to prevent shrinkage and retain color brilliance through repeated cleans. Subtle weaving textures throughout the garment catch light naturally, highlighting the clean structural silhouette and providing an air of subtle luxury without excessive sheen.\n\nSignature Design Details\n\n• Neckline: Structured mandarin band collar engineered to maintain sharp form throughout long celebratory hours.\n\n• Placket Styling: Elegant front placket featuring artisan embroidery and matched decorative buttons.\n\n• Sleeve Finishing: Full-length tailored sleeves with comfortable cuffs allowing easy rolling and formal wrist styling.\n\n• Cut & Fit: Standard regular fit providing generous torso ease, flattering profile, and mobility for prayers and feasts.\n\n• Functional Utility: Reinforced deep side welt pockets designed to securely hold smartphones, keys, and wallets.\n\nStyling & Pairing Suggestions\n\nTo achieve a classic traditional aesthetic, complement this panjabi with off-white or cream cotton churidar or straight-cut tailored trousers. For casual evenings or semi-formal dinners, pair it with crisp slim-fit chinos or premium raw denim. Complete your refined look with handcrafted leather nagra, kolhapuri sandals, or classic loafers, accented with a minimalist leather wristwatch.\n\nGarment Care & Longevity\n\nTo preserve embroidery luster and fabric vitality, dry cleaning is recommended for best results. Alternatively, gentle hand wash in cold water using mild detergent without bleach. Avoid direct sun exposure during line drying and iron inside out on medium heat setting.\n\nCategory: Panjabi, Semi-Formal Panjabi, Embroidered Panjabi | Standard Fit Guarantee | Authentic Designer Collection",
    "tags": [
      "embroidered-panjabi",
      "panjabi",
      "semi-formal-panjabi",
      "color:Opt White",
      "Men",
      "Men's Panjabi",
      "OPT WHITE",
      "Panjabi",
      "Regular Fit",
      "semi formal",
      "Yellow Clothing"
    ],
    "variants": [
      {
        "sku": "PJ-6448-S",
        "size": "S",
        "color": "Opt White",
        "price": 3295,
        "stock": 8
      },
      {
        "sku": "PJ-6448-M",
        "size": "M",
        "color": "Opt White",
        "price": 3295,
        "stock": 8
      },
      {
        "sku": "PJ-6448-L",
        "size": "L",
        "color": "Opt White",
        "price": 3295,
        "stock": 8
      },
      {
        "sku": "PJ-6448-XL",
        "size": "XL",
        "color": "Opt White",
        "price": 3295,
        "stock": 8
      },
      {
        "sku": "PJ-6448-XXL",
        "size": "XXL",
        "color": "Opt White",
        "price": 3295,
        "stock": 8
      }
    ]
  },
  {
    "id": "pj_6439",
    "tenantId": "panjabi_demo",
    "ownerUid": "demo",
    "status": "ACTIVE",
    "name": "Regular Fit Solid Panjabi – Black",
    "slug": "regular-fit-solid-panjabi-black",
    "categoryId": "pj_cat_casual_solid_panjabi",
    "categoryName": "Casual & Solid Panjabi",
    "sku": "PJ-6439",
    "regularPrice": 2195,
    "salePrice": 1895,
    "purchaseCost": 1175,
    "stockQty": 24,
    "desktopImage": "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC00843_8dbfe9e7-d0c2-4857-abc4-8bb097e0404f.jpg",
    "galleryImages": [
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC00843_8dbfe9e7-d0c2-4857-abc4-8bb097e0404f.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC00865_a74d716d-4d96-4e15-bcd7-7aab20ab3256.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC00848_2fb401d0-6f9f-4758-955d-238c5a049775.jpg"
    ],
    "description": "Product Overview\n\nThe Regular Fit Solid Panjabi – Black represents the pinnacle of contemporary ethnic menswear, blending cultural legacy with modern sartorial tailoring. Designed specifically for discerning gentlemen who value refined aesthetics, this piece stands out with its immaculate structure, comfortable drape, and sophisticated silhouette. Whether you are dressing for Eid festivities, an intimate wedding ceremony, or cultural gatherings, this panjabi effortlessly conveys distinguished taste and timeless heritage.\n\nSpecial Festive Offer: Enjoy an exclusive promotional discount on this signature panjabi. Available for a limited period only.\n\nFabric, Texture & Craftsmanship\n\nExpertly tailored from a 100% Breathable Fine Cotton, this attire offers exceptional breathability, wrinkle resistance, and a silky smooth tactile finish against the skin. The fabric has been specially pre-washed to prevent shrinkage and retain color brilliance through repeated cleans. Subtle weaving textures throughout the garment catch light naturally, highlighting the clean structural silhouette and providing an air of subtle luxury without excessive sheen.\n\nSignature Design Details\n\n• Neckline: Structured mandarin band collar engineered to maintain sharp form throughout long celebratory hours.\n\n• Placket Styling: Elegant front placket featuring artisan embroidery and matched decorative buttons.\n\n• Sleeve Finishing: Full-length tailored sleeves with comfortable cuffs allowing easy rolling and formal wrist styling.\n\n• Cut & Fit: Standard regular fit providing generous torso ease, flattering profile, and mobility for prayers and feasts.\n\n• Functional Utility: Reinforced deep side welt pockets designed to securely hold smartphones, keys, and wallets.\n\nStyling & Pairing Suggestions\n\nTo achieve a classic traditional aesthetic, complement this panjabi with off-white or cream cotton churidar or straight-cut tailored trousers. For casual evenings or semi-formal dinners, pair it with crisp slim-fit chinos or premium raw denim. Complete your refined look with handcrafted leather nagra, kolhapuri sandals, or classic loafers, accented with a minimalist leather wristwatch.\n\nGarment Care & Longevity\n\nTo preserve embroidery luster and fabric vitality, dry cleaning is recommended for best results. Alternatively, gentle hand wash in cold water using mild detergent without bleach. Avoid direct sun exposure during line drying and iron inside out on medium heat setting.\n\nCategory: Panjabi, Casual & Solid Panjabi | Standard Fit Guarantee | Authentic Designer Collection",
    "tags": [
      "casual-solid-panjabi",
      "panjabi",
      "color:Black",
      "BLACK",
      "Men",
      "Men's Panjabi",
      "Panjabi",
      "printed",
      "Regular Fit",
      "Yellow Clothing"
    ],
    "variants": [
      {
        "sku": "PJ-6439-S",
        "size": "S",
        "color": "Black",
        "price": 1895,
        "stock": 8
      },
      {
        "sku": "PJ-6439-M",
        "size": "M",
        "color": "Black",
        "price": 1895,
        "stock": 8
      },
      {
        "sku": "PJ-6439-L",
        "size": "L",
        "color": "Black",
        "price": 1895,
        "stock": 8
      },
      {
        "sku": "PJ-6439-XL",
        "size": "XL",
        "color": "Black",
        "price": 1895,
        "stock": 8
      },
      {
        "sku": "PJ-6439-XXL",
        "size": "XXL",
        "color": "Black",
        "price": 1895,
        "stock": 8
      }
    ]
  },
  {
    "id": "pj_6430",
    "tenantId": "panjabi_demo",
    "ownerUid": "demo",
    "status": "ACTIVE",
    "name": "Regular Fit Semi-Formal Panjabi – Olive Brown",
    "slug": "regular-fit-semi-formal-panjabi-olive-brown",
    "categoryId": "pj_cat_casual_solid_panjabi",
    "categoryName": "Casual & Solid Panjabi",
    "sku": "PJ-6430",
    "regularPrice": 2795,
    "salePrice": 2450,
    "purchaseCost": 1519,
    "stockQty": 24,
    "desktopImage": "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC00712_c546b87c-6ae7-4ec8-8c6d-96e3830c1680.jpg",
    "galleryImages": [
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC00712_c546b87c-6ae7-4ec8-8c6d-96e3830c1680.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC00730_65f258eb-8c25-4e19-a712-d4c08bfbd085.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC00710_24b9e1d0-6235-4229-8826-7f5c63188afa.jpg"
    ],
    "description": "Product Overview\n\nThe Regular Fit Semi-Formal Panjabi – Olive Brown represents the pinnacle of contemporary ethnic menswear, blending cultural legacy with modern sartorial tailoring. Designed specifically for discerning gentlemen who value refined aesthetics, this piece stands out with its immaculate structure, comfortable drape, and sophisticated silhouette. Whether you are dressing for Eid festivities, an intimate wedding ceremony, or cultural gatherings, this panjabi effortlessly conveys distinguished taste and timeless heritage.\n\nSpecial Festive Offer: Enjoy an exclusive promotional discount on this signature panjabi. Available for a limited period only.\n\nFabric, Texture & Craftsmanship\n\nExpertly tailored from a 65% Premium Polyester, 35% Combed Cotton blend, this attire offers exceptional breathability, wrinkle resistance, and a silky smooth tactile finish against the skin. The fabric has been specially pre-washed to prevent shrinkage and retain color brilliance through repeated cleans. Subtle weaving textures throughout the garment catch light naturally, highlighting the clean structural silhouette and providing an air of subtle luxury without excessive sheen.\n\nSignature Design Details\n\n• Neckline: Structured mandarin band collar engineered to maintain sharp form throughout long celebratory hours.\n\n• Placket Styling: Elegant front placket featuring artisan embroidery and matched decorative buttons.\n\n• Sleeve Finishing: Full-length tailored sleeves with comfortable cuffs allowing easy rolling and formal wrist styling.\n\n• Cut & Fit: Standard regular fit providing generous torso ease, flattering profile, and mobility for prayers and feasts.\n\n• Functional Utility: Reinforced deep side welt pockets designed to securely hold smartphones, keys, and wallets.\n\nStyling & Pairing Suggestions\n\nTo achieve a classic traditional aesthetic, complement this panjabi with off-white or cream cotton churidar or straight-cut tailored trousers. For casual evenings or semi-formal dinners, pair it with crisp slim-fit chinos or premium raw denim. Complete your refined look with handcrafted leather nagra, kolhapuri sandals, or classic loafers, accented with a minimalist leather wristwatch.\n\nGarment Care & Longevity\n\nTo preserve embroidery luster and fabric vitality, dry cleaning is recommended for best results. Alternatively, gentle hand wash in cold water using mild detergent without bleach. Avoid direct sun exposure during line drying and iron inside out on medium heat setting.\n\nCategory: Panjabi, Semi-Formal Panjabi, Casual & Solid Panjabi | Standard Fit Guarantee | Authentic Designer Collection",
    "tags": [
      "casual-solid-panjabi",
      "panjabi",
      "semi-formal-panjabi",
      "color:Olive Brown",
      "Men",
      "Men's Panjabi",
      "OLIVE BROWN",
      "Panjabi",
      "Regular Fit",
      "semi formal",
      "Yellow Clothing"
    ],
    "variants": [
      {
        "sku": "PJ-6430-S",
        "size": "S",
        "color": "Olive Brown",
        "price": 2450,
        "stock": 8
      },
      {
        "sku": "PJ-6430-M",
        "size": "M",
        "color": "Olive Brown",
        "price": 2450,
        "stock": 8
      },
      {
        "sku": "PJ-6430-L",
        "size": "L",
        "color": "Olive Brown",
        "price": 2450,
        "stock": 8
      },
      {
        "sku": "PJ-6430-XL",
        "size": "XL",
        "color": "Olive Brown",
        "price": 2450,
        "stock": 8
      },
      {
        "sku": "PJ-6430-XXL",
        "size": "XXL",
        "color": "Olive Brown",
        "price": 2450,
        "stock": 8
      }
    ]
  },
  {
    "id": "pj_6421",
    "tenantId": "panjabi_demo",
    "ownerUid": "demo",
    "status": "ACTIVE",
    "name": "Regular Fit Embroidered Semi-Formal Panjabi – Black",
    "slug": "regular-fit-embroidered-semi-formal-panjabi-black",
    "categoryId": "pj_cat_embroidered_panjabi",
    "categoryName": "Embroidered Panjabi",
    "sku": "PJ-6421",
    "regularPrice": 3295,
    "salePrice": 3295,
    "purchaseCost": 2043,
    "stockQty": 24,
    "desktopImage": "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC5958.jpg",
    "galleryImages": [
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC5958.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC5960_ce286442-a64c-4445-875b-a3a5ed569441.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC5963.jpg"
    ],
    "description": "Product Overview\n\nThe Regular Fit Embroidered Semi-Formal Panjabi – Black represents the pinnacle of contemporary ethnic menswear, blending cultural legacy with modern sartorial tailoring. Designed specifically for discerning gentlemen who value refined aesthetics, this piece stands out with its immaculate structure, comfortable drape, and sophisticated silhouette. Whether you are dressing for Eid festivities, an intimate wedding ceremony, or cultural gatherings, this panjabi effortlessly conveys distinguished taste and timeless heritage.\n\nFabric, Texture & Craftsmanship\n\nExpertly tailored from a 65% Premium Polyester, 35% Combed Cotton blend, this attire offers exceptional breathability, wrinkle resistance, and a silky smooth tactile finish against the skin. The fabric has been specially pre-washed to prevent shrinkage and retain color brilliance through repeated cleans. Subtle weaving textures throughout the garment catch light naturally, highlighting the clean structural silhouette and providing an air of subtle luxury without excessive sheen.\n\nSignature Design Details\n\n• Neckline: Structured mandarin band collar engineered to maintain sharp form throughout long celebratory hours.\n\n• Placket Styling: Elegant front placket featuring artisan embroidery and matched decorative buttons.\n\n• Sleeve Finishing: Full-length tailored sleeves with comfortable cuffs allowing easy rolling and formal wrist styling.\n\n• Cut & Fit: Standard regular fit providing generous torso ease, flattering profile, and mobility for prayers and feasts.\n\n• Functional Utility: Reinforced deep side welt pockets designed to securely hold smartphones, keys, and wallets.\n\nStyling & Pairing Suggestions\n\nTo achieve a classic traditional aesthetic, complement this panjabi with off-white or cream cotton churidar or straight-cut tailored trousers. For casual evenings or semi-formal dinners, pair it with crisp slim-fit chinos or premium raw denim. Complete your refined look with handcrafted leather nagra, kolhapuri sandals, or classic loafers, accented with a minimalist leather wristwatch.\n\nGarment Care & Longevity\n\nTo preserve embroidery luster and fabric vitality, dry cleaning is recommended for best results. Alternatively, gentle hand wash in cold water using mild detergent without bleach. Avoid direct sun exposure during line drying and iron inside out on medium heat setting.\n\nCategory: Panjabi, Semi-Formal Panjabi, Embroidered Panjabi | Standard Fit Guarantee | Authentic Designer Collection",
    "tags": [
      "embroidered-panjabi",
      "panjabi",
      "semi-formal-panjabi",
      "color:Black",
      "BLACK",
      "Men",
      "Men's Panjabi",
      "Panjabi",
      "Regular Fit",
      "semi formal",
      "Yellow Clothing"
    ],
    "variants": [
      {
        "sku": "PJ-6421-S",
        "size": "S",
        "color": "Black",
        "price": 3295,
        "stock": 8
      },
      {
        "sku": "PJ-6421-M",
        "size": "M",
        "color": "Black",
        "price": 3295,
        "stock": 8
      },
      {
        "sku": "PJ-6421-L",
        "size": "L",
        "color": "Black",
        "price": 3295,
        "stock": 8
      },
      {
        "sku": "PJ-6421-XL",
        "size": "XL",
        "color": "Black",
        "price": 3295,
        "stock": 8
      },
      {
        "sku": "PJ-6421-XXL",
        "size": "XXL",
        "color": "Black",
        "price": 3295,
        "stock": 8
      }
    ]
  },
  {
    "id": "pj_6412",
    "tenantId": "panjabi_demo",
    "ownerUid": "demo",
    "status": "ACTIVE",
    "name": "Regular Fit Embroidered Semi-Formal Panjabi – Bean",
    "slug": "regular-fit-embroidered-semi-formal-panjabi-bean",
    "categoryId": "pj_cat_casual_solid_panjabi",
    "categoryName": "Casual & Solid Panjabi",
    "sku": "PJ-6412",
    "regularPrice": 4595,
    "salePrice": 3995,
    "purchaseCost": 2477,
    "stockQty": 24,
    "desktopImage": "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC01631_e80539ab-7ac4-4a63-ac8d-832f6f8e0269.jpg",
    "galleryImages": [
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC01631_e80539ab-7ac4-4a63-ac8d-832f6f8e0269.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC01650_e1088f0a-cab6-4a85-bff4-60aa38b9b228.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC01611_676eae9f-ba0d-42fb-8342-dcfd12233f32.jpg"
    ],
    "description": "Product Overview\n\nThe Regular Fit Embroidered Semi-Formal Panjabi – Bean represents the pinnacle of contemporary ethnic menswear, blending cultural legacy with modern sartorial tailoring. Designed specifically for discerning gentlemen who value refined aesthetics, this piece stands out with its immaculate structure, comfortable drape, and sophisticated silhouette. Whether you are dressing for Eid festivities, an intimate wedding ceremony, or cultural gatherings, this panjabi effortlessly conveys distinguished taste and timeless heritage.\n\nSpecial Festive Offer: Enjoy an exclusive promotional discount on this signature panjabi. Available for a limited period only.\n\nFabric, Texture & Craftsmanship\n\nExpertly tailored from a 65% Premium Polyester, 35% Combed Cotton blend, this attire offers exceptional breathability, wrinkle resistance, and a silky smooth tactile finish against the skin. The fabric has been specially pre-washed to prevent shrinkage and retain color brilliance through repeated cleans. Subtle weaving textures throughout the garment catch light naturally, highlighting the clean structural silhouette and providing an air of subtle luxury without excessive sheen.\n\nSignature Design Details\n\n• Neckline: Structured mandarin band collar engineered to maintain sharp form throughout long celebratory hours.\n\n• Placket Styling: Elegant front placket featuring artisan embroidery and matched decorative buttons.\n\n• Sleeve Finishing: Full-length tailored sleeves with comfortable cuffs allowing easy rolling and formal wrist styling.\n\n• Cut & Fit: Standard regular fit providing generous torso ease, flattering profile, and mobility for prayers and feasts.\n\n• Functional Utility: Reinforced deep side welt pockets designed to securely hold smartphones, keys, and wallets.\n\nStyling & Pairing Suggestions\n\nTo achieve a classic traditional aesthetic, complement this panjabi with off-white or cream cotton churidar or straight-cut tailored trousers. For casual evenings or semi-formal dinners, pair it with crisp slim-fit chinos or premium raw denim. Complete your refined look with handcrafted leather nagra, kolhapuri sandals, or classic loafers, accented with a minimalist leather wristwatch.\n\nGarment Care & Longevity\n\nTo preserve embroidery luster and fabric vitality, dry cleaning is recommended for best results. Alternatively, gentle hand wash in cold water using mild detergent without bleach. Avoid direct sun exposure during line drying and iron inside out on medium heat setting.\n\nCategory: Panjabi, Semi-Formal Panjabi, Embroidered Panjabi | Standard Fit Guarantee | Authentic Designer Collection",
    "tags": [
      "casual-solid-panjabi",
      "embroidered-panjabi",
      "panjabi",
      "semi-formal-panjabi",
      "color:Bean",
      "BEAN",
      "Men",
      "Men's Panjabi",
      "Panjabi",
      "Regular Fit",
      "semi formal",
      "Yellow Clothing"
    ],
    "variants": [
      {
        "sku": "PJ-6412-S",
        "size": "S",
        "color": "Bean",
        "price": 3995,
        "stock": 8
      },
      {
        "sku": "PJ-6412-M",
        "size": "M",
        "color": "Bean",
        "price": 3995,
        "stock": 8
      },
      {
        "sku": "PJ-6412-L",
        "size": "L",
        "color": "Bean",
        "price": 3995,
        "stock": 8
      },
      {
        "sku": "PJ-6412-XL",
        "size": "XL",
        "color": "Bean",
        "price": 3995,
        "stock": 8
      },
      {
        "sku": "PJ-6412-XXL",
        "size": "XXL",
        "color": "Bean",
        "price": 3995,
        "stock": 8
      }
    ]
  },
  {
    "id": "pj_6403",
    "tenantId": "panjabi_demo",
    "ownerUid": "demo",
    "status": "ACTIVE",
    "name": "Regular Fit Printed Panjabi – Maroon",
    "slug": "regular-fit-printed-panjabi-maroon",
    "categoryId": "pj_cat_printed_panjabi",
    "categoryName": "Printed Panjabi",
    "sku": "PJ-6403",
    "regularPrice": 2195,
    "salePrice": 1850,
    "purchaseCost": 1147,
    "stockQty": 24,
    "desktopImage": "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC02285_1dc7ad06-ffe5-49fa-94cd-2aa7b6877db3.jpg",
    "galleryImages": [
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC02285_1dc7ad06-ffe5-49fa-94cd-2aa7b6877db3.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC8191_a1c8f75b-f841-4be2-9f96-19fe2e3810e6.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC02299_b899bff6-07e3-40df-bb4e-7e232d0bb683.jpg"
    ],
    "description": "Product Overview\n\nThe Regular Fit Printed Panjabi – Maroon represents the pinnacle of contemporary ethnic menswear, blending cultural legacy with modern sartorial tailoring. Designed specifically for discerning gentlemen who value refined aesthetics, this piece stands out with its immaculate structure, comfortable drape, and sophisticated silhouette. Whether you are dressing for Eid festivities, an intimate wedding ceremony, or cultural gatherings, this panjabi effortlessly conveys distinguished taste and timeless heritage.\n\nSpecial Festive Offer: Enjoy an exclusive promotional discount on this signature panjabi. Available for a limited period only.\n\nFabric, Texture & Craftsmanship\n\nExpertly tailored from a 100% Breathable Fine Cotton, this attire offers exceptional breathability, wrinkle resistance, and a silky smooth tactile finish against the skin. The fabric has been specially pre-washed to prevent shrinkage and retain color brilliance through repeated cleans. Subtle weaving textures throughout the garment catch light naturally, highlighting the clean structural silhouette and providing an air of subtle luxury without excessive sheen.\n\nSignature Design Details\n\n• Neckline: Structured mandarin band collar engineered to maintain sharp form throughout long celebratory hours.\n\n• Placket Styling: Elegant front placket featuring artisan embroidery and matched decorative buttons.\n\n• Sleeve Finishing: Full-length tailored sleeves with comfortable cuffs allowing easy rolling and formal wrist styling.\n\n• Cut & Fit: Standard regular fit providing generous torso ease, flattering profile, and mobility for prayers and feasts.\n\n• Functional Utility: Reinforced deep side welt pockets designed to securely hold smartphones, keys, and wallets.\n\nStyling & Pairing Suggestions\n\nTo achieve a classic traditional aesthetic, complement this panjabi with off-white or cream cotton churidar or straight-cut tailored trousers. For casual evenings or semi-formal dinners, pair it with crisp slim-fit chinos or premium raw denim. Complete your refined look with handcrafted leather nagra, kolhapuri sandals, or classic loafers, accented with a minimalist leather wristwatch.\n\nGarment Care & Longevity\n\nTo preserve embroidery luster and fabric vitality, dry cleaning is recommended for best results. Alternatively, gentle hand wash in cold water using mild detergent without bleach. Avoid direct sun exposure during line drying and iron inside out on medium heat setting.\n\nCategory: Panjabi, Printed Panjabi | Standard Fit Guarantee | Authentic Designer Collection",
    "tags": [
      "panjabi",
      "printed-panjabi",
      "color:Maroon",
      "MAROON",
      "Men",
      "Men's Panjabi",
      "Panjabi",
      "printed",
      "Regular Fit",
      "Yellow Clothing"
    ],
    "variants": [
      {
        "sku": "PJ-6403-S",
        "size": "S",
        "color": "Maroon",
        "price": 1850,
        "stock": 8
      },
      {
        "sku": "PJ-6403-M",
        "size": "M",
        "color": "Maroon",
        "price": 1850,
        "stock": 8
      },
      {
        "sku": "PJ-6403-L",
        "size": "L",
        "color": "Maroon",
        "price": 1850,
        "stock": 8
      },
      {
        "sku": "PJ-6403-XL",
        "size": "XL",
        "color": "Maroon",
        "price": 1850,
        "stock": 8
      },
      {
        "sku": "PJ-6403-XXL",
        "size": "XXL",
        "color": "Maroon",
        "price": 1850,
        "stock": 8
      }
    ]
  },
  {
    "id": "pj_6394",
    "tenantId": "panjabi_demo",
    "ownerUid": "demo",
    "status": "ACTIVE",
    "name": "Regular Fit Stripe Printed Panjabi – White Printed",
    "slug": "regular-fit-stripe-printed-panjabi-white-printed",
    "categoryId": "pj_cat_printed_panjabi",
    "categoryName": "Printed Panjabi",
    "sku": "PJ-6394",
    "regularPrice": 2195,
    "salePrice": 2195,
    "purchaseCost": 1361,
    "stockQty": 24,
    "desktopImage": "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC01729_387ecb9f-30e9-4ef5-934e-44bc1b3936e1.jpg",
    "galleryImages": [
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC01729_387ecb9f-30e9-4ef5-934e-44bc1b3936e1.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC8161_d62e754a-d5ef-45cc-83c0-e636478499e1.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC01747_6a701885-75ff-4d99-a881-2d564b34592a.jpg"
    ],
    "description": "Product Overview\n\nThe Regular Fit Stripe Printed Panjabi – White Printed represents the pinnacle of contemporary ethnic menswear, blending cultural legacy with modern sartorial tailoring. Designed specifically for discerning gentlemen who value refined aesthetics, this piece stands out with its immaculate structure, comfortable drape, and sophisticated silhouette. Whether you are dressing for Eid festivities, an intimate wedding ceremony, or cultural gatherings, this panjabi effortlessly conveys distinguished taste and timeless heritage.\n\nFabric, Texture & Craftsmanship\n\nExpertly tailored from a 100% Breathable Fine Cotton, this attire offers exceptional breathability, wrinkle resistance, and a silky smooth tactile finish against the skin. The fabric has been specially pre-washed to prevent shrinkage and retain color brilliance through repeated cleans. Subtle weaving textures throughout the garment catch light naturally, highlighting the clean structural silhouette and providing an air of subtle luxury without excessive sheen.\n\nSignature Design Details\n\n• Neckline: Structured mandarin band collar engineered to maintain sharp form throughout long celebratory hours.\n\n• Placket Styling: Elegant front placket featuring artisan embroidery and matched decorative buttons.\n\n• Sleeve Finishing: Full-length tailored sleeves with comfortable cuffs allowing easy rolling and formal wrist styling.\n\n• Cut & Fit: Standard regular fit providing generous torso ease, flattering profile, and mobility for prayers and feasts.\n\n• Functional Utility: Reinforced deep side welt pockets designed to securely hold smartphones, keys, and wallets.\n\nStyling & Pairing Suggestions\n\nTo achieve a classic traditional aesthetic, complement this panjabi with off-white or cream cotton churidar or straight-cut tailored trousers. For casual evenings or semi-formal dinners, pair it with crisp slim-fit chinos or premium raw denim. Complete your refined look with handcrafted leather nagra, kolhapuri sandals, or classic loafers, accented with a minimalist leather wristwatch.\n\nGarment Care & Longevity\n\nTo preserve embroidery luster and fabric vitality, dry cleaning is recommended for best results. Alternatively, gentle hand wash in cold water using mild detergent without bleach. Avoid direct sun exposure during line drying and iron inside out on medium heat setting.\n\nCategory: Panjabi, Printed Panjabi | Standard Fit Guarantee | Authentic Designer Collection",
    "tags": [
      "panjabi",
      "printed-panjabi",
      "color:White Printed",
      "Men",
      "Men's Panjabi",
      "Panjabi",
      "printed",
      "Regular Fit",
      "WHITE PRINTED",
      "Yellow Clothing"
    ],
    "variants": [
      {
        "sku": "PJ-6394-S",
        "size": "S",
        "color": "White Printed",
        "price": 2195,
        "stock": 8
      },
      {
        "sku": "PJ-6394-M",
        "size": "M",
        "color": "White Printed",
        "price": 2195,
        "stock": 8
      },
      {
        "sku": "PJ-6394-L",
        "size": "L",
        "color": "White Printed",
        "price": 2195,
        "stock": 8
      },
      {
        "sku": "PJ-6394-XL",
        "size": "XL",
        "color": "White Printed",
        "price": 2195,
        "stock": 8
      },
      {
        "sku": "PJ-6394-XXL",
        "size": "XXL",
        "color": "White Printed",
        "price": 2195,
        "stock": 8
      }
    ]
  },
  {
    "id": "pj_6385",
    "tenantId": "panjabi_demo",
    "ownerUid": "demo",
    "status": "ACTIVE",
    "name": "Regular Fit Semi-Formal Panjabi – Off White",
    "slug": "regular-fit-semi-formal-panjabi-off-white",
    "categoryId": "pj_cat_casual_solid_panjabi",
    "categoryName": "Casual & Solid Panjabi",
    "sku": "PJ-6385",
    "regularPrice": 3295,
    "salePrice": 3295,
    "purchaseCost": 2043,
    "stockQty": 24,
    "desktopImage": "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC01987_03430cf1-d82c-4962-b092-5d613a9d8c80.jpg",
    "galleryImages": [
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC01987_03430cf1-d82c-4962-b092-5d613a9d8c80.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC01992_01108c4c-3646-4088-8436-ead59ea40266.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC01971_acd80cbe-0f56-4105-b8ce-c9891d46b415.jpg"
    ],
    "description": "Product Overview\n\nThe Regular Fit Semi-Formal Panjabi – Off White represents the pinnacle of contemporary ethnic menswear, blending cultural legacy with modern sartorial tailoring. Designed specifically for discerning gentlemen who value refined aesthetics, this piece stands out with its immaculate structure, comfortable drape, and sophisticated silhouette. Whether you are dressing for Eid festivities, an intimate wedding ceremony, or cultural gatherings, this panjabi effortlessly conveys distinguished taste and timeless heritage.\n\nFabric, Texture & Craftsmanship\n\nExpertly tailored from a 65% Premium Polyester, 35% Combed Cotton blend, this attire offers exceptional breathability, wrinkle resistance, and a silky smooth tactile finish against the skin. The fabric has been specially pre-washed to prevent shrinkage and retain color brilliance through repeated cleans. Subtle weaving textures throughout the garment catch light naturally, highlighting the clean structural silhouette and providing an air of subtle luxury without excessive sheen.\n\nSignature Design Details\n\n• Neckline: Structured mandarin band collar engineered to maintain sharp form throughout long celebratory hours.\n\n• Placket Styling: Elegant front placket featuring artisan embroidery and matched decorative buttons.\n\n• Sleeve Finishing: Full-length tailored sleeves with comfortable cuffs allowing easy rolling and formal wrist styling.\n\n• Cut & Fit: Standard regular fit providing generous torso ease, flattering profile, and mobility for prayers and feasts.\n\n• Functional Utility: Reinforced deep side welt pockets designed to securely hold smartphones, keys, and wallets.\n\nStyling & Pairing Suggestions\n\nTo achieve a classic traditional aesthetic, complement this panjabi with off-white or cream cotton churidar or straight-cut tailored trousers. For casual evenings or semi-formal dinners, pair it with crisp slim-fit chinos or premium raw denim. Complete your refined look with handcrafted leather nagra, kolhapuri sandals, or classic loafers, accented with a minimalist leather wristwatch.\n\nGarment Care & Longevity\n\nTo preserve embroidery luster and fabric vitality, dry cleaning is recommended for best results. Alternatively, gentle hand wash in cold water using mild detergent without bleach. Avoid direct sun exposure during line drying and iron inside out on medium heat setting.\n\nCategory: Panjabi, Semi-Formal Panjabi, Casual & Solid Panjabi | Standard Fit Guarantee | Authentic Designer Collection",
    "tags": [
      "casual-solid-panjabi",
      "panjabi",
      "semi-formal-panjabi",
      "color:Off White",
      "Men",
      "Men's Panjabi",
      "OFF WHITE",
      "Panjabi",
      "Regular Fit",
      "semi formal",
      "Yellow Clothing"
    ],
    "variants": [
      {
        "sku": "PJ-6385-S",
        "size": "S",
        "color": "Off White",
        "price": 3295,
        "stock": 8
      },
      {
        "sku": "PJ-6385-M",
        "size": "M",
        "color": "Off White",
        "price": 3295,
        "stock": 8
      },
      {
        "sku": "PJ-6385-L",
        "size": "L",
        "color": "Off White",
        "price": 3295,
        "stock": 8
      },
      {
        "sku": "PJ-6385-XL",
        "size": "XL",
        "color": "Off White",
        "price": 3295,
        "stock": 8
      },
      {
        "sku": "PJ-6385-XXL",
        "size": "XXL",
        "color": "Off White",
        "price": 3295,
        "stock": 8
      }
    ]
  },
  {
    "id": "pj_6376",
    "tenantId": "panjabi_demo",
    "ownerUid": "demo",
    "status": "ACTIVE",
    "name": "Regular Fit Semi-Formal Panjabi – Black",
    "slug": "regular-fit-semi-formal-panjabi-black",
    "categoryId": "pj_cat_casual_solid_panjabi",
    "categoryName": "Casual & Solid Panjabi",
    "sku": "PJ-6376",
    "regularPrice": 3295,
    "salePrice": 2850,
    "purchaseCost": 1767,
    "stockQty": 24,
    "desktopImage": "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC01831_7b408111-c437-4cae-9381-3318422be89f.jpg",
    "galleryImages": [
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC01831_7b408111-c437-4cae-9381-3318422be89f.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC01841_32160c27-ac21-4bf2-8457-256d53e27720.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC01835_b493618e-e923-4aa6-a3ee-a33f3748862d.jpg"
    ],
    "description": "Product Overview\n\nThe Regular Fit Semi-Formal Panjabi – Black represents the pinnacle of contemporary ethnic menswear, blending cultural legacy with modern sartorial tailoring. Designed specifically for discerning gentlemen who value refined aesthetics, this piece stands out with its immaculate structure, comfortable drape, and sophisticated silhouette. Whether you are dressing for Eid festivities, an intimate wedding ceremony, or cultural gatherings, this panjabi effortlessly conveys distinguished taste and timeless heritage.\n\nSpecial Festive Offer: Enjoy an exclusive promotional discount on this signature panjabi. Available for a limited period only.\n\nFabric, Texture & Craftsmanship\n\nExpertly tailored from a 65% Premium Polyester, 35% Combed Cotton blend, this attire offers exceptional breathability, wrinkle resistance, and a silky smooth tactile finish against the skin. The fabric has been specially pre-washed to prevent shrinkage and retain color brilliance through repeated cleans. Subtle weaving textures throughout the garment catch light naturally, highlighting the clean structural silhouette and providing an air of subtle luxury without excessive sheen.\n\nSignature Design Details\n\n• Neckline: Structured mandarin band collar engineered to maintain sharp form throughout long celebratory hours.\n\n• Placket Styling: Elegant front placket featuring artisan embroidery and matched decorative buttons.\n\n• Sleeve Finishing: Full-length tailored sleeves with comfortable cuffs allowing easy rolling and formal wrist styling.\n\n• Cut & Fit: Standard regular fit providing generous torso ease, flattering profile, and mobility for prayers and feasts.\n\n• Functional Utility: Reinforced deep side welt pockets designed to securely hold smartphones, keys, and wallets.\n\nStyling & Pairing Suggestions\n\nTo achieve a classic traditional aesthetic, complement this panjabi with off-white or cream cotton churidar or straight-cut tailored trousers. For casual evenings or semi-formal dinners, pair it with crisp slim-fit chinos or premium raw denim. Complete your refined look with handcrafted leather nagra, kolhapuri sandals, or classic loafers, accented with a minimalist leather wristwatch.\n\nGarment Care & Longevity\n\nTo preserve embroidery luster and fabric vitality, dry cleaning is recommended for best results. Alternatively, gentle hand wash in cold water using mild detergent without bleach. Avoid direct sun exposure during line drying and iron inside out on medium heat setting.\n\nCategory: Panjabi, Semi-Formal Panjabi, Casual & Solid Panjabi | Standard Fit Guarantee | Authentic Designer Collection",
    "tags": [
      "casual-solid-panjabi",
      "panjabi",
      "semi-formal-panjabi",
      "color:Black",
      "BLACK",
      "LT BLACK",
      "Men",
      "Men's Panjabi",
      "Panjabi",
      "Regular Fit",
      "Yellow Clothing"
    ],
    "variants": [
      {
        "sku": "PJ-6376-S",
        "size": "S",
        "color": "Black",
        "price": 2850,
        "stock": 8
      },
      {
        "sku": "PJ-6376-M",
        "size": "M",
        "color": "Black",
        "price": 2850,
        "stock": 8
      },
      {
        "sku": "PJ-6376-L",
        "size": "L",
        "color": "Black",
        "price": 2850,
        "stock": 8
      },
      {
        "sku": "PJ-6376-XL",
        "size": "XL",
        "color": "Black",
        "price": 2850,
        "stock": 8
      },
      {
        "sku": "PJ-6376-XXL",
        "size": "XXL",
        "color": "Black",
        "price": 2850,
        "stock": 8
      }
    ]
  },
  {
    "id": "pj_6367",
    "tenantId": "panjabi_demo",
    "ownerUid": "demo",
    "status": "ACTIVE",
    "name": "Regular Fit Printed Panjabi – Nordic Tile",
    "slug": "regular-fit-printed-panjabi-nordic-tile",
    "categoryId": "pj_cat_casual_solid_panjabi",
    "categoryName": "Casual & Solid Panjabi",
    "sku": "PJ-6367",
    "regularPrice": 2195,
    "salePrice": 2195,
    "purchaseCost": 1361,
    "stockQty": 24,
    "desktopImage": "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC8057_89f944c1-09d0-42b5-a945-fae4dcefd0b7.jpg",
    "galleryImages": [
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC8057_89f944c1-09d0-42b5-a945-fae4dcefd0b7.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC8145_1a76e0f2-1a86-4e3c-940d-b4fcf9c32a2e.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC8075.jpg"
    ],
    "description": "Product Overview\n\nThe Regular Fit Printed Panjabi – Nordic Tile represents the pinnacle of contemporary ethnic menswear, blending cultural legacy with modern sartorial tailoring. Designed specifically for discerning gentlemen who value refined aesthetics, this piece stands out with its immaculate structure, comfortable drape, and sophisticated silhouette. Whether you are dressing for Eid festivities, an intimate wedding ceremony, or cultural gatherings, this panjabi effortlessly conveys distinguished taste and timeless heritage.\n\nFabric, Texture & Craftsmanship\n\nExpertly tailored from a 100% Breathable Fine Cotton, this attire offers exceptional breathability, wrinkle resistance, and a silky smooth tactile finish against the skin. The fabric has been specially pre-washed to prevent shrinkage and retain color brilliance through repeated cleans. Subtle weaving textures throughout the garment catch light naturally, highlighting the clean structural silhouette and providing an air of subtle luxury without excessive sheen.\n\nSignature Design Details\n\n• Neckline: Structured mandarin band collar engineered to maintain sharp form throughout long celebratory hours.\n\n• Placket Styling: Elegant front placket featuring artisan embroidery and matched decorative buttons.\n\n• Sleeve Finishing: Full-length tailored sleeves with comfortable cuffs allowing easy rolling and formal wrist styling.\n\n• Cut & Fit: Standard regular fit providing generous torso ease, flattering profile, and mobility for prayers and feasts.\n\n• Functional Utility: Reinforced deep side welt pockets designed to securely hold smartphones, keys, and wallets.\n\nStyling & Pairing Suggestions\n\nTo achieve a classic traditional aesthetic, complement this panjabi with off-white or cream cotton churidar or straight-cut tailored trousers. For casual evenings or semi-formal dinners, pair it with crisp slim-fit chinos or premium raw denim. Complete your refined look with handcrafted leather nagra, kolhapuri sandals, or classic loafers, accented with a minimalist leather wristwatch.\n\nGarment Care & Longevity\n\nTo preserve embroidery luster and fabric vitality, dry cleaning is recommended for best results. Alternatively, gentle hand wash in cold water using mild detergent without bleach. Avoid direct sun exposure during line drying and iron inside out on medium heat setting.\n\nCategory: Panjabi, Printed Panjabi | Standard Fit Guarantee | Authentic Designer Collection",
    "tags": [
      "casual-solid-panjabi",
      "panjabi",
      "printed-panjabi",
      "color:Nordic Tile",
      "LT TILE",
      "Men",
      "Men's Panjabi",
      "NORDIC TILE",
      "Panjabi",
      "Regular Fit",
      "Yellow Clothing"
    ],
    "variants": [
      {
        "sku": "PJ-6367-S",
        "size": "S",
        "color": "Nordic Tile",
        "price": 2195,
        "stock": 8
      },
      {
        "sku": "PJ-6367-M",
        "size": "M",
        "color": "Nordic Tile",
        "price": 2195,
        "stock": 8
      },
      {
        "sku": "PJ-6367-L",
        "size": "L",
        "color": "Nordic Tile",
        "price": 2195,
        "stock": 8
      },
      {
        "sku": "PJ-6367-XL",
        "size": "XL",
        "color": "Nordic Tile",
        "price": 2195,
        "stock": 8
      },
      {
        "sku": "PJ-6367-XXL",
        "size": "XXL",
        "color": "Nordic Tile",
        "price": 2195,
        "stock": 8
      }
    ]
  },
  {
    "id": "pj_6358",
    "tenantId": "panjabi_demo",
    "ownerUid": "demo",
    "status": "ACTIVE",
    "name": "Regular Fit Embroidered Semi-Formal Panjabi – Dark Blue",
    "slug": "regular-fit-embroidered-semi-formal-panjabi-dark-blue",
    "categoryId": "pj_cat_embroidered_panjabi",
    "categoryName": "Embroidered Panjabi",
    "sku": "PJ-6358",
    "regularPrice": 3295,
    "salePrice": 2795,
    "purchaseCost": 1733,
    "stockQty": 24,
    "desktopImage": "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC03153_4af98b25-6e60-42ab-96af-75909d60c19c.jpg",
    "galleryImages": [
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC03153_4af98b25-6e60-42ab-96af-75909d60c19c.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC03180_06db67d0-6d6d-4a99-8f5d-2066c9b19ad9.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC03158_f470d8a8-0a52-4c1e-953e-07a521fe3e77.jpg"
    ],
    "description": "Product Overview\n\nThe Regular Fit Embroidered Semi-Formal Panjabi – Dark Blue represents the pinnacle of contemporary ethnic menswear, blending cultural legacy with modern sartorial tailoring. Designed specifically for discerning gentlemen who value refined aesthetics, this piece stands out with its immaculate structure, comfortable drape, and sophisticated silhouette. Whether you are dressing for Eid festivities, an intimate wedding ceremony, or cultural gatherings, this panjabi effortlessly conveys distinguished taste and timeless heritage.\n\nSpecial Festive Offer: Enjoy an exclusive promotional discount on this signature panjabi. Available for a limited period only.\n\nFabric, Texture & Craftsmanship\n\nExpertly tailored from a 65% Premium Polyester, 35% Combed Cotton blend, this attire offers exceptional breathability, wrinkle resistance, and a silky smooth tactile finish against the skin. The fabric has been specially pre-washed to prevent shrinkage and retain color brilliance through repeated cleans. Subtle weaving textures throughout the garment catch light naturally, highlighting the clean structural silhouette and providing an air of subtle luxury without excessive sheen.\n\nSignature Design Details\n\n• Neckline: Structured mandarin band collar engineered to maintain sharp form throughout long celebratory hours.\n\n• Placket Styling: Elegant front placket featuring artisan embroidery and matched decorative buttons.\n\n• Sleeve Finishing: Full-length tailored sleeves with comfortable cuffs allowing easy rolling and formal wrist styling.\n\n• Cut & Fit: Standard regular fit providing generous torso ease, flattering profile, and mobility for prayers and feasts.\n\n• Functional Utility: Reinforced deep side welt pockets designed to securely hold smartphones, keys, and wallets.\n\nStyling & Pairing Suggestions\n\nTo achieve a classic traditional aesthetic, complement this panjabi with off-white or cream cotton churidar or straight-cut tailored trousers. For casual evenings or semi-formal dinners, pair it with crisp slim-fit chinos or premium raw denim. Complete your refined look with handcrafted leather nagra, kolhapuri sandals, or classic loafers, accented with a minimalist leather wristwatch.\n\nGarment Care & Longevity\n\nTo preserve embroidery luster and fabric vitality, dry cleaning is recommended for best results. Alternatively, gentle hand wash in cold water using mild detergent without bleach. Avoid direct sun exposure during line drying and iron inside out on medium heat setting.\n\nCategory: Panjabi, Semi-Formal Panjabi, Embroidered Panjabi | Standard Fit Guarantee | Authentic Designer Collection",
    "tags": [
      "embroidered-panjabi",
      "panjabi",
      "semi-formal-panjabi",
      "color:Dark Blue",
      "DARK BLUE",
      "Men",
      "Men's Panjabi",
      "Panjabi",
      "Regular Fit",
      "semi formal",
      "Yellow Clothing"
    ],
    "variants": [
      {
        "sku": "PJ-6358-S",
        "size": "S",
        "color": "Dark Blue",
        "price": 2795,
        "stock": 8
      },
      {
        "sku": "PJ-6358-M",
        "size": "M",
        "color": "Dark Blue",
        "price": 2795,
        "stock": 8
      },
      {
        "sku": "PJ-6358-L",
        "size": "L",
        "color": "Dark Blue",
        "price": 2795,
        "stock": 8
      },
      {
        "sku": "PJ-6358-XL",
        "size": "XL",
        "color": "Dark Blue",
        "price": 2795,
        "stock": 8
      },
      {
        "sku": "PJ-6358-XXL",
        "size": "XXL",
        "color": "Dark Blue",
        "price": 2795,
        "stock": 8
      }
    ]
  },
  {
    "id": "pj_6349",
    "tenantId": "panjabi_demo",
    "ownerUid": "demo",
    "status": "ACTIVE",
    "name": "Regular Fit Embroidered Semi-Formal Panjabi – Golden",
    "slug": "regular-fit-embroidered-semi-formal-panjabi-golden",
    "categoryId": "pj_cat_casual_solid_panjabi",
    "categoryName": "Casual & Solid Panjabi",
    "sku": "PJ-6349",
    "regularPrice": 3295,
    "salePrice": 3295,
    "purchaseCost": 2043,
    "stockQty": 24,
    "desktopImage": "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC05534_19c4009c-505f-490b-957f-af71c2d9fc54.jpg",
    "galleryImages": [
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC05534_19c4009c-505f-490b-957f-af71c2d9fc54.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC05572_1505e3f6-1bdc-4900-8731-e1063dba0da1.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC05546_bf92cfbc-b662-4480-b88b-fc40bcce2d0d.jpg"
    ],
    "description": "Product Overview\n\nThe Regular Fit Embroidered Semi-Formal Panjabi – Golden represents the pinnacle of contemporary ethnic menswear, blending cultural legacy with modern sartorial tailoring. Designed specifically for discerning gentlemen who value refined aesthetics, this piece stands out with its immaculate structure, comfortable drape, and sophisticated silhouette. Whether you are dressing for Eid festivities, an intimate wedding ceremony, or cultural gatherings, this panjabi effortlessly conveys distinguished taste and timeless heritage.\n\nFabric, Texture & Craftsmanship\n\nExpertly tailored from a 65% Premium Polyester, 35% Combed Cotton blend, this attire offers exceptional breathability, wrinkle resistance, and a silky smooth tactile finish against the skin. The fabric has been specially pre-washed to prevent shrinkage and retain color brilliance through repeated cleans. Subtle weaving textures throughout the garment catch light naturally, highlighting the clean structural silhouette and providing an air of subtle luxury without excessive sheen.\n\nSignature Design Details\n\n• Neckline: Structured mandarin band collar engineered to maintain sharp form throughout long celebratory hours.\n\n• Placket Styling: Elegant front placket featuring artisan embroidery and matched decorative buttons.\n\n• Sleeve Finishing: Full-length tailored sleeves with comfortable cuffs allowing easy rolling and formal wrist styling.\n\n• Cut & Fit: Standard regular fit providing generous torso ease, flattering profile, and mobility for prayers and feasts.\n\n• Functional Utility: Reinforced deep side welt pockets designed to securely hold smartphones, keys, and wallets.\n\nStyling & Pairing Suggestions\n\nTo achieve a classic traditional aesthetic, complement this panjabi with off-white or cream cotton churidar or straight-cut tailored trousers. For casual evenings or semi-formal dinners, pair it with crisp slim-fit chinos or premium raw denim. Complete your refined look with handcrafted leather nagra, kolhapuri sandals, or classic loafers, accented with a minimalist leather wristwatch.\n\nGarment Care & Longevity\n\nTo preserve embroidery luster and fabric vitality, dry cleaning is recommended for best results. Alternatively, gentle hand wash in cold water using mild detergent without bleach. Avoid direct sun exposure during line drying and iron inside out on medium heat setting.\n\nCategory: Panjabi, Semi-Formal Panjabi, Embroidered Panjabi | Standard Fit Guarantee | Authentic Designer Collection",
    "tags": [
      "casual-solid-panjabi",
      "embroidered-panjabi",
      "panjabi",
      "semi-formal-panjabi",
      "color:Golden",
      "embroidered",
      "GOLDEN",
      "Men",
      "Men's Panjabi",
      "Panjabi",
      "Regular Fit",
      "semi formal",
      "Yellow Clothing"
    ],
    "variants": [
      {
        "sku": "PJ-6349-S",
        "size": "S",
        "color": "Golden",
        "price": 3295,
        "stock": 8
      },
      {
        "sku": "PJ-6349-M",
        "size": "M",
        "color": "Golden",
        "price": 3295,
        "stock": 8
      },
      {
        "sku": "PJ-6349-L",
        "size": "L",
        "color": "Golden",
        "price": 3295,
        "stock": 8
      },
      {
        "sku": "PJ-6349-XL",
        "size": "XL",
        "color": "Golden",
        "price": 3295,
        "stock": 8
      },
      {
        "sku": "PJ-6349-XXL",
        "size": "XXL",
        "color": "Golden",
        "price": 3295,
        "stock": 8
      }
    ]
  },
  {
    "id": "pj_6340",
    "tenantId": "panjabi_demo",
    "ownerUid": "demo",
    "status": "ACTIVE",
    "name": "Regular Fit Embroidered Formal Panjabi – Deep Teal",
    "slug": "regular-fit-embroidered-formal-panjabi-deep-teal",
    "categoryId": "pj_cat_embroidered_panjabi",
    "categoryName": "Embroidered Panjabi",
    "sku": "PJ-6340",
    "regularPrice": 4795,
    "salePrice": 4195,
    "purchaseCost": 2601,
    "stockQty": 24,
    "desktopImage": "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC05223_b62ea485-5558-4b17-b197-b33bb14d3687.jpg",
    "galleryImages": [
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC05223_b62ea485-5558-4b17-b197-b33bb14d3687.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC05262_2320e310-7a28-4e1e-8daf-593c39c819dd.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC05225_1cb0d18a-a8ae-4aad-b6b6-fb2aac35b5c2.jpg"
    ],
    "description": "Product Overview\n\nThe Regular Fit Embroidered Formal Panjabi – Deep Teal represents the pinnacle of contemporary ethnic menswear, blending cultural legacy with modern sartorial tailoring. Designed specifically for discerning gentlemen who value refined aesthetics, this piece stands out with its immaculate structure, comfortable drape, and sophisticated silhouette. Whether you are dressing for Eid festivities, an intimate wedding ceremony, or cultural gatherings, this panjabi effortlessly conveys distinguished taste and timeless heritage.\n\nSpecial Festive Offer: Enjoy an exclusive promotional discount on this signature panjabi. Available for a limited period only.\n\nFabric, Texture & Craftsmanship\n\nExpertly tailored from a 65% Premium Polyester, 35% Combed Cotton blend, this attire offers exceptional breathability, wrinkle resistance, and a silky smooth tactile finish against the skin. The fabric has been specially pre-washed to prevent shrinkage and retain color brilliance through repeated cleans. Subtle weaving textures throughout the garment catch light naturally, highlighting the clean structural silhouette and providing an air of subtle luxury without excessive sheen.\n\nSignature Design Details\n\n• Neckline: Structured mandarin band collar engineered to maintain sharp form throughout long celebratory hours.\n\n• Placket Styling: Elegant front placket featuring artisan embroidery and matched decorative buttons.\n\n• Sleeve Finishing: Full-length tailored sleeves with comfortable cuffs allowing easy rolling and formal wrist styling.\n\n• Cut & Fit: Standard regular fit providing generous torso ease, flattering profile, and mobility for prayers and feasts.\n\n• Functional Utility: Reinforced deep side welt pockets designed to securely hold smartphones, keys, and wallets.\n\nStyling & Pairing Suggestions\n\nTo achieve a classic traditional aesthetic, complement this panjabi with off-white or cream cotton churidar or straight-cut tailored trousers. For casual evenings or semi-formal dinners, pair it with crisp slim-fit chinos or premium raw denim. Complete your refined look with handcrafted leather nagra, kolhapuri sandals, or classic loafers, accented with a minimalist leather wristwatch.\n\nGarment Care & Longevity\n\nTo preserve embroidery luster and fabric vitality, dry cleaning is recommended for best results. Alternatively, gentle hand wash in cold water using mild detergent without bleach. Avoid direct sun exposure during line drying and iron inside out on medium heat setting.\n\nCategory: Panjabi, Formal Panjabi, Embroidered Panjabi | Standard Fit Guarantee | Authentic Designer Collection",
    "tags": [
      "embroidered-panjabi",
      "formal-panjabi",
      "panjabi",
      "color:Deep Teal",
      "DEEP TEAL",
      "Formal",
      "Men",
      "Men's Panjabi",
      "oos-track",
      "Panjabi",
      "Regular Fit",
      "Yellow Clothing"
    ],
    "variants": [
      {
        "sku": "PJ-6340-S",
        "size": "S",
        "color": "Deep Teal",
        "price": 4195,
        "stock": 8
      },
      {
        "sku": "PJ-6340-M",
        "size": "M",
        "color": "Deep Teal",
        "price": 4195,
        "stock": 8
      },
      {
        "sku": "PJ-6340-L",
        "size": "L",
        "color": "Deep Teal",
        "price": 4195,
        "stock": 8
      },
      {
        "sku": "PJ-6340-XL",
        "size": "XL",
        "color": "Deep Teal",
        "price": 4195,
        "stock": 8
      },
      {
        "sku": "PJ-6340-XXL",
        "size": "XXL",
        "color": "Deep Teal",
        "price": 4195,
        "stock": 8
      }
    ]
  },
  {
    "id": "pj_6331",
    "tenantId": "panjabi_demo",
    "ownerUid": "demo",
    "status": "ACTIVE",
    "name": "Regular Fit Embroidered Semi-Formal Panjabi – Green",
    "slug": "regular-fit-embroidered-semi-formal-panjabi-green",
    "categoryId": "pj_cat_embroidered_panjabi",
    "categoryName": "Embroidered Panjabi",
    "sku": "PJ-6331",
    "regularPrice": 3095,
    "salePrice": 3095,
    "purchaseCost": 1919,
    "stockQty": 24,
    "desktopImage": "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC05328.jpg",
    "galleryImages": [
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC05328.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC05359_da64c139-5fe5-4bd8-9dc0-405ff84a2ac6.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC05336_e12e5f53-6b02-4154-97a1-44c62e3cd594.jpg"
    ],
    "description": "Product Overview\n\nThe Regular Fit Embroidered Semi-Formal Panjabi – Green represents the pinnacle of contemporary ethnic menswear, blending cultural legacy with modern sartorial tailoring. Designed specifically for discerning gentlemen who value refined aesthetics, this piece stands out with its immaculate structure, comfortable drape, and sophisticated silhouette. Whether you are dressing for Eid festivities, an intimate wedding ceremony, or cultural gatherings, this panjabi effortlessly conveys distinguished taste and timeless heritage.\n\nFabric, Texture & Craftsmanship\n\nExpertly tailored from a 65% Premium Polyester, 35% Combed Cotton blend, this attire offers exceptional breathability, wrinkle resistance, and a silky smooth tactile finish against the skin. The fabric has been specially pre-washed to prevent shrinkage and retain color brilliance through repeated cleans. Subtle weaving textures throughout the garment catch light naturally, highlighting the clean structural silhouette and providing an air of subtle luxury without excessive sheen.\n\nSignature Design Details\n\n• Neckline: Structured mandarin band collar engineered to maintain sharp form throughout long celebratory hours.\n\n• Placket Styling: Elegant front placket featuring artisan embroidery and matched decorative buttons.\n\n• Sleeve Finishing: Full-length tailored sleeves with comfortable cuffs allowing easy rolling and formal wrist styling.\n\n• Cut & Fit: Standard regular fit providing generous torso ease, flattering profile, and mobility for prayers and feasts.\n\n• Functional Utility: Reinforced deep side welt pockets designed to securely hold smartphones, keys, and wallets.\n\nStyling & Pairing Suggestions\n\nTo achieve a classic traditional aesthetic, complement this panjabi with off-white or cream cotton churidar or straight-cut tailored trousers. For casual evenings or semi-formal dinners, pair it with crisp slim-fit chinos or premium raw denim. Complete your refined look with handcrafted leather nagra, kolhapuri sandals, or classic loafers, accented with a minimalist leather wristwatch.\n\nGarment Care & Longevity\n\nTo preserve embroidery luster and fabric vitality, dry cleaning is recommended for best results. Alternatively, gentle hand wash in cold water using mild detergent without bleach. Avoid direct sun exposure during line drying and iron inside out on medium heat setting.\n\nCategory: Panjabi, Semi-Formal Panjabi, Embroidered Panjabi | Standard Fit Guarantee | Authentic Designer Collection",
    "tags": [
      "embroidered-panjabi",
      "panjabi",
      "semi-formal-panjabi",
      "color:Green",
      "GREEN",
      "Men",
      "Men's Panjabi",
      "Panjabi",
      "Regular Fit",
      "semi formal",
      "Yellow Clothing"
    ],
    "variants": [
      {
        "sku": "PJ-6331-S",
        "size": "S",
        "color": "Green",
        "price": 3095,
        "stock": 8
      },
      {
        "sku": "PJ-6331-M",
        "size": "M",
        "color": "Green",
        "price": 3095,
        "stock": 8
      },
      {
        "sku": "PJ-6331-L",
        "size": "L",
        "color": "Green",
        "price": 3095,
        "stock": 8
      },
      {
        "sku": "PJ-6331-XL",
        "size": "XL",
        "color": "Green",
        "price": 3095,
        "stock": 8
      },
      {
        "sku": "PJ-6331-XXL",
        "size": "XXL",
        "color": "Green",
        "price": 3095,
        "stock": 8
      }
    ]
  },
  {
    "id": "pj_6322",
    "tenantId": "panjabi_demo",
    "ownerUid": "demo",
    "status": "ACTIVE",
    "name": "Regular Fit Printed Panjabi – Navy Blue",
    "slug": "regular-fit-printed-panjabi-navy-blue",
    "categoryId": "pj_cat_printed_panjabi",
    "categoryName": "Printed Panjabi",
    "sku": "PJ-6322",
    "regularPrice": 2395,
    "salePrice": 2395,
    "purchaseCost": 1485,
    "stockQty": 24,
    "desktopImage": "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC08129_347fe363-f7e7-4a0c-9b1d-06d6f3ff559e.jpg",
    "galleryImages": [
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC08129_347fe363-f7e7-4a0c-9b1d-06d6f3ff559e.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC8177.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC08150.jpg"
    ],
    "description": "Product Overview\n\nThe Regular Fit Printed Panjabi – Navy Blue represents the pinnacle of contemporary ethnic menswear, blending cultural legacy with modern sartorial tailoring. Designed specifically for discerning gentlemen who value refined aesthetics, this piece stands out with its immaculate structure, comfortable drape, and sophisticated silhouette. Whether you are dressing for Eid festivities, an intimate wedding ceremony, or cultural gatherings, this panjabi effortlessly conveys distinguished taste and timeless heritage.\n\nFabric, Texture & Craftsmanship\n\nExpertly tailored from a 100% Breathable Fine Cotton, this attire offers exceptional breathability, wrinkle resistance, and a silky smooth tactile finish against the skin. The fabric has been specially pre-washed to prevent shrinkage and retain color brilliance through repeated cleans. Subtle weaving textures throughout the garment catch light naturally, highlighting the clean structural silhouette and providing an air of subtle luxury without excessive sheen.\n\nSignature Design Details\n\n• Neckline: Structured mandarin band collar engineered to maintain sharp form throughout long celebratory hours.\n\n• Placket Styling: Elegant front placket featuring artisan embroidery and matched decorative buttons.\n\n• Sleeve Finishing: Full-length tailored sleeves with comfortable cuffs allowing easy rolling and formal wrist styling.\n\n• Cut & Fit: Standard regular fit providing generous torso ease, flattering profile, and mobility for prayers and feasts.\n\n• Functional Utility: Reinforced deep side welt pockets designed to securely hold smartphones, keys, and wallets.\n\nStyling & Pairing Suggestions\n\nTo achieve a classic traditional aesthetic, complement this panjabi with off-white or cream cotton churidar or straight-cut tailored trousers. For casual evenings or semi-formal dinners, pair it with crisp slim-fit chinos or premium raw denim. Complete your refined look with handcrafted leather nagra, kolhapuri sandals, or classic loafers, accented with a minimalist leather wristwatch.\n\nGarment Care & Longevity\n\nTo preserve embroidery luster and fabric vitality, dry cleaning is recommended for best results. Alternatively, gentle hand wash in cold water using mild detergent without bleach. Avoid direct sun exposure during line drying and iron inside out on medium heat setting.\n\nCategory: Panjabi, Printed Panjabi | Standard Fit Guarantee | Authentic Designer Collection",
    "tags": [
      "panjabi",
      "printed-panjabi",
      "color:Navy Blue",
      "Men",
      "Men's Panjabi",
      "NAVY BLUE",
      "oos-track",
      "Panjabi",
      "Regular Fit",
      "Yellow Clothing"
    ],
    "variants": [
      {
        "sku": "PJ-6322-S",
        "size": "S",
        "color": "Navy Blue",
        "price": 2395,
        "stock": 8
      },
      {
        "sku": "PJ-6322-M",
        "size": "M",
        "color": "Navy Blue",
        "price": 2395,
        "stock": 8
      },
      {
        "sku": "PJ-6322-L",
        "size": "L",
        "color": "Navy Blue",
        "price": 2395,
        "stock": 8
      },
      {
        "sku": "PJ-6322-XL",
        "size": "XL",
        "color": "Navy Blue",
        "price": 2395,
        "stock": 8
      },
      {
        "sku": "PJ-6322-XXL",
        "size": "XXL",
        "color": "Navy Blue",
        "price": 2395,
        "stock": 8
      }
    ]
  },
  {
    "id": "pj_6313",
    "tenantId": "panjabi_demo",
    "ownerUid": "demo",
    "status": "ACTIVE",
    "name": "Regular Fit Embroidered Formal Panjabi – Rich Black",
    "slug": "regular-fit-embroidered-formal-panjabi-rich-black",
    "categoryId": "pj_cat_embroidered_panjabi",
    "categoryName": "Embroidered Panjabi",
    "sku": "PJ-6313",
    "regularPrice": 5495,
    "salePrice": 4850,
    "purchaseCost": 3007,
    "stockQty": 24,
    "desktopImage": "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC08064.jpg",
    "galleryImages": [
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC08064.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC08079_d694b3f6-04f0-4ab7-b4a5-7f66bd839781.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC08057.jpg"
    ],
    "description": "Product Overview\n\nThe Regular Fit Embroidered Formal Panjabi – Rich Black represents the pinnacle of contemporary ethnic menswear, blending cultural legacy with modern sartorial tailoring. Designed specifically for discerning gentlemen who value refined aesthetics, this piece stands out with its immaculate structure, comfortable drape, and sophisticated silhouette. Whether you are dressing for Eid festivities, an intimate wedding ceremony, or cultural gatherings, this panjabi effortlessly conveys distinguished taste and timeless heritage.\n\nSpecial Festive Offer: Enjoy an exclusive promotional discount on this signature panjabi. Available for a limited period only.\n\nFabric, Texture & Craftsmanship\n\nExpertly tailored from a 65% Premium Polyester, 35% Combed Cotton blend, this attire offers exceptional breathability, wrinkle resistance, and a silky smooth tactile finish against the skin. The fabric has been specially pre-washed to prevent shrinkage and retain color brilliance through repeated cleans. Subtle weaving textures throughout the garment catch light naturally, highlighting the clean structural silhouette and providing an air of subtle luxury without excessive sheen.\n\nSignature Design Details\n\n• Neckline: Structured mandarin band collar engineered to maintain sharp form throughout long celebratory hours.\n\n• Placket Styling: Elegant front placket featuring artisan embroidery and matched decorative buttons.\n\n• Sleeve Finishing: Full-length tailored sleeves with comfortable cuffs allowing easy rolling and formal wrist styling.\n\n• Cut & Fit: Standard regular fit providing generous torso ease, flattering profile, and mobility for prayers and feasts.\n\n• Functional Utility: Reinforced deep side welt pockets designed to securely hold smartphones, keys, and wallets.\n\nStyling & Pairing Suggestions\n\nTo achieve a classic traditional aesthetic, complement this panjabi with off-white or cream cotton churidar or straight-cut tailored trousers. For casual evenings or semi-formal dinners, pair it with crisp slim-fit chinos or premium raw denim. Complete your refined look with handcrafted leather nagra, kolhapuri sandals, or classic loafers, accented with a minimalist leather wristwatch.\n\nGarment Care & Longevity\n\nTo preserve embroidery luster and fabric vitality, dry cleaning is recommended for best results. Alternatively, gentle hand wash in cold water using mild detergent without bleach. Avoid direct sun exposure during line drying and iron inside out on medium heat setting.\n\nCategory: Panjabi, Formal Panjabi, Embroidered Panjabi | Standard Fit Guarantee | Authentic Designer Collection",
    "tags": [
      "embroidered-panjabi",
      "formal-panjabi",
      "panjabi",
      "color:Rich Black",
      "Men",
      "Men's Panjabi",
      "Panjabi",
      "Regular Fit",
      "RICH BLACK",
      "Yellow Clothing"
    ],
    "variants": [
      {
        "sku": "PJ-6313-S",
        "size": "S",
        "color": "Rich Black",
        "price": 4850,
        "stock": 8
      },
      {
        "sku": "PJ-6313-M",
        "size": "M",
        "color": "Rich Black",
        "price": 4850,
        "stock": 8
      },
      {
        "sku": "PJ-6313-L",
        "size": "L",
        "color": "Rich Black",
        "price": 4850,
        "stock": 8
      },
      {
        "sku": "PJ-6313-XL",
        "size": "XL",
        "color": "Rich Black",
        "price": 4850,
        "stock": 8
      },
      {
        "sku": "PJ-6313-XXL",
        "size": "XXL",
        "color": "Rich Black",
        "price": 4850,
        "stock": 8
      }
    ]
  },
  {
    "id": "pj_6304",
    "tenantId": "panjabi_demo",
    "ownerUid": "demo",
    "status": "ACTIVE",
    "name": "Regular Fit Embroidered Formal Panjabi – Charcoal Gray",
    "slug": "regular-fit-embroidered-formal-panjabi-charcoal-gray",
    "categoryId": "pj_cat_embroidered_panjabi",
    "categoryName": "Embroidered Panjabi",
    "sku": "PJ-6304",
    "regularPrice": 4995,
    "salePrice": 4995,
    "purchaseCost": 3097,
    "stockQty": 24,
    "desktopImage": "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC08094_b19d5b12-20ef-41e9-af4b-6df77302db54.jpg",
    "galleryImages": [
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC08094_b19d5b12-20ef-41e9-af4b-6df77302db54.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC08110_d78cc1d8-7219-4626-ab9f-c4e20a2036c3.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC08091_77ec57c8-19d1-468e-8da7-39d2411784cd.jpg"
    ],
    "description": "Product Overview\n\nThe Regular Fit Embroidered Formal Panjabi – Charcoal Gray represents the pinnacle of contemporary ethnic menswear, blending cultural legacy with modern sartorial tailoring. Designed specifically for discerning gentlemen who value refined aesthetics, this piece stands out with its immaculate structure, comfortable drape, and sophisticated silhouette. Whether you are dressing for Eid festivities, an intimate wedding ceremony, or cultural gatherings, this panjabi effortlessly conveys distinguished taste and timeless heritage.\n\nFabric, Texture & Craftsmanship\n\nExpertly tailored from a 65% Premium Polyester, 35% Combed Cotton blend, this attire offers exceptional breathability, wrinkle resistance, and a silky smooth tactile finish against the skin. The fabric has been specially pre-washed to prevent shrinkage and retain color brilliance through repeated cleans. Subtle weaving textures throughout the garment catch light naturally, highlighting the clean structural silhouette and providing an air of subtle luxury without excessive sheen.\n\nSignature Design Details\n\n• Neckline: Structured mandarin band collar engineered to maintain sharp form throughout long celebratory hours.\n\n• Placket Styling: Elegant front placket featuring artisan embroidery and matched decorative buttons.\n\n• Sleeve Finishing: Full-length tailored sleeves with comfortable cuffs allowing easy rolling and formal wrist styling.\n\n• Cut & Fit: Standard regular fit providing generous torso ease, flattering profile, and mobility for prayers and feasts.\n\n• Functional Utility: Reinforced deep side welt pockets designed to securely hold smartphones, keys, and wallets.\n\nStyling & Pairing Suggestions\n\nTo achieve a classic traditional aesthetic, complement this panjabi with off-white or cream cotton churidar or straight-cut tailored trousers. For casual evenings or semi-formal dinners, pair it with crisp slim-fit chinos or premium raw denim. Complete your refined look with handcrafted leather nagra, kolhapuri sandals, or classic loafers, accented with a minimalist leather wristwatch.\n\nGarment Care & Longevity\n\nTo preserve embroidery luster and fabric vitality, dry cleaning is recommended for best results. Alternatively, gentle hand wash in cold water using mild detergent without bleach. Avoid direct sun exposure during line drying and iron inside out on medium heat setting.\n\nCategory: Panjabi, Formal Panjabi, Embroidered Panjabi | Standard Fit Guarantee | Authentic Designer Collection",
    "tags": [
      "embroidered-panjabi",
      "formal-panjabi",
      "panjabi",
      "color:Charcoal Gray",
      "CHARCOAL GRAY",
      "Men",
      "Men's Panjabi",
      "MIDNIGHT BLUE",
      "Panjabi",
      "Regular Fit",
      "Yellow Clothing"
    ],
    "variants": [
      {
        "sku": "PJ-6304-S",
        "size": "S",
        "color": "Charcoal Gray",
        "price": 4995,
        "stock": 8
      },
      {
        "sku": "PJ-6304-M",
        "size": "M",
        "color": "Charcoal Gray",
        "price": 4995,
        "stock": 8
      },
      {
        "sku": "PJ-6304-L",
        "size": "L",
        "color": "Charcoal Gray",
        "price": 4995,
        "stock": 8
      },
      {
        "sku": "PJ-6304-XL",
        "size": "XL",
        "color": "Charcoal Gray",
        "price": 4995,
        "stock": 8
      },
      {
        "sku": "PJ-6304-XXL",
        "size": "XXL",
        "color": "Charcoal Gray",
        "price": 4995,
        "stock": 8
      }
    ]
  },
  {
    "id": "pj_6295",
    "tenantId": "panjabi_demo",
    "ownerUid": "demo",
    "status": "ACTIVE",
    "name": "Regular Fit Embroidered Formal Panjabi – Wine Brown",
    "slug": "regular-fit-embroidered-formal-panjabi-wine-brown",
    "categoryId": "pj_cat_casual_solid_panjabi",
    "categoryName": "Casual & Solid Panjabi",
    "sku": "PJ-6295",
    "regularPrice": 5995,
    "salePrice": 5995,
    "purchaseCost": 3717,
    "stockQty": 24,
    "desktopImage": "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC03346.jpg",
    "galleryImages": [
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC03346.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC03366.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC03351_a8a0e91b-a598-46c8-939d-1d5c55886b84.jpg"
    ],
    "description": "Product Overview\n\nThe Regular Fit Embroidered Formal Panjabi – Wine Brown represents the pinnacle of contemporary ethnic menswear, blending cultural legacy with modern sartorial tailoring. Designed specifically for discerning gentlemen who value refined aesthetics, this piece stands out with its immaculate structure, comfortable drape, and sophisticated silhouette. Whether you are dressing for Eid festivities, an intimate wedding ceremony, or cultural gatherings, this panjabi effortlessly conveys distinguished taste and timeless heritage.\n\nFabric, Texture & Craftsmanship\n\nExpertly tailored from a 65% Premium Polyester, 35% Combed Cotton blend, this attire offers exceptional breathability, wrinkle resistance, and a silky smooth tactile finish against the skin. The fabric has been specially pre-washed to prevent shrinkage and retain color brilliance through repeated cleans. Subtle weaving textures throughout the garment catch light naturally, highlighting the clean structural silhouette and providing an air of subtle luxury without excessive sheen.\n\nSignature Design Details\n\n• Neckline: Structured mandarin band collar engineered to maintain sharp form throughout long celebratory hours.\n\n• Placket Styling: Elegant front placket featuring artisan embroidery and matched decorative buttons.\n\n• Sleeve Finishing: Full-length tailored sleeves with comfortable cuffs allowing easy rolling and formal wrist styling.\n\n• Cut & Fit: Standard regular fit providing generous torso ease, flattering profile, and mobility for prayers and feasts.\n\n• Functional Utility: Reinforced deep side welt pockets designed to securely hold smartphones, keys, and wallets.\n\nStyling & Pairing Suggestions\n\nTo achieve a classic traditional aesthetic, complement this panjabi with off-white or cream cotton churidar or straight-cut tailored trousers. For casual evenings or semi-formal dinners, pair it with crisp slim-fit chinos or premium raw denim. Complete your refined look with handcrafted leather nagra, kolhapuri sandals, or classic loafers, accented with a minimalist leather wristwatch.\n\nGarment Care & Longevity\n\nTo preserve embroidery luster and fabric vitality, dry cleaning is recommended for best results. Alternatively, gentle hand wash in cold water using mild detergent without bleach. Avoid direct sun exposure during line drying and iron inside out on medium heat setting.\n\nCategory: Panjabi, Formal Panjabi, Embroidered Panjabi | Standard Fit Guarantee | Authentic Designer Collection",
    "tags": [
      "casual-solid-panjabi",
      "embroidered-panjabi",
      "formal-panjabi",
      "panjabi",
      "color:Wine Brown",
      "Men",
      "Men's Panjabi",
      "Panjabi",
      "Regular Fit",
      "WINE BROWN",
      "Yellow Clothing"
    ],
    "variants": [
      {
        "sku": "PJ-6295-S",
        "size": "S",
        "color": "Wine Brown",
        "price": 5995,
        "stock": 8
      },
      {
        "sku": "PJ-6295-M",
        "size": "M",
        "color": "Wine Brown",
        "price": 5995,
        "stock": 8
      },
      {
        "sku": "PJ-6295-L",
        "size": "L",
        "color": "Wine Brown",
        "price": 5995,
        "stock": 8
      },
      {
        "sku": "PJ-6295-XL",
        "size": "XL",
        "color": "Wine Brown",
        "price": 5995,
        "stock": 8
      },
      {
        "sku": "PJ-6295-XXL",
        "size": "XXL",
        "color": "Wine Brown",
        "price": 5995,
        "stock": 8
      }
    ]
  },
  {
    "id": "pj_6286",
    "tenantId": "panjabi_demo",
    "ownerUid": "demo",
    "status": "ACTIVE",
    "name": "Regular Fit Embroidered Formal Panjabi – Wine Red",
    "slug": "regular-fit-embroidered-formal-panjabi-wine-red",
    "categoryId": "pj_cat_embroidered_panjabi",
    "categoryName": "Embroidered Panjabi",
    "sku": "PJ-6286",
    "regularPrice": 4795,
    "salePrice": 4195,
    "purchaseCost": 2601,
    "stockQty": 24,
    "desktopImage": "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC03247_bf2bfcfb-79aa-4d82-9c0a-3c4cf1f5115f-1.jpg",
    "galleryImages": [
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC03247_bf2bfcfb-79aa-4d82-9c0a-3c4cf1f5115f-1.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC03281_f21311f1-c49b-4a29-8464-b888f7f6ba69-1.jpg",
      "https://panjabi.borbila.net/wp-content/uploads/2026/11/DSC03252_d457ef55-2686-47e7-956b-cf6fd279675b.jpg"
    ],
    "description": "Product Overview\n\nThe Regular Fit Embroidered Formal Panjabi – Wine Red represents the pinnacle of contemporary ethnic menswear, blending cultural legacy with modern sartorial tailoring. Designed specifically for discerning gentlemen who value refined aesthetics, this piece stands out with its immaculate structure, comfortable drape, and sophisticated silhouette. Whether you are dressing for Eid festivities, an intimate wedding ceremony, or cultural gatherings, this panjabi effortlessly conveys distinguished taste and timeless heritage.\n\nSpecial Festive Offer: Enjoy an exclusive promotional discount on this signature panjabi. Available for a limited period only.\n\nFabric, Texture & Craftsmanship\n\nExpertly tailored from a 65% Premium Polyester, 35% Combed Cotton blend, this attire offers exceptional breathability, wrinkle resistance, and a silky smooth tactile finish against the skin. The fabric has been specially pre-washed to prevent shrinkage and retain color brilliance through repeated cleans. Subtle weaving textures throughout the garment catch light naturally, highlighting the clean structural silhouette and providing an air of subtle luxury without excessive sheen.\n\nSignature Design Details\n\n• Neckline: Structured mandarin band collar engineered to maintain sharp form throughout long celebratory hours.\n\n• Placket Styling: Elegant front placket featuring artisan embroidery and matched decorative buttons.\n\n• Sleeve Finishing: Full-length tailored sleeves with comfortable cuffs allowing easy rolling and formal wrist styling.\n\n• Cut & Fit: Standard regular fit providing generous torso ease, flattering profile, and mobility for prayers and feasts.\n\n• Functional Utility: Reinforced deep side welt pockets designed to securely hold smartphones, keys, and wallets.\n\nStyling & Pairing Suggestions\n\nTo achieve a classic traditional aesthetic, complement this panjabi with off-white or cream cotton churidar or straight-cut tailored trousers. For casual evenings or semi-formal dinners, pair it with crisp slim-fit chinos or premium raw denim. Complete your refined look with handcrafted leather nagra, kolhapuri sandals, or classic loafers, accented with a minimalist leather wristwatch.\n\nGarment Care & Longevity\n\nTo preserve embroidery luster and fabric vitality, dry cleaning is recommended for best results. Alternatively, gentle hand wash in cold water using mild detergent without bleach. Avoid direct sun exposure during line drying and iron inside out on medium heat setting.\n\nCategory: Panjabi, Formal Panjabi, Embroidered Panjabi | Standard Fit Guarantee | Authentic Designer Collection",
    "tags": [
      "embroidered-panjabi",
      "formal-panjabi",
      "panjabi",
      "color:Wine Red",
      "Men",
      "Men's Panjabi",
      "Panjabi",
      "Regular Fit",
      "WINE RED",
      "Yellow Clothing"
    ],
    "variants": [
      {
        "sku": "PJ-6286-S",
        "size": "S",
        "color": "Wine Red",
        "price": 4195,
        "stock": 8
      },
      {
        "sku": "PJ-6286-M",
        "size": "M",
        "color": "Wine Red",
        "price": 4195,
        "stock": 8
      },
      {
        "sku": "PJ-6286-L",
        "size": "L",
        "color": "Wine Red",
        "price": 4195,
        "stock": 8
      },
      {
        "sku": "PJ-6286-XL",
        "size": "XL",
        "color": "Wine Red",
        "price": 4195,
        "stock": 8
      },
      {
        "sku": "PJ-6286-XXL",
        "size": "XXL",
        "color": "Wine Red",
        "price": 4195,
        "stock": 8
      }
    ]
  }
];
