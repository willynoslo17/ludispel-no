/* Nordic supplier bridge: CJ / Printify / Gelato / Printful catalogs load in parallel and are shown together as one
   storefront grid ("Alle produkter"). Each source is rendered as soon as it arrives; supplier data stays internal. */
(function () {
  "use strict";

  const ENDPOINTS = {
    cj: "/api/cj-products",
    printify: "/api/printify-products",
    gelato: "/api/gelato-products",
    printful: "/api/printful-products"
  };
  /** CJ search keywords → Printify/Gelato/Printful sector keys */
  const POD_QUERY_ALIAS = {
    "phone accessories": "electronics",
    "mobile accessories": "electronics",
    "computer accessories": "electronics",
    "smart home": "electronics",
    "wearable technology": "electronics",
    "wearables": "electronics",
    "educational toys": "toys",
    "montessori toys": "toys",
    "stem toys": "toys",
    "baby toys": "toys",
    "hair care": "beauty",
    "skincare": "beauty",
    "perfume": "beauty",
    "facial": "beauty",
    "cosmetic": "beauty"
  };
  function podQuery(q) {
    const key = String(q || "").toLowerCase();
    return POD_QUERY_ALIAS[key] || key;
  }
  const LOCAL_FILES = {
    cj: "catalog/selected-products.json",
    printify: "catalog/printify-selected.json",
    printifyFallback: "catalog/printify-products.json",
    gelato: "catalog/gelato-products.json",
    printful: "catalog/printful-products.json"
  };
  const ID_BASE = { cj: 10001, printify: 20001, gelato: 30001, printful: 40001 };
  /** A slow supplier endpoint never blocks the grid: after this many ms its local fallback is used instead. */
  const SOURCE_TIMEOUT_MS = 8000;
  /** Gelato (live prices from the Gelato API) loads in the background and may take longer; it never delays readiness. */
  const BACKGROUND_TIMEOUT_MS = 30000;
  const BACKGROUND_SOURCES = ["gelato"];
  /* Owner decision 2026-10-17: only the store's real CJ products are shown; Printify/Gelato/Printful (POD merch) are off. */
  /* 2026-12-08: Willy approved publishing Ludispel's 16 EU-printed Printify products with the store's own design, INCLUDING the mugs. Printify is on, but only for the ids in PRINTIFY_ALLOW. */
  const SOURCE_ORDER = ["cj", "printify"];
  /* Explicit allow-list (08.12): EU print location only (Germany / Czech Republic). Any other Printify item (e.g. unpriced rows) stays invisible. */
  const PRINTIFY_ALLOW = new Set(["pfy-suv-ludispel-alpaca-alce-1016", "pfy-suv-ludispel-alpaca-alce-145-s", "pfy-suv-ludispel-alpaca-alce-145-m", "pfy-suv-ludispel-alpaca-alce-145-l", "pfy-suv-ludispel-alpaca-alce-145-xl", "pfy-suv-ludispel-alpaca-alce-157-xs", "pfy-suv-ludispel-alpaca-alce-157-s", "pfy-suv-ludispel-alpaca-alce-157-m", "pfy-suv-ludispel-alpaca-alce-157-l", "pfy-suv-ludispel-alpaca-alce-157-xl", "pfy-suv-ludispel-alpaca-alce-441", "pfy-suv-ludispel-alpaca-alce-443", "pfy-suv-ludispel-alpaca-alce-475", "pfy-suv-ludispel-alpaca-alce-476", "pfy-suv-ludispel-alpaca-alce-731", "pfy-suv-ludispel-banderas-escandinavas-1016", "pfy-suv-ludispel-banderas-escandinavas-145-s", "pfy-suv-ludispel-banderas-escandinavas-145-m", "pfy-suv-ludispel-banderas-escandinavas-145-l", "pfy-suv-ludispel-banderas-escandinavas-145-xl", "pfy-suv-ludispel-banderas-escandinavas-157-xs", "pfy-suv-ludispel-banderas-escandinavas-157-s", "pfy-suv-ludispel-banderas-escandinavas-157-m", "pfy-suv-ludispel-banderas-escandinavas-157-l", "pfy-suv-ludispel-banderas-escandinavas-157-xl", "pfy-suv-ludispel-banderas-escandinavas-441", "pfy-suv-ludispel-banderas-escandinavas-443", "pfy-suv-ludispel-banderas-escandinavas-475", "pfy-suv-ludispel-banderas-escandinavas-476", "pfy-suv-ludispel-banderas-escandinavas-731", "pfy-suv-ludispel-navidad-1016", "pfy-suv-ludispel-navidad-145-s", "pfy-suv-ludispel-navidad-145-m", "pfy-suv-ludispel-navidad-145-l", "pfy-suv-ludispel-navidad-145-xl", "pfy-suv-ludispel-navidad-157-xs", "pfy-suv-ludispel-navidad-157-s", "pfy-suv-ludispel-navidad-157-m", "pfy-suv-ludispel-navidad-157-l", "pfy-suv-ludispel-navidad-157-xl", "pfy-suv-ludispel-navidad-441", "pfy-suv-ludispel-navidad-443", "pfy-suv-ludispel-navidad-475", "pfy-suv-ludispel-navidad-476", "pfy-suv-ludispel-navidad-731", "pfy-suv-ludispel-troll-1016", "pfy-suv-ludispel-troll-145-s", "pfy-suv-ludispel-troll-145-m", "pfy-suv-ludispel-troll-145-l", "pfy-suv-ludispel-troll-145-xl", "pfy-suv-ludispel-troll-157-xs", "pfy-suv-ludispel-troll-157-s", "pfy-suv-ludispel-troll-157-m", "pfy-suv-ludispel-troll-157-l", "pfy-suv-ludispel-troll-157-xl", "pfy-suv-ludispel-troll-441", "pfy-suv-ludispel-troll-443", "pfy-suv-ludispel-troll-475", "pfy-suv-ludispel-troll-476", "pfy-suv-ludispel-troll-731", "pfy-suv-ludispel-vicuna-reno-1016", "pfy-suv-ludispel-vicuna-reno-145-s", "pfy-suv-ludispel-vicuna-reno-145-m", "pfy-suv-ludispel-vicuna-reno-145-l", "pfy-suv-ludispel-vicuna-reno-145-xl", "pfy-suv-ludispel-vicuna-reno-157-xs", "pfy-suv-ludispel-vicuna-reno-157-s", "pfy-suv-ludispel-vicuna-reno-157-m", "pfy-suv-ludispel-vicuna-reno-157-l", "pfy-suv-ludispel-vicuna-reno-157-xl", "pfy-suv-ludispel-vicuna-reno-441", "pfy-suv-ludispel-vicuna-reno-443", "pfy-suv-ludispel-vicuna-reno-475", "pfy-suv-ludispel-vicuna-reno-476", "pfy-suv-ludispel-vicuna-reno-731", "pfy-kids-mug-std", "pfy-kids-mug-eu", "pfy-kids-tote", "pfy-kids-poster-art", "pfy-kids-poster-type", "pfy-kids-journal", "pfy-kids-sticker", "pfy-kids-kids-tee-xs", "pfy-kids-kids-tee-s", "pfy-kids-kids-tee-m", "pfy-kids-kids-tee-l", "pfy-kids-kids-tee-xl", "pfy-kids-tee-white-s", "pfy-kids-tee-white-m", "pfy-kids-tee-white-l", "pfy-kids-tee-white-xl", "pfy-sg-ludispel-nt00-145-s", "pfy-sg-ludispel-nt00-145-m", "pfy-sg-ludispel-nt00-145-l", "pfy-sg-ludispel-nt00-145-xl", "pfy-sg-ludispel-nt01-145-s", "pfy-sg-ludispel-nt01-145-m", "pfy-sg-ludispel-nt01-145-l", "pfy-sg-ludispel-nt01-145-xl", "pfy-sg-ludispel-nt02-145-s", "pfy-sg-ludispel-nt02-145-m", "pfy-sg-ludispel-nt02-145-l", "pfy-sg-ludispel-nt02-145-xl", "pfy-sg-ludispel-nt03-145-s", "pfy-sg-ludispel-nt03-145-m", "pfy-sg-ludispel-nt03-145-l", "pfy-sg-ludispel-nt03-145-xl", "pfy-sg-ludispel-nt04-145-s", "pfy-sg-ludispel-nt04-145-m", "pfy-sg-ludispel-nt04-145-l", "pfy-sg-ludispel-nt04-145-xl", "pfy-sg-ludispel-nt05-145-s", "pfy-sg-ludispel-nt05-145-m", "pfy-sg-ludispel-nt05-145-l", "pfy-sg-ludispel-nt05-145-xl", "pfy-sg-ludispel-nt06-145-s", "pfy-sg-ludispel-nt06-145-m", "pfy-sg-ludispel-nt06-145-l", "pfy-sg-ludispel-nt06-145-xl", "pfy-sg-ludispel-nt07-145-s", "pfy-sg-ludispel-nt07-145-m", "pfy-sg-ludispel-nt07-145-l", "pfy-sg-ludispel-nt07-145-xl", "pfy-sg-ludispel-nt08-145-s", "pfy-sg-ludispel-nt08-145-m", "pfy-sg-ludispel-nt08-145-l", "pfy-sg-ludispel-nt08-145-xl", "pfy-sg-ludispel-nt09-145-s", "pfy-sg-ludispel-nt09-145-m", "pfy-sg-ludispel-nt09-145-l", "pfy-sg-ludispel-nt09-145-xl", "pfy-sg-ludispel-nt10-145-s", "pfy-sg-ludispel-nt10-145-m", "pfy-sg-ludispel-nt10-145-l", "pfy-sg-ludispel-nt10-145-xl", "pfy-sg-ludispel-nt11-145-s", "pfy-sg-ludispel-nt11-145-m", "pfy-sg-ludispel-nt11-145-l", "pfy-sg-ludispel-nt11-145-xl", "pfy-sg-ludispel-nt12-145-s", "pfy-sg-ludispel-nt12-145-m", "pfy-sg-ludispel-nt12-145-l", "pfy-sg-ludispel-nt12-145-xl", "pfy-sg-ludispel-nt13-145-s", "pfy-sg-ludispel-nt13-145-m", "pfy-sg-ludispel-nt13-145-l", "pfy-sg-ludispel-nt13-145-xl", "pfy-sg-ludispel-nt14-145-s", "pfy-sg-ludispel-nt14-145-m", "pfy-sg-ludispel-nt14-145-l", "pfy-sg-ludispel-nt14-145-xl", "pfy-sg-ludispel-nt15-145-s", "pfy-sg-ludispel-nt15-145-m", "pfy-sg-ludispel-nt15-145-l", "pfy-sg-ludispel-nt15-145-xl", "pfy-sg-ludispel-nt16-145-s", "pfy-sg-ludispel-nt16-145-m", "pfy-sg-ludispel-nt16-145-l", "pfy-sg-ludispel-nt16-145-xl", "pfy-sg-ludispel-nt17-145-s", "pfy-sg-ludispel-nt17-145-m", "pfy-sg-ludispel-nt17-145-l", "pfy-sg-ludispel-nt17-145-xl", "pfy-sg-ludispel-nt18-145-s", "pfy-sg-ludispel-nt18-145-m", "pfy-sg-ludispel-nt18-145-l", "pfy-sg-ludispel-nt18-145-xl", "pfy-sg-ludispel-nt19-145-s", "pfy-sg-ludispel-nt19-145-m", "pfy-sg-ludispel-nt19-145-l", "pfy-sg-ludispel-nt19-145-xl", "pfy-sg-ludispel-nt20-145-s", "pfy-sg-ludispel-nt20-145-m", "pfy-sg-ludispel-nt20-145-l", "pfy-sg-ludispel-nt20-145-xl", "pfy-sg-ludispel-nt21-145-s", "pfy-sg-ludispel-nt21-145-m", "pfy-sg-ludispel-nt21-145-l", "pfy-sg-ludispel-nt21-145-xl", "pfy-sg-ludispel-nt22-145-s", "pfy-sg-ludispel-nt22-145-m", "pfy-sg-ludispel-nt22-145-l", "pfy-sg-ludispel-nt22-145-xl", "pfy-sg-ludispel-nt23-145-s", "pfy-sg-ludispel-nt23-145-m", "pfy-sg-ludispel-nt23-145-l", "pfy-sg-ludispel-nt23-145-xl", "pfy-sg-ludispel-nt24-145-s", "pfy-sg-ludispel-nt24-145-m", "pfy-sg-ludispel-nt24-145-l", "pfy-sg-ludispel-nt24-145-xl", "pfy-sg-ludispel-nt25-145-s", "pfy-sg-ludispel-nt25-145-m", "pfy-sg-ludispel-nt25-145-l", "pfy-sg-ludispel-nt25-145-xl", "pfy-sg-ludispel-nt26-145-s", "pfy-sg-ludispel-nt26-145-m", "pfy-sg-ludispel-nt26-145-l", "pfy-sg-ludispel-nt26-145-xl", "pfy-sg-ludispel-nt27-145-s", "pfy-sg-ludispel-nt27-145-m", "pfy-sg-ludispel-nt27-145-l", "pfy-sg-ludispel-nt27-145-xl", "pfy-sg-ludispel-nt28-145-s", "pfy-sg-ludispel-nt28-145-m", "pfy-sg-ludispel-nt28-145-l", "pfy-sg-ludispel-nt28-145-xl", "pfy-sg-ludispel-nt29-145-s", "pfy-sg-ludispel-nt29-145-m", "pfy-sg-ludispel-nt29-145-l", "pfy-sg-ludispel-nt29-145-xl", "pfy-sg-ludispel-nt30-145-s", "pfy-sg-ludispel-nt30-145-m", "pfy-sg-ludispel-nt30-145-l", "pfy-sg-ludispel-nt30-145-xl", "pfy-sg-ludispel-nt31-145-s", "pfy-sg-ludispel-nt31-145-m", "pfy-sg-ludispel-nt31-145-l", "pfy-sg-ludispel-nt31-145-xl", "pfy-sg-ludispel-nt32-145-s", "pfy-sg-ludispel-nt32-145-m", "pfy-sg-ludispel-nt32-145-l", "pfy-sg-ludispel-nt32-145-xl", "pfy-sg-ludispel-nt33-145-s", "pfy-sg-ludispel-nt33-145-m", "pfy-sg-ludispel-nt33-145-l", "pfy-sg-ludispel-nt33-145-xl", "pfy-sg-ludispel-nt34-145-s", "pfy-sg-ludispel-nt34-145-m", "pfy-sg-ludispel-nt34-145-l", "pfy-sg-ludispel-nt34-145-xl", "pfy-sg-ludispel-nt35-145-s", "pfy-sg-ludispel-nt35-145-m", "pfy-sg-ludispel-nt35-145-l", "pfy-sg-ludispel-nt35-145-xl", "pfy-sg-ludispel-nt36-145-s", "pfy-sg-ludispel-nt36-145-m", "pfy-sg-ludispel-nt36-145-l", "pfy-sg-ludispel-nt36-145-xl", "pfy-sg-ludispel-nt37-145-s", "pfy-sg-ludispel-nt37-145-m", "pfy-sg-ludispel-nt37-145-l", "pfy-sg-ludispel-nt37-145-xl", "pfy-sg-ludispel-nt38-145-s", "pfy-sg-ludispel-nt38-145-m", "pfy-sg-ludispel-nt38-145-l", "pfy-sg-ludispel-nt38-145-xl", "pfy-sg-ludispel-nt39-145-s", "pfy-sg-ludispel-nt39-145-m", "pfy-sg-ludispel-nt39-145-l", "pfy-sg-ludispel-nt39-145-xl", "pfy-sg-ludispel-nt40-145-s", "pfy-sg-ludispel-nt40-145-m", "pfy-sg-ludispel-nt40-145-l", "pfy-sg-ludispel-nt40-145-xl", "pfy-sg-ludispel-nt41-145-s", "pfy-sg-ludispel-nt41-145-m", "pfy-sg-ludispel-nt41-145-l", "pfy-sg-ludispel-nt41-145-xl", "pfy-sg-ludispel-nt42-145-s", "pfy-sg-ludispel-nt42-145-m", "pfy-sg-ludispel-nt42-145-l", "pfy-sg-ludispel-nt42-145-xl", "pfy-sg-ludispel-nt43-145-s", "pfy-sg-ludispel-nt43-145-m", "pfy-sg-ludispel-nt43-145-l", "pfy-sg-ludispel-nt43-145-xl", "pfy-sg-ludispel-nt44-145-s", "pfy-sg-ludispel-nt44-145-m", "pfy-sg-ludispel-nt44-145-l", "pfy-sg-ludispel-nt44-145-xl", "pfy-sg-ludispel-nt45-145-s", "pfy-sg-ludispel-nt45-145-m", "pfy-sg-ludispel-nt45-145-l", "pfy-sg-ludispel-nt45-145-xl", "pfy-sg-ludispel-nt46-145-s", "pfy-sg-ludispel-nt46-145-m", "pfy-sg-ludispel-nt46-145-l", "pfy-sg-ludispel-nt46-145-xl", "pfy-sg-ludispel-nt47-145-s", "pfy-sg-ludispel-nt47-145-m", "pfy-sg-ludispel-nt47-145-l", "pfy-sg-ludispel-nt47-145-xl", "pfy-sg-ludispel-nt48-145-s", "pfy-sg-ludispel-nt48-145-m", "pfy-sg-ludispel-nt48-145-l", "pfy-sg-ludispel-nt48-145-xl", "pfy-sg-ludispel-nt49-145-s", "pfy-sg-ludispel-nt49-145-m", "pfy-sg-ludispel-nt49-145-l", "pfy-sg-ludispel-nt49-145-xl", "pfy-sg-ludispel-nt50-145-s", "pfy-sg-ludispel-nt50-145-m", "pfy-sg-ludispel-nt50-145-l", "pfy-sg-ludispel-nt50-145-xl", "pfy-sg-ludispel-nt51-145-s", "pfy-sg-ludispel-nt51-145-m", "pfy-sg-ludispel-nt51-145-l", "pfy-sg-ludispel-nt51-145-xl", "pfy-sg-ludispel-nt52-145-s", "pfy-sg-ludispel-nt52-145-m", "pfy-sg-ludispel-nt52-145-l", "pfy-sg-ludispel-nt52-145-xl", "pfy-sg-ludispel-nt53-145-s", "pfy-sg-ludispel-nt53-145-m", "pfy-sg-ludispel-nt53-145-l", "pfy-sg-ludispel-nt53-145-xl", "pfy-sg-ludispel-nt54-145-s", "pfy-sg-ludispel-nt54-145-m", "pfy-sg-ludispel-nt54-145-l", "pfy-sg-ludispel-nt54-145-xl", "pfy-sg-ludispel-nt55-145-s", "pfy-sg-ludispel-nt55-145-m", "pfy-sg-ludispel-nt55-145-l", "pfy-sg-ludispel-nt55-145-xl", "pfy-sg-ludispel-nt56-145-s", "pfy-sg-ludispel-nt56-145-m", "pfy-sg-ludispel-nt56-145-l", "pfy-sg-ludispel-nt56-145-xl", "pfy-sg-ludispel-nt57-145-s", "pfy-sg-ludispel-nt57-145-m", "pfy-sg-ludispel-nt57-145-l", "pfy-sg-ludispel-nt57-145-xl", "pfy-sg-ludispel-nt58-145-s", "pfy-sg-ludispel-nt58-145-m", "pfy-sg-ludispel-nt58-145-l", "pfy-sg-ludispel-nt58-145-xl", "pfy-sg-ludispel-nt59-145-s", "pfy-sg-ludispel-nt59-145-m", "pfy-sg-ludispel-nt59-145-l", "pfy-sg-ludispel-nt59-145-xl", "pfy-sg-ludispel-nt60-145-s", "pfy-sg-ludispel-nt60-145-m", "pfy-sg-ludispel-nt60-145-l", "pfy-sg-ludispel-nt60-145-xl", "pfy-sg-ludispel-nt61-145-s", "pfy-sg-ludispel-nt61-145-m", "pfy-sg-ludispel-nt61-145-l", "pfy-sg-ludispel-nt61-145-xl", "pfy-sg-ludispel-nt62-145-s", "pfy-sg-ludispel-nt62-145-m", "pfy-sg-ludispel-nt62-145-l", "pfy-sg-ludispel-nt62-145-xl", "pfy-sg-ludispel-nt63-145-s", "pfy-sg-ludispel-nt63-145-m", "pfy-sg-ludispel-nt63-145-l", "pfy-sg-ludispel-nt63-145-xl", "pfy-sg-ludispel-nt64-145-s", "pfy-sg-ludispel-nt64-145-m", "pfy-sg-ludispel-nt64-145-l", "pfy-sg-ludispel-nt64-145-xl", "pfy-sg-ludispel-nt65-145-s", "pfy-sg-ludispel-nt65-145-m", "pfy-sg-ludispel-nt65-145-l", "pfy-sg-ludispel-nt65-145-xl", "pfy-sg-ludispel-nt66-145-s", "pfy-sg-ludispel-nt66-145-m", "pfy-sg-ludispel-nt66-145-l", "pfy-sg-ludispel-nt66-145-xl", "pfy-sg-ludispel-nt67-145-s", "pfy-sg-ludispel-nt67-145-m", "pfy-sg-ludispel-nt67-145-l", "pfy-sg-ludispel-nt67-145-xl", "pfy-sg-ludispel-nt68-145-s", "pfy-sg-ludispel-nt68-145-m", "pfy-sg-ludispel-nt68-145-l", "pfy-sg-ludispel-nt68-145-xl", "pfy-sg-ludispel-nt69-145-s", "pfy-sg-ludispel-nt69-145-m", "pfy-sg-ludispel-nt69-145-l", "pfy-sg-ludispel-nt69-145-xl", "pfy-sg-ludispel-nt70-145-s", "pfy-sg-ludispel-nt70-145-m", "pfy-sg-ludispel-nt70-145-l", "pfy-sg-ludispel-nt70-145-xl", "pfy-sg-ludispel-nt71-145-s", "pfy-sg-ludispel-nt71-145-m", "pfy-sg-ludispel-nt71-145-l", "pfy-sg-ludispel-nt71-145-xl", "pfy-sg-ludispel-nt72-145-s", "pfy-sg-ludispel-nt72-145-m", "pfy-sg-ludispel-nt72-145-l", "pfy-sg-ludispel-nt72-145-xl", "pfy-sg-ludispel-nt73-145-s", "pfy-sg-ludispel-nt73-145-m", "pfy-sg-ludispel-nt73-145-l", "pfy-sg-ludispel-nt73-145-xl", "pfy-sg-ludispel-nt74-145-s", "pfy-sg-ludispel-nt74-145-m", "pfy-sg-ludispel-nt74-145-l", "pfy-sg-ludispel-nt74-145-xl", "pfy-sg-ludispel-nt75-145-s", "pfy-sg-ludispel-nt75-145-m", "pfy-sg-ludispel-nt75-145-l", "pfy-sg-ludispel-nt75-145-xl"]);
  const PRINTIFY_EU_ORIGINS = new Set(["Germany", "Czech Republic"]);
  function printifyAllowed(item) { return Boolean(item) && PRINTIFY_ALLOW.has(String(item.id)) && PRINTIFY_EU_ORIGINS.has(String(item.origin || "")); }
  /** Customer-facing (Norwegian) names for supplier category values. Per-store overrides: config.catMap. */
  const CAT_NB = {
    "apparel": "Klær",
    "kids apparel": "Barneklær",
    "baby apparel": "Babyklær",
    "mugs": "Krus",
    "posters": "Plakater",
    "canvas": "Lerretsbilder",
    "bags": "Vesker",
    "tote-bags": "Handlenett",
    "stationery": "Papirvarer",
    "accessories": "Tilbehør",
    "home": "Hjem",
    "phone-cases": "Mobildeksler"
  };
  const BRAND_COLORS = {
    cj: "#0f766e",
    printify: "#7c3aed",
    gelato: "#ea580c",
    printful: "#2563eb"
  };

  /* Non-toy POD catalog noise – never show on Ludispel. */
  const HIDDEN_NAME_RX = /^(car magnets|kiss-cut vinyl decals|luggage tag|rubber case for airpods®?)$/i;
  const HIDDEN_NAME_PARTS = [/car magnets/i, /kiss-cut vinyl decals/i, /\bluggage tag\b/i, /rubber case for airpods/i];

  /** Optional CSV overrides: /bench/norwegian-titles.csv (store=ludispel, columns id/sku/name_en → norwegian_title). */
  const TITLE_BY_ID = Object.create(null);
  const TITLE_BY_SKU = Object.create(null);
  const TITLE_BY_EN = Object.create(null);
  let titlesReady = null;

  function parseTitlesCsv(text) {
    const lines = String(text || "").split(/\r?\n/).filter(Boolean);
    if (lines.length < 2) return;
    const headers = lines[0].split(",").map(h => h.trim().toLowerCase().replace(/^"|"$/g, ""));
    const idx = (name) => headers.indexOf(name);
    const iStore = idx("store");
    const iTitle = idx("norwegian_title");
    const iId = idx("id") >= 0 ? idx("id") : idx("pid");
    const iSku = idx("sku");
    const iEn = idx("name_en") >= 0 ? idx("name_en") : idx("nameen");
    if (iTitle < 0) return;
    const split = (line) => {
      const out = [];
      let cur = "", q = false;
      for (let i = 0; i < line.length; i++) {
        const c = line[i];
        if (c === '"') { q = !q; continue; }
        if (c === "," && !q) { out.push(cur); cur = ""; continue; }
        cur += c;
      }
      out.push(cur);
      return out;
    };
    for (let n = 1; n < lines.length; n++) {
      const cols = split(lines[n]);
      const store = iStore >= 0 ? String(cols[iStore] || "").trim().toLowerCase() : "ludispel";
      if (store && store !== "ludispel" && store !== "nordic-kids-toys" && store !== "kids") continue;
      const title = String(cols[iTitle] || "").trim();
      if (!title) continue;
      if (iId >= 0 && cols[iId]) TITLE_BY_ID[String(cols[iId]).trim()] = title;
      if (iSku >= 0 && cols[iSku]) TITLE_BY_SKU[String(cols[iSku]).trim().toLowerCase()] = title;
      if (iEn >= 0 && cols[iEn]) TITLE_BY_EN[String(cols[iEn]).trim().toLowerCase()] = title;
    }
  }

  function loadNorwegianTitles() {
    if (titlesReady) return titlesReady;
    titlesReady = fetch("/bench/norwegian-titles.csv", { cache: "no-store" })
      .then(r => (r.ok ? r.text() : ""))
      .then(parseTitlesCsv)
      .catch(() => {});
    return titlesReady;
  }

  /**
   * Customer-facing Norwegian titles. CJ winners already ship Norwegian names;
   * Printify/Printful often return English — never show those as-is.
   */
  function toNorwegianTitle(raw, meta) {
    const id = meta && (meta.id || meta.externalId || meta.gelatoProductUid || meta.printfulProductId || meta.printifyProductId);
    const sku = meta && meta.sku;
    const en = String((meta && (meta.nameEn || meta.name_en)) || raw || "").trim().toLowerCase();
    if (id && TITLE_BY_ID[String(id)]) return TITLE_BY_ID[String(id)];
    if (sku && TITLE_BY_SKU[String(sku).toLowerCase()]) return TITLE_BY_SKU[String(sku).toLowerCase()];
    if (en && TITLE_BY_EN[en]) return TITLE_BY_EN[en];

    let s = String(raw || "").replace(/\s+/g, " ").trim();
    if (!s) return "Produkt";
    const looksNb = /[æøåÆØÅ]/.test(s) || /\b(krus|plakat|handlenett|notatbok|klistremerke|hettegenser|t-skjorte|body|smekke|pyjamas|genser|bukse|kjole|leke|kosedyr|barne|baby|familie)\b/i.test(s);
    const looksEn = /\b(mug|poster|tote|notebook|sticker|hoodie|tee|t-shirt|bodysuit|kids|youth|baby|all-over print|organic cotton|crew neck|swimsuit|leggings|rash guard)\b/i.test(s);
    if (looksNb && !looksEn) return s;

    const phrases = [
      [/ludispel ["']play\.?\s*learn\.?\s*grow\.?["'] poster a3/gi, "Ludispel-plakat «Lek, lær og voks» A3"],
      [/ludispel rainbow art poster a3/gi, "Ludispel regnbueplakat A3"],
      [/ludispel rainbow logo mug 11oz/gi, "Ludispel-krus med regnbuelogo (11 oz)"],
      [/ludispel rainbow pattern mug 11oz/gi, "Ludispel-krus med regnbuemønster (11 oz)"],
      [/ludispel organic cotton tote/gi, "Ludispel-handlenett i økologisk bomull"],
      [/ludispel dot-?grid notebook/gi, "Ludispel prikkemønster-notatbok"],
      [/ludispel rainbow vinyl sticker/gi, "Ludispel regnbueklistremerke i vinyl"],
      [/ludispel rainbow kids tee\s*[–—-]\s*white\s*[·•]\s*/gi, "Ludispel barne-t-skjorte med regnbue – hvit · "],
      [/ludispel rainbow organic baby bodysuit\s*[–—-]\s*white\s*[·•]\s*/gi, "Ludispel babybody i økologisk bomull – hvit · "],
      [/ludispel rainbow tee\s*[–—-]\s*white\s*[·•]\s*/gi, "Ludispel t-skjorte med regnbue – hvit · "],
      [/all-over print kids cotton crew neck t-?shirts?/gi, "Barne-t-skjorte i bomull med heldekkende trykk"],
      [/all-over print kids crew neck t-?shirts?/gi, "Barne-t-skjorte med heldekkende trykk"],
      [/all-over print kids leggings/gi, "Barneleggings med heldekkende trykk"],
      [/all-over print kids rash guard/gi, "Barne-UV-trøye med heldekkende trykk"],
      [/all-over print kids swimsuit/gi, "Barnebadedrakt med heldekkende trykk"],
      [/all-over print kids sports jersey/gi, "Barneidrettstrøye med heldekkende trykk"],
      [/all-over print youth cotton crew neck t-?shirts?/gi, "Ungdoms-t-skjorte i bomull med heldekkende trykk"],
      [/all-over print youth crew neck t-?shirts?/gi, "Ungdoms-t-skjorte med heldekkende trykk"],
      [/all-over print youth leggings/gi, "Ungdomsleggings med heldekkende trykk"],
      [/all-over print youth rash guard/gi, "Ungdoms-UV-trøye med heldekkende trykk"],
      [/all-over print youth recycled basketball jersey/gi, "Ungdoms basketballtrøye med heldekkende trykk"],
      [/all-over print youth recycled mesh shorts/gi, "Ungdomsshorts i mesh med heldekkende trykk"],
      [/all-over print youth recycled sports jersey/gi, "Ungdomsidrettstrøye med heldekkende trykk"],
      [/all-over print youth swimsuit/gi, "Ungdomsbadedrakt med heldekkende trykk"],
      [/baby jersey bodysuit.*/gi, "Babybody i jersey"],
      [/baby jersey t-?shirt.*/gi, "Baby-t-skjorte i jersey"],
      [/organic cotton baby bodysuit.*/gi, "Babybody i økologisk bomull"],
      [/baby short sleeve one piece.*/gi, "Babybody med korte ermer"],
      [/baby staple tee.*/gi, "Baby-t-skjorte"],
      [/toddler staple tee.*/gi, "Toddler-t-skjorte"],
      [/youth staple tee.*/gi, "Ungdoms-t-skjorte"],
      [/youth long sleeve tee.*/gi, "Ungdoms-t-skjorte med lange ermer"],
      [/youth garment-dyed lightweight hooded sweatshirt.*/gi, "Lett hettegenser til ungdom"],
      [/youth garment-dyed heavyweight t-?shirt.*/gi, "Solid ungdoms-t-skjorte"],
      [/kids fleece hoodie.*/gi, "Barnehettegenser i fleece"],
      [/youth classic tee.*/gi, "Klassisk ungdoms-t-skjorte"],
      [/youth sports tee.*/gi, "Ungdoms sport-t-skjorte"],
      [/youth heavy blend hoodie.*/gi, "Ungdomshettegenser"],
      [/kids crew neck sweatshirt.*/gi, "Barnegenser med rund hals"],
      [/kids organic cotton mini creator.*/gi, "Barne-t-skjorte i økologisk bomull"],
      [/all-over print/gi, "heldekkende trykk"],
      [/organic cotton tote/gi, "handlenett i økologisk bomull"],
      [/vinyl sticker/gi, "vinylklistremerke"],
      [/dot-?grid notebook/gi, "prikkemønster-notatbok"],
      [/crew neck/gi, "rund hals"],
      [/rash guard/gi, "UV-trøye"],
      [/swimsuit/gi, "badedrakt"],
      [/bodysuit/gi, "body"],
      [/leggings/gi, "leggings"],
      [/hoodie/gi, "hettegenser"],
      [/sweatshirt/gi, "genser"],
      [/t-?shirts?/gi, "t-skjorte"],
      [/\btees?\b/gi, "t-skjorte"],
      [/\bmugs?\b/gi, "krus"],
      [/\bposters?\b/gi, "plakat"],
      [/\bnotebooks?\b/gi, "notatbok"],
      [/\bstickers?\b/gi, "klistremerke"],
      [/\btotes?\b/gi, "handlenett"],
      [/\bkids\b/gi, "barn"],
      [/\byouth\b/gi, "ungdom"],
      [/\bbaby\b/gi, "baby"],
      [/\btoddler\b/gi, "toddler"],
      [/\bwhite\b/gi, "hvit"],
      [/printful product/gi, "Produkt"],
      [/supplier product/gi, "Produkt"]
    ];
    for (const [re, rep] of phrases) s = s.replace(re, rep);
    s = s.replace(/\s{2,}/g, " ").replace(/\s+[|].*$/, "").replace(/^[,·\-\s]+|[,·\-\s]+$/g, "").trim();
    if (!s) return "Produkt";
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  function isHiddenProduct(item) {
    const names = [
      item && item.name,
      item && item.nameEn,
      item && item.title
    ].map(n => String(n || "").trim()).filter(Boolean);
    if (!names.length) return false;
    return names.some(name => HIDDEN_NAME_RX.test(name) || HIDDEN_NAME_PARTS.some(rx => rx.test(name)));
  }

  window.nordicCatalogs = { cj: [], printify: [], gelato: [], printful: [] };
  window.nordicActiveSupplier = "cj";

  /* Prices come only from the server: catalog APIs and the public /catalog fallback JSON carry the final NOK price
     (`priceNok`, rule in functions/_shared/pricing.ts) and never the supplier cost. Items without a price are hidden. */
  /** `base` stays EUR-denominated (pages show base x market rate); NOK 11.7 per EUR, same as markets.NO.rate. */
  const NOK_PER_EUR = 11.7;

  function priceNok(item) {
    const nok = Number(item && item.priceNok);
    return Number.isFinite(nok) && nok > 0 ? nok : 0;
  }

  /* Supplier/catalog status is internal: kept on <html data-catalog-status> for debugging, never shown to customers. */
  function setStatus(text, online) {
    document.documentElement.setAttribute("data-catalog-status", (online ? "online: " : "offline: ") + text);
  }

  function curated(item, index, category, provider) {
    const nok = priceNok(item);
    const baseId = ID_BASE[provider] || 90001;
    const rawId = item.id != null ? String(item.id) : "";
    /* UI ids must be exact numbers. Long supplier ids (19-digit CJ pids) are never rounded:
       the UI uses their last 15 digits and the full id stays a string in externalId / cjPid. */
    const tail = /^\d+$/.test(rawId) ? (Number.isSafeInteger(Number(rawId)) ? Number(rawId) : Number(rawId.slice(-15))) : 0;
    const numericId = tail > 0 ? tail : null;
    const rawName = item.name || item.nameEn || "";
    const out = {
      id: numericId != null ? numericId : baseId + index,
      externalId: String(item.id || item.gelatoProductUid || item.printfulProductId || item.printifyProductId || ""),
      name: toNorwegianTitle(rawName, item),
      nameEn: item.nameEn || rawName || "",
      cat: item.category || item.cat || category,
      base: nok > 0 ? nok / NOK_PER_EUR : 0,
      priceNok: nok,
      v: "v" + ((index % 4) + 1),
      tag: "",
      brand: "Ludispel",
      image: item.image || "",
      sku: item.sku || "",
      supplier: provider,
      provider: provider,
      badgeColor: BRAND_COLORS[provider] || "#334155"
    };
    if (item.printifyProductId) out.printifyProductId = item.printifyProductId;
    if (item.printifyVariantId) out.printifyVariantId = item.printifyVariantId;
    if (item.printifyProductId && item.size) out.size = String(item.size); /* one card per garment: size is a choice */
    if (item.printfulProductId) out.printfulProductId = item.printfulProductId;
    if (item.gelatoProductUid) out.gelatoProductUid = item.gelatoProductUid;
    if (item.printfulSyncVariantId) out.printfulSyncVariantId = String(item.printfulSyncVariantId);
    if (item.printfulVariantId) out.printfulVariantId = String(item.printfulVariantId);
    if (item.printfulSource) out.printfulSource = String(item.printfulSource);
    if (provider === "cj" && rawId) out.cjPid = rawId;
    if (item.quote) out.quote = String(item.quote);
    return out;
  }

  async function loadJson(url) {
    try {
      const response = await fetch(url, { cache: "no-store" });
      if (!response.ok) return [];
      const data = await response.json();
      if (Array.isArray(data)) return data;
      if (Array.isArray(data.products)) return data.products;
      return [];
    } catch (_) {
      return [];
    }
  }

  async function loadApiProducts(endpoint, ms) {
    const timeout = new AbortController();
    const timer = setTimeout(() => timeout.abort(), ms || SOURCE_TIMEOUT_MS);
    try {
      const response = await fetch(endpoint, { signal: timeout.signal, cache: "no-store" });
      if (!response.ok) return [];
      const payload = await response.json();
      if (Array.isArray(payload.products)) return payload.products;
      if (Array.isArray(payload)) return payload;
      return [];
    } catch (_) {
      return [];
    } finally {
      clearTimeout(timer);
    }
  }

  /* Items whose name matches config.cjExclude are hidden unless CJ reports a CE certification (store setting). */
  function cjAllowed(config) {
    if (!config || !config.cjExclude) return () => true;
    const rx = new RegExp(config.cjExclude, "i");
    return item => !rx.test(String(item.name || item.nameEn || "")) || item.hasCECertification === true || item.hasCECertification === "true";
  }

  async function loadCjSelected(config) {
    const allowed = cjAllowed(config);
    const timeout = new AbortController();
    const timer = setTimeout(() => timeout.abort(), SOURCE_TIMEOUT_MS);
    try {
      const url = ENDPOINTS.cj + "?q=" + encodeURIComponent(config.query || "");
      const response = await fetch(url, { signal: timeout.signal, cache: "no-store" });
      if (response.ok) {
        const payload = await response.json();
        if (Array.isArray(payload.products) && payload.products.length) {
          return payload.products
            .filter(allowed)
            .map((item, index) => curated(item, index, config.category, "cj"))
            .filter(item => item.base > 0)
            .slice(0, 1500); // curated set (150) + trend winners
        }
      }
    } catch (_) {
      /* fall through to local */
    } finally {
      clearTimeout(timer);
    }
    if (config.cjLocalFallback === false) return []; // store sells CJ winners only (no generic local fallback)
    const localItems = await loadJson(LOCAL_FILES.cj);
    return localItems.filter(allowed).map((item, index) => curated(item, index, config.category, "cj")).filter(item => item.base > 0).slice(0, 150);
  }

  async function loadPodCatalog(provider, category, query) {
    if (!SOURCE_ORDER.includes(provider)) return []; // POD sources disabled: no request, nothing rendered
    const q = encodeURIComponent(podQuery(query || ""));
    let apiItems = await loadApiProducts(ENDPOINTS[provider] + "?q=" + q, BACKGROUND_SOURCES.includes(provider) ? BACKGROUND_TIMEOUT_MS : SOURCE_TIMEOUT_MS);
    if (provider === "printify") apiItems = apiItems.filter(printifyAllowed); // only the approved EU-printed products
    if (apiItems.length) {
      return apiItems.map((item, index) => curated({ ...item, provider }, index, category, provider)).filter(item => item.base > 0).slice(0, 1200);
    }
    // Printify may still use curated selected JSON. Gelato/Printful NEVER use *-selected clones.
    if (provider === "printify") {
      const selected = (await loadJson(LOCAL_FILES.printify)).filter(printifyAllowed);
      if (selected.length) {
        return selected.map((item, index) => curated(item, index, category, provider)).filter(item => item.base > 0).slice(0, 1200);
      }
      const fallback = (await loadJson(LOCAL_FILES.printifyFallback)).filter(printifyAllowed);
      return fallback.map((item, index) => curated(item, index, category, provider)).filter(item => item.base > 0).slice(0, 1200);
    }
    // Empty local fallback only (never gelato-selected / printful-selected)
    const localItems = await loadJson(LOCAL_FILES[provider]);
    return localItems.map((item, index) => curated(item, index, category, provider)).filter(item => item.base > 0).slice(0, 1200);
  }

  /* Cart rendering looks items up with list.find(), so find() on the storefront list also searches every
     supplier catalog (e.g. items restored from a saved cart that are de-duplicated out of the grid). */
  /* Size/colour lines chosen in variant-picker.js: never in the grid, but found by the cart. */
  function variantPool(mapper) {
    const extra = typeof window.nordicVariantItems === "function" ? window.nordicVariantItems() : [];
    return mapper ? extra.map(mapper) : extra;
  }

  function withCrossCatalogFind(list, mapper) {
    const all = Object.keys(window.nordicCatalogs || {}).flatMap(k => Array.isArray(window.nordicCatalogs[k]) ? window.nordicCatalogs[k] : []);
    const pool = mapper ? all.map(mapper) : all;
    Object.defineProperty(list, "find", {
      value: function (predicate, thisArg) { return Array.prototype.find.call(this, predicate, thisArg) || pool.find(predicate, thisArg) || variantPool(mapper).find(predicate, thisArg); },
      configurable: true, writable: true, enumerable: false
    });
    return list;
  }

  /* Printful/Gelato categories are product-type names ("All-Over Print Tote Bag"): group them by keyword. */
  const POD_CAT_RULES = [
    [/\b(mugs?|cups?|tumblers?|bottles?)\b/i, "Krus"],
    [/\b(posters?|prints?|canvas|framed|wall art)\b/i, "Plakater"],
    [/\b(totes?|bags?|backpacks?|fanny|pouch)\b/i, "Vesker"],
    [/\b(t-?shirts?|tees?|hoodies?|sweatshirts?|crewnecks?|shirts?|tank|leggings|joggers|shorts|dress|onesie|bodysuit|apparel|socks)\b/i, "Klær"],
    [/\b(phone|iphone|samsung|case)\b/i, "Mobildeksler"],
    [/\b(notebooks?|journals?|stickers?|cards?|stationery)\b/i, "Papirvarer"],
    [/\b(hats?|caps?|beanies?|bucket)\b/i, "Tilbehør"],
    [/\b(pillows?|blankets?|towels?|mats?|aprons?|candles?|ornaments?)\b/i, "Hjem"]
  ];
  function podCategory(item) {
    const text = String(item.cat || "") + " " + String(item.name || "");
    const hit = POD_CAT_RULES.find(rule => rule[0].test(text));
    return hit ? hit[1] : "Tilbehør";
  }

  function catLabel(item, provider, cfg) {
    const raw = String(item.cat || "").trim();
    const key = raw.toLowerCase();
    if (cfg.catMap && cfg.catMap[key]) return cfg.catMap[key];
    /* CJ "category" is only the store sector / search word (e.g. "beauty"): use the store's own category name. */
    if (provider === "cj" || !key || key === String(cfg.query || "").toLowerCase() || key === podQuery(cfg.query)) return cfg.category || raw;
    if (CAT_NB[key]) return CAT_NB[key];
    if (provider === "printful" || provider === "gelato") return podCategory(item);
    return raw;
  }

  /* Storefront rule: image required; hide non-toy POD junk (magnets, decals, luggage tags, AirPods cases). */
  /* 2026-10-31 (sincert): only products with a confirmed certificate are shown. Restore with restaurar_por_sku.py. */
  const NORDIC_CERT_ONLY = true;
  const NORDIC_CERTIFIED = new Set(["pfy-suv-ludispel-alpaca-alce-1016", "pfy-suv-ludispel-alpaca-alce-145-s", "pfy-suv-ludispel-alpaca-alce-145-m", "pfy-suv-ludispel-alpaca-alce-145-l", "pfy-suv-ludispel-alpaca-alce-145-xl", "pfy-suv-ludispel-alpaca-alce-157-xs", "pfy-suv-ludispel-alpaca-alce-157-s", "pfy-suv-ludispel-alpaca-alce-157-m", "pfy-suv-ludispel-alpaca-alce-157-l", "pfy-suv-ludispel-alpaca-alce-157-xl", "pfy-suv-ludispel-alpaca-alce-441", "pfy-suv-ludispel-alpaca-alce-443", "pfy-suv-ludispel-alpaca-alce-475", "pfy-suv-ludispel-alpaca-alce-476", "pfy-suv-ludispel-alpaca-alce-731", "pfy-suv-ludispel-banderas-escandinavas-1016", "pfy-suv-ludispel-banderas-escandinavas-145-s", "pfy-suv-ludispel-banderas-escandinavas-145-m", "pfy-suv-ludispel-banderas-escandinavas-145-l", "pfy-suv-ludispel-banderas-escandinavas-145-xl", "pfy-suv-ludispel-banderas-escandinavas-157-xs", "pfy-suv-ludispel-banderas-escandinavas-157-s", "pfy-suv-ludispel-banderas-escandinavas-157-m", "pfy-suv-ludispel-banderas-escandinavas-157-l", "pfy-suv-ludispel-banderas-escandinavas-157-xl", "pfy-suv-ludispel-banderas-escandinavas-441", "pfy-suv-ludispel-banderas-escandinavas-443", "pfy-suv-ludispel-banderas-escandinavas-475", "pfy-suv-ludispel-banderas-escandinavas-476", "pfy-suv-ludispel-banderas-escandinavas-731", "pfy-suv-ludispel-navidad-1016", "pfy-suv-ludispel-navidad-145-s", "pfy-suv-ludispel-navidad-145-m", "pfy-suv-ludispel-navidad-145-l", "pfy-suv-ludispel-navidad-145-xl", "pfy-suv-ludispel-navidad-157-xs", "pfy-suv-ludispel-navidad-157-s", "pfy-suv-ludispel-navidad-157-m", "pfy-suv-ludispel-navidad-157-l", "pfy-suv-ludispel-navidad-157-xl", "pfy-suv-ludispel-navidad-441", "pfy-suv-ludispel-navidad-443", "pfy-suv-ludispel-navidad-475", "pfy-suv-ludispel-navidad-476", "pfy-suv-ludispel-navidad-731", "pfy-suv-ludispel-troll-1016", "pfy-suv-ludispel-troll-145-s", "pfy-suv-ludispel-troll-145-m", "pfy-suv-ludispel-troll-145-l", "pfy-suv-ludispel-troll-145-xl", "pfy-suv-ludispel-troll-157-xs", "pfy-suv-ludispel-troll-157-s", "pfy-suv-ludispel-troll-157-m", "pfy-suv-ludispel-troll-157-l", "pfy-suv-ludispel-troll-157-xl", "pfy-suv-ludispel-troll-441", "pfy-suv-ludispel-troll-443", "pfy-suv-ludispel-troll-475", "pfy-suv-ludispel-troll-476", "pfy-suv-ludispel-troll-731", "pfy-suv-ludispel-vicuna-reno-1016", "pfy-suv-ludispel-vicuna-reno-145-s", "pfy-suv-ludispel-vicuna-reno-145-m", "pfy-suv-ludispel-vicuna-reno-145-l", "pfy-suv-ludispel-vicuna-reno-145-xl", "pfy-suv-ludispel-vicuna-reno-157-xs", "pfy-suv-ludispel-vicuna-reno-157-s", "pfy-suv-ludispel-vicuna-reno-157-m", "pfy-suv-ludispel-vicuna-reno-157-l", "pfy-suv-ludispel-vicuna-reno-157-xl", "pfy-suv-ludispel-vicuna-reno-441", "pfy-suv-ludispel-vicuna-reno-443", "pfy-suv-ludispel-vicuna-reno-475", "pfy-suv-ludispel-vicuna-reno-476", "pfy-suv-ludispel-vicuna-reno-731", "2607020933141615900", "CJYD296469001AZ", "1408018741505167360", "CJCC119018401AZ", "2408230256271623000", "CJYD211794201AZ", "1601402345475289088", "CJYZ163405501AZ", "14393391831478615224", "29073663887867318750", "29696818241309025177", "44980692384357936447", "70036158851576615832", "pfy-kids-journal", "pfy-kids-poster-art", "pfy-kids-poster-type", "pfy-kids-sticker", "pfy-kids-tote", "20712657055310011788", "65086397400052577871", "68940037640159935408", "70695741608914560709", "pfy-kids-tee-white-l", "pfy-kids-tee-white-m", "pfy-kids-tee-white-s", "pfy-kids-tee-white-xl", "pfy-kids-mug-std", "pfy-kids-mug-eu", "pfy-kids-kids-tee-xs", "pfy-kids-kids-tee-s", "pfy-kids-kids-tee-m", "pfy-kids-kids-tee-l", "pfy-kids-kids-tee-xl", "pfy-sg-ludispel-nt00-145-s", "pfy-sg-ludispel-nt00-145-m", "pfy-sg-ludispel-nt00-145-l", "pfy-sg-ludispel-nt00-145-xl", "pfy-sg-ludispel-nt01-145-s", "pfy-sg-ludispel-nt01-145-m", "pfy-sg-ludispel-nt01-145-l", "pfy-sg-ludispel-nt01-145-xl", "pfy-sg-ludispel-nt02-145-s", "pfy-sg-ludispel-nt02-145-m", "pfy-sg-ludispel-nt02-145-l", "pfy-sg-ludispel-nt02-145-xl", "pfy-sg-ludispel-nt03-145-s", "pfy-sg-ludispel-nt03-145-m", "pfy-sg-ludispel-nt03-145-l", "pfy-sg-ludispel-nt03-145-xl", "pfy-sg-ludispel-nt04-145-s", "pfy-sg-ludispel-nt04-145-m", "pfy-sg-ludispel-nt04-145-l", "pfy-sg-ludispel-nt04-145-xl", "pfy-sg-ludispel-nt05-145-s", "pfy-sg-ludispel-nt05-145-m", "pfy-sg-ludispel-nt05-145-l", "pfy-sg-ludispel-nt05-145-xl", "pfy-sg-ludispel-nt06-145-s", "pfy-sg-ludispel-nt06-145-m", "pfy-sg-ludispel-nt06-145-l", "pfy-sg-ludispel-nt06-145-xl", "pfy-sg-ludispel-nt07-145-s", "pfy-sg-ludispel-nt07-145-m", "pfy-sg-ludispel-nt07-145-l", "pfy-sg-ludispel-nt07-145-xl", "pfy-sg-ludispel-nt08-145-s", "pfy-sg-ludispel-nt08-145-m", "pfy-sg-ludispel-nt08-145-l", "pfy-sg-ludispel-nt08-145-xl", "pfy-sg-ludispel-nt09-145-s", "pfy-sg-ludispel-nt09-145-m", "pfy-sg-ludispel-nt09-145-l", "pfy-sg-ludispel-nt09-145-xl", "pfy-sg-ludispel-nt10-145-s", "pfy-sg-ludispel-nt10-145-m", "pfy-sg-ludispel-nt10-145-l", "pfy-sg-ludispel-nt10-145-xl", "pfy-sg-ludispel-nt11-145-s", "pfy-sg-ludispel-nt11-145-m", "pfy-sg-ludispel-nt11-145-l", "pfy-sg-ludispel-nt11-145-xl", "pfy-sg-ludispel-nt12-145-s", "pfy-sg-ludispel-nt12-145-m", "pfy-sg-ludispel-nt12-145-l", "pfy-sg-ludispel-nt12-145-xl", "pfy-sg-ludispel-nt13-145-s", "pfy-sg-ludispel-nt13-145-m", "pfy-sg-ludispel-nt13-145-l", "pfy-sg-ludispel-nt13-145-xl", "pfy-sg-ludispel-nt14-145-s", "pfy-sg-ludispel-nt14-145-m", "pfy-sg-ludispel-nt14-145-l", "pfy-sg-ludispel-nt14-145-xl", "pfy-sg-ludispel-nt15-145-s", "pfy-sg-ludispel-nt15-145-m", "pfy-sg-ludispel-nt15-145-l", "pfy-sg-ludispel-nt15-145-xl", "pfy-sg-ludispel-nt16-145-s", "pfy-sg-ludispel-nt16-145-m", "pfy-sg-ludispel-nt16-145-l", "pfy-sg-ludispel-nt16-145-xl", "pfy-sg-ludispel-nt17-145-s", "pfy-sg-ludispel-nt17-145-m", "pfy-sg-ludispel-nt17-145-l", "pfy-sg-ludispel-nt17-145-xl", "pfy-sg-ludispel-nt18-145-s", "pfy-sg-ludispel-nt18-145-m", "pfy-sg-ludispel-nt18-145-l", "pfy-sg-ludispel-nt18-145-xl", "pfy-sg-ludispel-nt19-145-s", "pfy-sg-ludispel-nt19-145-m", "pfy-sg-ludispel-nt19-145-l", "pfy-sg-ludispel-nt19-145-xl", "pfy-sg-ludispel-nt20-145-s", "pfy-sg-ludispel-nt20-145-m", "pfy-sg-ludispel-nt20-145-l", "pfy-sg-ludispel-nt20-145-xl", "pfy-sg-ludispel-nt21-145-s", "pfy-sg-ludispel-nt21-145-m", "pfy-sg-ludispel-nt21-145-l", "pfy-sg-ludispel-nt21-145-xl", "pfy-sg-ludispel-nt22-145-s", "pfy-sg-ludispel-nt22-145-m", "pfy-sg-ludispel-nt22-145-l", "pfy-sg-ludispel-nt22-145-xl", "pfy-sg-ludispel-nt23-145-s", "pfy-sg-ludispel-nt23-145-m", "pfy-sg-ludispel-nt23-145-l", "pfy-sg-ludispel-nt23-145-xl", "pfy-sg-ludispel-nt24-145-s", "pfy-sg-ludispel-nt24-145-m", "pfy-sg-ludispel-nt24-145-l", "pfy-sg-ludispel-nt24-145-xl", "pfy-sg-ludispel-nt25-145-s", "pfy-sg-ludispel-nt25-145-m", "pfy-sg-ludispel-nt25-145-l", "pfy-sg-ludispel-nt25-145-xl", "pfy-sg-ludispel-nt26-145-s", "pfy-sg-ludispel-nt26-145-m", "pfy-sg-ludispel-nt26-145-l", "pfy-sg-ludispel-nt26-145-xl", "pfy-sg-ludispel-nt27-145-s", "pfy-sg-ludispel-nt27-145-m", "pfy-sg-ludispel-nt27-145-l", "pfy-sg-ludispel-nt27-145-xl", "pfy-sg-ludispel-nt28-145-s", "pfy-sg-ludispel-nt28-145-m", "pfy-sg-ludispel-nt28-145-l", "pfy-sg-ludispel-nt28-145-xl", "pfy-sg-ludispel-nt29-145-s", "pfy-sg-ludispel-nt29-145-m", "pfy-sg-ludispel-nt29-145-l", "pfy-sg-ludispel-nt29-145-xl", "pfy-sg-ludispel-nt30-145-s", "pfy-sg-ludispel-nt30-145-m", "pfy-sg-ludispel-nt30-145-l", "pfy-sg-ludispel-nt30-145-xl", "pfy-sg-ludispel-nt31-145-s", "pfy-sg-ludispel-nt31-145-m", "pfy-sg-ludispel-nt31-145-l", "pfy-sg-ludispel-nt31-145-xl", "pfy-sg-ludispel-nt32-145-s", "pfy-sg-ludispel-nt32-145-m", "pfy-sg-ludispel-nt32-145-l", "pfy-sg-ludispel-nt32-145-xl", "pfy-sg-ludispel-nt33-145-s", "pfy-sg-ludispel-nt33-145-m", "pfy-sg-ludispel-nt33-145-l", "pfy-sg-ludispel-nt33-145-xl", "pfy-sg-ludispel-nt34-145-s", "pfy-sg-ludispel-nt34-145-m", "pfy-sg-ludispel-nt34-145-l", "pfy-sg-ludispel-nt34-145-xl", "pfy-sg-ludispel-nt35-145-s", "pfy-sg-ludispel-nt35-145-m", "pfy-sg-ludispel-nt35-145-l", "pfy-sg-ludispel-nt35-145-xl", "pfy-sg-ludispel-nt36-145-s", "pfy-sg-ludispel-nt36-145-m", "pfy-sg-ludispel-nt36-145-l", "pfy-sg-ludispel-nt36-145-xl", "pfy-sg-ludispel-nt37-145-s", "pfy-sg-ludispel-nt37-145-m", "pfy-sg-ludispel-nt37-145-l", "pfy-sg-ludispel-nt37-145-xl", "pfy-sg-ludispel-nt38-145-s", "pfy-sg-ludispel-nt38-145-m", "pfy-sg-ludispel-nt38-145-l", "pfy-sg-ludispel-nt38-145-xl", "pfy-sg-ludispel-nt39-145-s", "pfy-sg-ludispel-nt39-145-m", "pfy-sg-ludispel-nt39-145-l", "pfy-sg-ludispel-nt39-145-xl", "pfy-sg-ludispel-nt40-145-s", "pfy-sg-ludispel-nt40-145-m", "pfy-sg-ludispel-nt40-145-l", "pfy-sg-ludispel-nt40-145-xl", "pfy-sg-ludispel-nt41-145-s", "pfy-sg-ludispel-nt41-145-m", "pfy-sg-ludispel-nt41-145-l", "pfy-sg-ludispel-nt41-145-xl", "pfy-sg-ludispel-nt42-145-s", "pfy-sg-ludispel-nt42-145-m", "pfy-sg-ludispel-nt42-145-l", "pfy-sg-ludispel-nt42-145-xl", "pfy-sg-ludispel-nt43-145-s", "pfy-sg-ludispel-nt43-145-m", "pfy-sg-ludispel-nt43-145-l", "pfy-sg-ludispel-nt43-145-xl", "pfy-sg-ludispel-nt44-145-s", "pfy-sg-ludispel-nt44-145-m", "pfy-sg-ludispel-nt44-145-l", "pfy-sg-ludispel-nt44-145-xl", "pfy-sg-ludispel-nt45-145-s", "pfy-sg-ludispel-nt45-145-m", "pfy-sg-ludispel-nt45-145-l", "pfy-sg-ludispel-nt45-145-xl", "pfy-sg-ludispel-nt46-145-s", "pfy-sg-ludispel-nt46-145-m", "pfy-sg-ludispel-nt46-145-l", "pfy-sg-ludispel-nt46-145-xl", "pfy-sg-ludispel-nt47-145-s", "pfy-sg-ludispel-nt47-145-m", "pfy-sg-ludispel-nt47-145-l", "pfy-sg-ludispel-nt47-145-xl", "pfy-sg-ludispel-nt48-145-s", "pfy-sg-ludispel-nt48-145-m", "pfy-sg-ludispel-nt48-145-l", "pfy-sg-ludispel-nt48-145-xl", "pfy-sg-ludispel-nt49-145-s", "pfy-sg-ludispel-nt49-145-m", "pfy-sg-ludispel-nt49-145-l", "pfy-sg-ludispel-nt49-145-xl", "pfy-sg-ludispel-nt50-145-s", "pfy-sg-ludispel-nt50-145-m", "pfy-sg-ludispel-nt50-145-l", "pfy-sg-ludispel-nt50-145-xl", "pfy-sg-ludispel-nt51-145-s", "pfy-sg-ludispel-nt51-145-m", "pfy-sg-ludispel-nt51-145-l", "pfy-sg-ludispel-nt51-145-xl", "pfy-sg-ludispel-nt52-145-s", "pfy-sg-ludispel-nt52-145-m", "pfy-sg-ludispel-nt52-145-l", "pfy-sg-ludispel-nt52-145-xl", "pfy-sg-ludispel-nt53-145-s", "pfy-sg-ludispel-nt53-145-m", "pfy-sg-ludispel-nt53-145-l", "pfy-sg-ludispel-nt53-145-xl", "pfy-sg-ludispel-nt54-145-s", "pfy-sg-ludispel-nt54-145-m", "pfy-sg-ludispel-nt54-145-l", "pfy-sg-ludispel-nt54-145-xl", "pfy-sg-ludispel-nt55-145-s", "pfy-sg-ludispel-nt55-145-m", "pfy-sg-ludispel-nt55-145-l", "pfy-sg-ludispel-nt55-145-xl", "pfy-sg-ludispel-nt56-145-s", "pfy-sg-ludispel-nt56-145-m", "pfy-sg-ludispel-nt56-145-l", "pfy-sg-ludispel-nt56-145-xl", "pfy-sg-ludispel-nt57-145-s", "pfy-sg-ludispel-nt57-145-m", "pfy-sg-ludispel-nt57-145-l", "pfy-sg-ludispel-nt57-145-xl", "pfy-sg-ludispel-nt58-145-s", "pfy-sg-ludispel-nt58-145-m", "pfy-sg-ludispel-nt58-145-l", "pfy-sg-ludispel-nt58-145-xl", "pfy-sg-ludispel-nt59-145-s", "pfy-sg-ludispel-nt59-145-m", "pfy-sg-ludispel-nt59-145-l", "pfy-sg-ludispel-nt59-145-xl", "pfy-sg-ludispel-nt60-145-s", "pfy-sg-ludispel-nt60-145-m", "pfy-sg-ludispel-nt60-145-l", "pfy-sg-ludispel-nt60-145-xl", "pfy-sg-ludispel-nt61-145-s", "pfy-sg-ludispel-nt61-145-m", "pfy-sg-ludispel-nt61-145-l", "pfy-sg-ludispel-nt61-145-xl", "pfy-sg-ludispel-nt62-145-s", "pfy-sg-ludispel-nt62-145-m", "pfy-sg-ludispel-nt62-145-l", "pfy-sg-ludispel-nt62-145-xl", "pfy-sg-ludispel-nt63-145-s", "pfy-sg-ludispel-nt63-145-m", "pfy-sg-ludispel-nt63-145-l", "pfy-sg-ludispel-nt63-145-xl", "pfy-sg-ludispel-nt64-145-s", "pfy-sg-ludispel-nt64-145-m", "pfy-sg-ludispel-nt64-145-l", "pfy-sg-ludispel-nt64-145-xl", "pfy-sg-ludispel-nt65-145-s", "pfy-sg-ludispel-nt65-145-m", "pfy-sg-ludispel-nt65-145-l", "pfy-sg-ludispel-nt65-145-xl", "pfy-sg-ludispel-nt66-145-s", "pfy-sg-ludispel-nt66-145-m", "pfy-sg-ludispel-nt66-145-l", "pfy-sg-ludispel-nt66-145-xl", "pfy-sg-ludispel-nt67-145-s", "pfy-sg-ludispel-nt67-145-m", "pfy-sg-ludispel-nt67-145-l", "pfy-sg-ludispel-nt67-145-xl", "pfy-sg-ludispel-nt68-145-s", "pfy-sg-ludispel-nt68-145-m", "pfy-sg-ludispel-nt68-145-l", "pfy-sg-ludispel-nt68-145-xl", "pfy-sg-ludispel-nt69-145-s", "pfy-sg-ludispel-nt69-145-m", "pfy-sg-ludispel-nt69-145-l", "pfy-sg-ludispel-nt69-145-xl", "pfy-sg-ludispel-nt70-145-s", "pfy-sg-ludispel-nt70-145-m", "pfy-sg-ludispel-nt70-145-l", "pfy-sg-ludispel-nt70-145-xl", "pfy-sg-ludispel-nt71-145-s", "pfy-sg-ludispel-nt71-145-m", "pfy-sg-ludispel-nt71-145-l", "pfy-sg-ludispel-nt71-145-xl", "pfy-sg-ludispel-nt72-145-s", "pfy-sg-ludispel-nt72-145-m", "pfy-sg-ludispel-nt72-145-l", "pfy-sg-ludispel-nt72-145-xl", "pfy-sg-ludispel-nt73-145-s", "pfy-sg-ludispel-nt73-145-m", "pfy-sg-ludispel-nt73-145-l", "pfy-sg-ludispel-nt73-145-xl", "pfy-sg-ludispel-nt74-145-s", "pfy-sg-ludispel-nt74-145-m", "pfy-sg-ludispel-nt74-145-l", "pfy-sg-ludispel-nt74-145-xl", "pfy-sg-ludispel-nt75-145-s", "pfy-sg-ludispel-nt75-145-m", "pfy-sg-ludispel-nt75-145-l", "pfy-sg-ludispel-nt75-145-xl"]);
  function certified(item) { return !NORDIC_CERT_ONLY || [item.externalId, item.cjPid, item.id, item.sku].some(v => v != null && NORDIC_CERTIFIED.has(String(v))); }
  function storefrontItem() {
    return item => Boolean(item && item.image && !isHiddenProduct(item) && certified(item));
  }

  /** One grid with every supplier (fixed order); only the very same product (supplier + id) is listed once. */
  function storefrontList() {
    const seen = new Set();
    const out = [];
    SOURCE_ORDER.forEach(key => {
      (window.nordicCatalogs[key] || []).forEach(item => {
        const k = key + "|" + String(item.externalId || item.id);
        if (seen.has(k)) return;
        seen.add(k);
        out.push(item);
      });
    });
    return groupPrintifySizes(out);
  }

  /* 2026-12-09 (Willy): one card per Printify garment. Printify rows are one per size (same printifyProductId, own
     printifyVariantId + signed quote). They are shown as ONE grid card; printify-sizes.js lets the customer choose
     size (and colour, if the same product has several) and puts the chosen size row itself in the cart, so checkout
     still sends that size's own variant and quote. The card has no quote of its own and can never be checked out. */
  const PFY_CARD_BASE = 6000000000000000;
  function pfyCardId(pid) { let h = 2166136261; const t = String(pid); for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return PFY_CARD_BASE + h; }
  function pfySplit(name) {
    const noSize = String(name || "").replace(/\s+·\s+[^·]+$/, "");
    const at = noSize.lastIndexOf(" – ");
    return at > 0 ? { base: noSize.slice(0, at), color: noSize.slice(at + 3), noSize } : { base: noSize, color: "", noSize };
  }
  window.nordicPrintifyGroups = {};
  function groupPrintifySizes(list) {
    const byPid = new Map();
    list.forEach(item => {
      if (item && item.provider === "printify" && item.printifyProductId && item.size) {
        if (!byPid.has(item.printifyProductId)) byPid.set(item.printifyProductId, []);
        byPid.get(item.printifyProductId).push(item);
      }
    });
    const groups = {};
    const cardFor = new Map();
    byPid.forEach((rows, pid) => {
      if (rows.length < 2) return;
      rows.forEach(r => { r.pfsColor = pfySplit(r.name).color; });
      const colors = [];
      rows.forEach(r => { if (!colors.includes(r.pfsColor)) colors.push(r.pfsColor); });
      const first = rows[0];
      const parts = pfySplit(first.name);
      const id = pfyCardId(pid);
      const card = { ...first, id, name: colors.length > 1 ? parts.base : parts.noSize, quote: "", externalId: "pfy-card:" + pid, sku: "", size: "", pfyCard: true };
      groups[String(id)] = { id, pid, name: card.name, image: first.image, colors, rows };
      cardFor.set(pid, card);
    });
    window.nordicPrintifyGroups = groups;
    if (!cardFor.size) return list;
    const out = [];
    const placed = new Set();
    list.forEach(item => {
      const card = item && item.provider === "printify" && item.size ? cardFor.get(item.printifyProductId) : null;
      if (!card) { out.push(item); return; }
      if (placed.has(card.id)) return;
      placed.add(card.id);
      out.push(card);
    });
    /* add(cardId) from any other code path opens the size chooser instead of adding the card. */
    try {
      if (typeof add === "function" && !add.pfyWrapped) {
        const nativeAdd = add;
        const wrapped = function (id) {
          if (window.nordicPrintifyGroups[String(id)] && typeof window.nordicOpenSizePicker === "function") return window.nordicOpenSizePicker(id, { mode: "add" });
          if (window.nordicPrintifyGroups[String(id)]) return; /* never put the card itself in the cart */
          return nativeAdd.apply(this, arguments);
        };
        wrapped.pfyWrapped = true;
        window.nordicPrintifyNativeAdd = nativeAdd;
        window.add = wrapped;
      }
    } catch (_) {}
    return out;
  }

  function applyStorefront() {
    const list = withCrossCatalogFind(storefrontList());
    window.nordicActiveSupplier = "all";
    if (typeof products !== "undefined") {
      try { products = list; } catch (_) { window.products = list; }
    } else {
      window.products = list;
    }
    if (typeof data !== "undefined") {
      try {
        const toData = x => ({ id: x.id, n: x.name, c: x.cat, p: x.base, image: x.image, sku: x.sku, provider: x.provider, brand: x.brand });
        data = withCrossCatalogFind(list.map(toData), toData);
      } catch (_) {}
    }
    /* Keep the customer's chosen category filter while more products arrive (reset only if it no longer exists). */
    const cats = new Set(list.map(x => x.cat));
    if (typeof filter !== "undefined") { try { if (filter !== "All" && !cats.has(filter)) filter = "All"; } catch (_) {} }
    if (typeof f !== "undefined") { try { if (f !== "All" && !cats.has(f)) f = "All"; } catch (_) {} }
    if (typeof renderFilters === "function") renderFilters();
    else if (typeof rf === "function") rf();
    if (typeof renderProducts === "function") renderProducts();
    else if (typeof rp === "function") rp();
    if (typeof renderCart === "function") renderCart();
    else if (typeof rc === "function") rc();
    /* Re-apply a chosen sort order (commerce-runtime.js) to the appended products. */
    const sort = document.getElementById("nordicProductSort");
    if (sort && sort.value && sort.value !== "featured") sort.dispatchEvent(new Event("change"));
    setStatus("all · " + list.length, list.length > 0);
    try { window.dispatchEvent(new Event("nordic:catalog-updated")); } catch (_) {}
    return list;
  }

  window.setNordicSupplier = function () { return applyStorefront(); };

  window.loadNordicCatalog = async function (config) {
    const cfg = config || {};
    const category = cfg.category || "General";
    const query = cfg.query || "";
    await loadNorwegianTitles();
    const keep = storefrontItem();
    /* Gelato often returns 503 / empty products[] without a store ID — never block the grid. */
    const gelatoLoader = cfg.gelato === false
      ? Promise.resolve([])
      : loadPodCatalog("gelato", category, query).catch(() => []);
    const loaders = {
      cj: cfg.cj === false ? Promise.resolve([]) : loadCjSelected(cfg), // store opted out of CJ: no request
      printify: cfg.printify === false ? Promise.resolve([]) : loadPodCatalog("printify", category, query),
      gelato: gelatoLoader,
      printful: cfg.printful === false ? Promise.resolve([]) : loadPodCatalog("printful", category, query)
    };
    window.nordicCatalogs = { cj: [], printify: [], gelato: [], printful: [] };
    /* Render each supplier as soon as it answers (or falls back after its timeout). */
    const settle = key => loaders[key]
      .catch(() => [])
      .then(list => {
        window.nordicCatalogs[key] = (Array.isArray(list) ? list : [])
          .map(item => { const cat = catLabel(item, key, cfg); return { ...item, cat, tag: cat }; })
          .filter(keep);
        applyStorefront();
      });
    const background = SOURCE_ORDER.filter(key => BACKGROUND_SOURCES.includes(key)).map(settle);
    /* Search, saved cart and checkout start once the fast sources are in; background sources are added later. */
    await Promise.allSettled(SOURCE_ORDER.filter(key => !BACKGROUND_SOURCES.includes(key)).map(settle));
    const active = applyStorefront();
    window.nordicCatalogReady = true;
    try { window.dispatchEvent(new Event("nordic:catalog-ready")); } catch (_) {}
    if (!active.length) setStatus("local catalog, suppliers pending", false);
    Promise.allSettled(background).then(() => {
      applyStorefront();
      window.nordicCatalogComplete = true;
      try { window.dispatchEvent(new Event("nordic:catalog-complete")); } catch (_) {}
    });
    return active;
  };

  /* Kept for compatibility with older pages; supplier sourcing status is internal and no longer shown. */
  window.showGermanDropStatus = function () {};
})();
