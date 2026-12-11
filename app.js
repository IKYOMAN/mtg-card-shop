/* ============================================================
   Arcane Exchange — Dual-Perspective Card Market Engine
   - CSV Database (auto-save via server.ps1 + local fallback)
   - Card Kingdom USD Pricing + Multiply Rate (e.g. CKD x 25 -> THB)
   - Direct Card Kingdom Links on every card
   - 2 Perspectives: Seller Manager & Buyer Shop (with Cart)
   - Cleaned Filter Tab (Stock/Qty & Date Added removed)
   ============================================================ */

(() => {
  "use strict";

  const SCROLL_BATCH_SIZE = 30;
  const DELIVERY_FEE_THB = 40;
  const FREE_DELIVERY_MIN_THB = 1000;
  const SCRYFALL_CACHE_KEY = "arcane_exchange_scryfall_v2";
  const CK_CACHE_KEY = "arcane_exchange_ck_v1";
  const LOCAL_CSV_KEY = "arcane_exchange_local_csv_v2";
  const LOCAL_FILENAME_KEY = "arcane_exchange_local_filename_v2";
  const CONFIG_KEY = "arcane_exchange_config_v1";
  const CART_KEY = "arcane_exchange_buyer_cart_v1";
  const THEME_KEY = "arcane_exchange_theme_v2";
  const LANG_KEY = "arcane_exchange_lang_v1";
  const ZOOM_KEY = "arcane_exchange_zoom_v2";
  const ZOOM_LEVELS = [3, 4, 5, 6]; // Cards per row on desktop (3=Large, 4=Normal, 5=Default, 6=Dense)

  const I18N = {
    th: {
      navSeller: "จัดการร้าน (Seller)",
      navBuyer: "หน้าร้านซื้อการ์ด (Buyer)",
      ordersBtn: "ออเดอร์",
      tabHold: "ติดจอง",
      bulkHoldAll: "ตั้งเป็นติดจอง (Hold)",
      tabSoldOut: "ขายแล้ว",
      bulkSoldOutAll: "ตั้งเป็นขายแล้ว (Sold Out)",
      ordersDrawerTitle: "คิวออเดอร์ลูกค้า (Orders)",
      ordersDrawerSub: "เรียงตามเวลาก่อน-หลัง (First-Come, First-Served) · ตัดสต็อกเมื่อกดอนุมัติเท่านั้น",
      orderSearchPlaceholder: "ค้นหา Order ID (ORD-...) หรือชื่อผู้ซื้อ...",
      orderTabPending: "รอตรวจ",
      orderTabApproved: "อนุมัติแล้ว",
      orderTabCancelled: "ยกเลิก",
      exportApprovedCsv: "ส่งออก CSV",
      clearCancelledBtn: "ลบที่ยกเลิกทั้งหมด",
      orderCreatedTitle: "สร้างออเดอร์เรียบร้อย!",
      orderCreatedSub: "คัดลอกรายการสั่งซื้อให้แล้ว — นำไปวางส่งในแชท Messenger เพื่อยืนยันได้เลยครับ",
      buyerNoticeRed: "หมายเหตุ: บางการ์ดอาจติดจองแล้วและถ้าสั่งซื้อให้แล้วอย่าลืมนำไปวางส่งในแชท Messenger นะครับ",
      copyOrderAgain: "คัดลอกข้อความอีกครั้ง",
      contactFacebook: "ติดต่อทาง Facebook ↗",
      topFacebookBtn: "ติดต่อ Facebook",
      saveChangesBtn: "บันทึก",
      shopOpenLabel: "ร้านเปิดอยู่",
      shopClosedLabel: "ร้านปิดอยู่",
      shopClosedTitle: "ร้านปิดชั่วคราว",
      shopClosedDesc: "ขณะนี้ปิดรับออเดอร์ชั่วคราว สามารถเลือกดูการ์ดและราคาได้ตามปกติ หากต้องการสอบถามทักแชท Facebook ได้เลยครับ",
      shopClosedBtn: "ปิดร้านชั่วคราว",
      addCard: "+ เพิ่มการ์ดใหม่",
      addModalTitle: "เพิ่มการ์ดใหม่ลงฐานข้อมูล CSV",
      addModalSub: "1. ค้นหาชื่อการ์ด → 2. เลือกชุด/พิมพ์ (Printing), ฟอยล์, สภาพการ์ด และภาษา",
      addManualToggle: "กรอกข้อมูลเอง (Manual)",
      addSearchPlaceholder: "พิมพ์ชื่อการ์ดที่ต้องการเพิ่ม (เช่น Rhystic Study, Sol Ring, Ragavan)...",
      addStepHint: "ค้นหาชื่อการ์ดด้านบนเพื่อดูทุก Printing ที่วางจำหน่าย",
      cancelBtn: "ยกเลิก",
      addKeepAdding: "+ เพิ่มและเลือกต่อ",
      addSubmitBtn: "เพิ่มการ์ดลง CSV",
      changePrintingBtn: "เปลี่ยน Printing",
      lockPriceLabel: "ล็อกราคาการ์ดนี้ (ไม่อัปเดตเมื่อกด Sync CKD Prices)",
      checkOnCk: "เช็คใน Card Kingdom ↗",
      flipCardBtn: "พลิกด้านการ์ด",
      sellingPriceLabel: "ราคาขาย",
      ckNotListed: "ไม่พบราคา Card Kingdom",
      specEdition: "ชุดการ์ด",
      specCondition: "สภาพการ์ด",
      specFinish: "ผิวการ์ด",
      specLanguage: "ภาษา",
      specType: "ประเภทการ์ด",
      specRarity: "ความหายาก",
      specTags: "แท็ก",
      specOracle: "รายละเอียด",
      cardsAvailable: "Cards Available",
      rateToBaht: "Rate to Baht (฿)",
      buyerSubtitle: "ราคาอ้างอิงจาก <strong>Card Kingdom USD</strong> เป็นเงินบาท (฿)",
      cartSub: "Card Kingdom USD → Thai Baht (฿)",
      shareBuyerLink: "แชร์ลิงก์หน้าร้าน ↗",
      selectCardsBtn: "เลือกการ์ด",
      bulkActions: "จัดการหลายใบ ▾",
      bulkSelectCards: "☑ เลือกการ์ดเฉพาะใบ (Custom Select)",
      bulkRateHeader: "ตั้งเรทคูณ CKD (Rate)",
      bulkReplaceRateHeader: "เปลี่ยนเรททั้งหมด (เช่น ×25 → ×24)",
      applyBtn: "ใช้เรท",
      replaceBtn: "เปลี่ยน",
      bulkListAll: "ลงขายทั้งหมด (For Sale)",
      bulkNfsAll: "ตั้งเป็นไม่ขาย (Not For Sale)",
      bulkUnlistAll: "ล้างสถานะ (Unlisted)",
      bulkResetRates: "รีเซ็ตเป็นเรทหลัก",
      selPage: "เลือกที่แสดงอยู่",
      selAllFiltered: "เลือกทั้งหมดที่กรอง",
      selClear: "ล้างที่เลือก",
      selCount: (n) => `เลือกแล้ว ${n} ใบ`,
      bulkScopeSelected: (n) => `ใช้กับการ์ดที่เลือก (${n} ใบ)`,
      bulkScopeFiltered: (n) => `ใช้กับการ์ดที่กรอง (${n} ใบ)`,
      checkoutCart: "ดูตะกร้าและสั่งซื้อ",
      searchPlaceholder: "ค้นหาชื่อการ์ด, ชื่อชุด, รหัส, แท็ก...",
      filtersBtn: "ตัวกรอง",
      sortColor: "เรียงตาม: สีการ์ด",
      sortType: "เรียงตาม: ประเภทการ์ด",
      sortNameAsc: "เรียงตาม: ชื่อ (A → Z)",
      sortNameDesc: "เรียงตาม: ชื่อ (Z → A)",
      sortPriceDesc: "เรียงตาม: ราคา ฿ (สูง → ต่ำ)",
      sortPriceAsc: "เรียงตาม: ราคา ฿ (ต่ำ → สูง)",
      tabAll: "ดูการ์ดทั้งหมด",
      tabForSale: "ลงขาย",
      tabNotForSale: "ไม่ขาย",
      tabUnlisted: "ยังไม่ระบุ",
      ckdRateLabel: "เรทราคา CKD:",
      allLabel: "ทั้งหมด",
      clearFilter: "↺ ล้างตัวกรอง",
      filterTabTitle: "ตัวกรอง",
      resetAll: "ล้างทั้งหมด",
      filterListingStatus: "สถานะการลงขาย",
      filterCkdRate: "เรทราคา (CKD Rate)",
      filterFinish: "ฟอยล์ / ผิวการ์ด",
      filterCondition: "สภาพการ์ด",
      filterLanguage: "ภาษา",
      filterPriceRange: "ช่วงราคา (THB ฿)",
      minPlaceholder: "ต่ำสุด",
      maxPlaceholder: "สูงสุด",
      filterColor: "สีการ์ด (Color Identity)",
      filterCardType: "ประเภทการ์ด (Card Type)",
      filterRarity: "ระดับความหายาก (Rarity)",
      filterEdition: "ชุดการ์ด (Edition / Set)",
      editionSearchPlaceholder: "ค้นหาชื่อชุดหรือรหัส...",
      cartTitle: "ตะกร้าสินค้า",
      buyerContactLabel: "ชื่อผู้ซื้อ / ช่องทางติดต่อ (Line, FB, Discord)",
      buyerContactPlaceholder: "เช่น Line: @myname",
      cartItemsLabel: "จำนวนในตะกร้า",
      cartCkdRefLabel: "อ้างอิง Card Kingdom",
      cartDeliveryLabel: "ค่าจัดส่ง",
      cartDeliveryDiscountLabel: "ส่วนลดค่าจัดส่ง (เกิน 1,000 ส่งฟรี)",
      cartTotalLabel: "ยอดรวมทั้งหมด",
      cartClear: "ล้างตะกร้า",
      cartCheckout: "ยืนยันสั่งซื้อ & คัดลอกรายการ",
      resultCount: (n) => `แสดงผล <strong>${n}</strong> รายการ`,
      scrollMore: (shown, total) => `แสดง ${shown} จาก ${total} รายการ · เลื่อนลงเพื่อดูเพิ่ม`,
      scrollAllLoaded: (total) => `แสดงครบทั้งหมด ${total} รายการ`,
      backToTop: "↑ กลับขึ้นด้านบน",
      zoomColsLabel: (n) => `${n}/แถว`,
      emptyNoSaleTitle: "ยังไม่มีการ์ดที่ลงขาย",
      emptyNoSaleSub: "สลับไปที่แท็บ จัดการร้าน (Seller) เพื่อเลือกการ์ดที่ต้องการลงขายและตั้งเรทคูณ Card Kingdom",
      emptyNoSaleBtn: "ไปที่จัดการร้าน (Seller)",
      emptyNoMatchTitle: "ไม่พบการ์ดที่ตรงกับตัวกรอง",
      emptyNoMatchSub: "ลองปรับตัวกรองหรือคำค้นหาใหม่อีกครั้ง",
      emptyResetBtn: "รีเซ็ตตัวกรอง",
      emptyCartTitle: "ตะกร้ายังว่างอยู่",
      addToCartBtn: "+ เพิ่มลงตะกร้า",
      removeFromCartBtn: "− นำออกจากตะกร้า",
      inCartBadge: "ในตะกร้า",
      emptyCartSub: "เลือกการ์ดที่ต้องการในหน้าร้าน แล้วกด <strong>+ เพิ่มลงตะกร้า</strong>"
    },
    en: {
      navSeller: "Seller Manager",
      navBuyer: "Buyer Shop",
      ordersBtn: "Orders",
      tabHold: "On Hold",
      bulkHoldAll: "Mark On Hold (Reserved)",
      tabSoldOut: "Sold Out",
      bulkSoldOutAll: "Mark Sold Out",
      ordersDrawerTitle: "Customer Orders Queue",
      ordersDrawerSub: "First-Come, First-Served · Stock only deducts when Seller approves",
      orderSearchPlaceholder: "Search Order ID (ORD-...) or buyer...",
      orderTabPending: "Pending",
      orderTabApproved: "Approved",
      orderTabCancelled: "Cancelled",
      exportApprovedCsv: "Export CSV",
      clearCancelledBtn: "Delete All Cancelled",
      orderCreatedTitle: "Order Created!",
      orderCreatedSub: "Your order summary & Order ID are copied — paste into Messenger chat to confirm.",
      buyerNoticeRed: "Note: Some cards may already be reserved, and after placing an order please paste & send it in Messenger chat.",
      copyOrderAgain: "Copy Order Again",
      contactFacebook: "Contact Facebook ↗",
      topFacebookBtn: "Facebook",
      saveChangesBtn: "Save Changes",
      shopOpenLabel: "Shop Open",
      shopClosedLabel: "Shop Closed",
      shopClosedTitle: "Shop Temporarily Closed",
      shopClosedDesc: "Ordering is currently paused. You can still browse cards and prices, or message us on Facebook.",
      shopClosedBtn: "Shop Closed",
      addCard: "+ Add Card",
      addModalTitle: "Add Card to CSV Collection",
      addModalSub: "1. Search by card name → 2. Pick printing, finish, condition & language",
      addManualToggle: "Manual Entry",
      addSearchPlaceholder: "Search card name (e.g. Rhystic Study, Sol Ring, Ragavan)...",
      addStepHint: "Search a card name above to browse all printings",
      cancelBtn: "Cancel",
      addKeepAdding: "+ Add & Keep Adding",
      addSubmitBtn: "Add Card to CSV",
      changePrintingBtn: "Change Printing",
      lockPriceLabel: "Lock Price (skip Sync CKD Prices)",
      checkOnCk: "Check on Card Kingdom ↗",
      flipCardBtn: "Flip Card Face",
      sellingPriceLabel: "Selling Price",
      ckNotListed: "Card Kingdom price not listed",
      specEdition: "Edition",
      specCondition: "Condition",
      specFinish: "Finish",
      specLanguage: "Language",
      specType: "Card Type",
      specRarity: "Rarity",
      specTags: "Tags",
      specOracle: "Card Text",
      cardsAvailable: "Cards Available",
      rateToBaht: "Rate to Baht (฿)",
      buyerSubtitle: "Prices based on <strong>Card Kingdom USD</strong> converted to Thai Baht (฿)",
      cartSub: "Card Kingdom USD → Thai Baht (฿)",
      shareBuyerLink: "Share Buyer Link ↗",
      selectCardsBtn: "Select Cards",
      bulkActions: "Bulk Actions ▾",
      bulkSelectCards: "☑ Select Specific Cards",
      bulkRateHeader: "Set CKD Multiply Rate",
      bulkReplaceRateHeader: "Replace Entire Rate (e.g. ×25 → ×24)",
      applyBtn: "Apply",
      replaceBtn: "Replace",
      bulkListAll: "List For Sale",
      bulkNfsAll: "Mark Not For Sale",
      bulkUnlistAll: "Clear to Unlisted",
      bulkResetRates: "Reset to Global Rate",
      selPage: "Select Loaded",
      selAllFiltered: "Select Filtered",
      selClear: "Clear",
      selCount: (n) => `${n} selected`,
      bulkScopeSelected: (n) => `Applying to ${n} selected card(s)`,
      bulkScopeFiltered: (n) => `Applying to ${n} filtered card(s)`,
      checkoutCart: "Checkout Cart",
      searchPlaceholder: "Search card name, set, code, tags...",
      filtersBtn: "Filters",
      sortColor: "Sort: Color",
      sortType: "Sort: Card Type",
      sortNameAsc: "Sort: Name (A → Z)",
      sortNameDesc: "Sort: Name (Z → A)",
      sortPriceDesc: "Sort: Price THB (High → Low)",
      sortPriceAsc: "Sort: Price THB (Low → High)",
      tabAll: "All Cards",
      tabForSale: "For Sale",
      tabNotForSale: "Not For Sale",
      tabUnlisted: "Unlisted",
      ckdRateLabel: "CKD Rate:",
      allLabel: "All",
      clearFilter: "↺ Clear Filter",
      filterTabTitle: "Filters",
      resetAll: "Reset all",
      filterListingStatus: "Listing Status",
      filterCkdRate: "CKD Multiply Rate",
      filterFinish: "Finish",
      filterCondition: "Condition",
      filterLanguage: "Language",
      filterPriceRange: "Price Range (THB ฿)",
      minPlaceholder: "Min",
      maxPlaceholder: "Max",
      filterColor: "Color Identity",
      filterCardType: "Card Type",
      filterRarity: "Rarity",
      filterEdition: "Edition / Set",
      editionSearchPlaceholder: "Search set name or code...",
      cartTitle: "Your Shopping Cart",
      buyerContactLabel: "Buyer Name / Contact (Line, FB, Discord)",
      buyerContactPlaceholder: "e.g. Line: @myname",
      cartItemsLabel: "Items in Cart",
      cartCkdRefLabel: "Card Kingdom Reference",
      cartDeliveryLabel: "Delivery Fee",
      cartDeliveryDiscountLabel: "Delivery Discount (Over ฿1,000 Free)",
      cartTotalLabel: "Total to Pay",
      cartClear: "Clear",
      cartCheckout: "Place Order & Copy",
      resultCount: (n) => `Showing <strong>${n}</strong> cards`,
      scrollMore: (shown, total) => `Showing ${shown} of ${total} cards · Scroll for more`,
      scrollAllLoaded: (total) => `Showing all ${total} cards`,
      backToTop: "↑ Back to Top",
      zoomColsLabel: (n) => `${n}/row`,
      emptyNoSaleTitle: "No cards listed for sale yet",
      emptyNoSaleSub: "Switch to Seller Manager to choose cards to sell and set your Card Kingdom multiply rate.",
      emptyNoSaleBtn: "Open Seller Manager",
      emptyNoMatchTitle: "No cards match your filters",
      emptyNoMatchSub: "Try adjusting your filters or search query.",
      emptyResetBtn: "Reset Filters",
      emptyCartTitle: "Your cart is empty",
      addToCartBtn: "+ Add to Cart",
      removeFromCartBtn: "− Remove from Cart",
      inCartBadge: "In Cart",
      emptyCartSub: "Browse the Buyer Shop and click <strong>+ Add to Cart</strong> on any card you want."
    }
  };

  const BASE_HEADERS = [
    "Quantity",
    "Name",
    "Finish",
    "Condition",
    "Date Added",
    "Language",
    "Purchase Price",
    "Tags",
    "Edition Name",
    "Edition Code",
    "Multiverse Id",
    "Scryfall ID",
    "Collector Number"
  ];

  // ============================================================
  // Application State
  // ============================================================
  const state = {
    perspective: "seller", // "seller" | "buyer"
    lang: localStorage.getItem(LANG_KEY) === "en" ? "en" : "th",
    cards: [],
    extraHeaders: [],
    filename: "archidekt-collection-export-2026-12-09.csv",
    serverConnected: false,
    backendMode: "offline", // "cloudflare" | "local" | "offline"
    sellerAuthed: true,
    orders: [],
    orderTab: "pending",
    orderSearch: "",
    pendingOrdersCount: 0,

    config: loadLocalConfig(), // { globalRate: 25, rounding: 5 }
    ckCache: loadJsonCache(CK_CACHE_KEY),
    scryfallCache: loadJsonCache(SCRYFALL_CACHE_KEY),
    cart: loadJsonCache(CART_KEY), // { [cardKey]: qty }
    syncing: false,

    view: "grid", // "grid" | "table"
    zoomCols: ZOOM_LEVELS.includes(Number(localStorage.getItem(ZOOM_KEY))) ? Number(localStorage.getItem(ZOOM_KEY)) : 5,
    sort: "price-desc",
    visibleCount: SCROLL_BATCH_SIZE,
    currentFiltered: [],
    lastRenderedGroup: null,
    typeGroupCounts: new Map(),
    selectMode: false,
    selectedUids: new Set(),
    editingCardId: null,
    editStatus: "unlisted",
    addStatus: "for_sale",
    addFinish: "Normal",
    addCondition: "NM",
    addLanguage: "EN",
    addManualMode: false,
    addPrintings: [],
    addSelectedPrinting: null,
    editPrintings: [],
    editPendingPrinting: null,
    detailFlipped: false,
    editionSearch: "",
    editionDropdownOpen: false,

    filters: {
      listing: "all", // Seller only: "all" | "for_sale" | "unlisted"
      search: "",
      rates: new Set(),
      finishes: new Set(),
      conditions: new Set(),
      languages: new Set(),
      editions: new Set(),
      colors: new Set(),
      types: new Set(),
      rarities: new Set(),
      priceMin: "",
      priceMax: ""
    }
  };

  let nextUid = 1;
  let saveTimer = null;
  let configSaveTimer = null;

  // ============================================================
  // DOM References
  // ============================================================
  const $ = (id) => document.getElementById(id);

  const dom = {
    workspace: $("workspace"),
    buyerShopCountBadge: $("buyerShopCountBadge"),
    dbStatusBadge: $("dbStatusBadge"),
    dbStatusDot: $("dbStatusDot"),
    dbFilename: $("dbFilename"),
    btnOpenOrders: $("btnOpenOrders"),
    pendingOrdersBadge: $("pendingOrdersBadge"),
    btnSyncPrices: $("btnSyncPrices"),
    syncPricesLabel: $("syncPricesLabel"),
    csvFileInput: $("csvFileInput"),
    btnExportCsv: $("btnExportCsv"),
    btnOpenAddModal: $("btnOpenAddModal"),
    langSwitch: $("langSwitch"),
    btnOpenCart: $("btnOpenCart"),
    floatingCartBtn: $("floatingCartBtn"),
    floatingCartBadge: $("floatingCartBadge"),
    cartCountBadge: $("cartCountBadge"),
    cartTotalChip: $("cartTotalChip"),
    btnThemeToggle: $("btnThemeToggle"),
    btnOpenSellerLogin: $("btnOpenSellerLogin"),
    btnSellerLogout: $("btnSellerLogout"),

    countAll: $("countAll"),
    countForSale: $("countForSale"),
    countForSaleTab: $("countForSaleTab"),
    countHoldTab: $("countHoldTab"),
    countSoldOutTab: $("countSoldOutTab"),
    countNfsTab: $("countNfsTab"),
    countUnlisted: $("countUnlisted"),
    globalRateInput: $("globalRateInput"),
    ratePresets: $("ratePresets"),
    roundingSelect: $("roundingSelect"),
    kpiForSaleThb: $("kpiForSaleThb"),
    kpiForSaleUsd: $("kpiForSaleUsd"),
    btnShopStatusToggle: $("btnShopStatusToggle"),
    shopStatusLabel: $("shopStatusLabel"),
    shopClosedBanner: $("shopClosedBanner"),
    btnCopyBuyerLink: $("btnCopyBuyerLink"),

    buyerAvailableCount: $("buyerAvailableCount"),
    buyerHeroRate: $("buyerHeroRate"),
    buyerPricingSubtitle: $("buyerPricingSubtitle"),
    quickRatePills: $("quickRatePills"),
    resultCountText: $("resultCountText"),
    btnClearInline: $("btnClearInline"),

    filterSidebar: $("filterSidebar"),
    sidebarBackdrop: $("sidebarBackdrop"),
    btnToggleFilterTab: $("btnToggleFilterTab"),
    btnCloseFilterMobile: $("btnCloseFilterMobile"),
    btnResetFilters: $("btnResetFilters"),
    activeFilterCount: $("activeFilterCount"),
    toolbarFilterBadge: $("toolbarFilterBadge"),
    filterListingChips: $("filterListingChips"),
    filterRateChips: $("filterRateChips"),
    filterFinishChips: $("filterFinishChips"),
    filterConditionChips: $("filterConditionChips"),
    filterLanguageChips: $("filterLanguageChips"),
    filterPriceMin: $("filterPriceMin"),
    filterPriceMax: $("filterPriceMax"),
    filterPricePresets: $("filterPricePresets"),
    filterColorPips: $("filterColorPips"),
    colorSyncHint: $("colorSyncHint"),
    filterTypeChips: $("filterTypeChips"),
    filterRarityChips: $("filterRarityChips"),
    editionFilterGroup: $("editionFilterGroup"),
    editionSearchInput: $("editionSearchInput"),
    editionCountHint: $("editionCountHint"),
    selectedEditionsPills: $("selectedEditionsPills"),
    filterEditionList: $("filterEditionList"),

    searchInput: $("searchInput"),
    btnToggleSelectMode: $("btnToggleSelectMode"),
    btnBulkMenu: $("btnBulkMenu"),
    bulkDropdown: $("bulkDropdown"),
    bulkScopeHint: $("bulkScopeHint"),
    bulkCustomRateInput: $("bulkCustomRateInput"),
    bulkFromRateSelect: $("bulkFromRateSelect"),
    bulkToRateInput: $("bulkToRateInput"),
    bulkGlobalRateLabel: $("bulkGlobalRateLabel"),
    selectionDock: $("selectionDock"),
    selCountText: $("selCountText"),
    btnSelPage: $("btnSelPage"),
    btnSelFiltered: $("btnSelFiltered"),
    btnSelClear: $("btnSelClear"),
    selCustomRateInput: $("selCustomRateInput"),
    btnDockApplyRate: $("btnDockApplyRate"),
    btnDockListSale: $("btnDockListSale"),
    btnDockHold: $("btnDockHold"),
    btnDockSoldOut: $("btnDockSoldOut"),
    btnDockNfs: $("btnDockNfs"),
    btnDockUnlist: $("btnDockUnlist"),
    btnDockDone: $("btnDockDone"),
    cardZoomControl: $("cardZoomControl"),
    btnZoomOut: $("btnZoomOut"),
    btnZoomIn: $("btnZoomIn"),
    zoomLabel: $("zoomLabel"),
    sortSelect: $("sortSelect"),
    activeFiltersBar: $("activeFiltersBar"),
    syncProgressBar: $("syncProgressBar"),
    syncProgressFill: $("syncProgressFill"),
    syncProgressText: $("syncProgressText"),

    cardGrid: $("cardGrid"),
    cardTableWrap: $("cardTableWrap"),
    tableHeaderRow: $("tableHeaderRow"),
    cardTableBody: $("cardTableBody"),
    emptyState: $("emptyState"),
    emptyTitle: $("emptyTitle"),
    emptySubtitle: $("emptySubtitle"),
    emptyActions: $("emptyActions"),
    scrollLoadBar: $("scrollLoadBar"),
    scrollSentinel: $("scrollSentinel"),
    scrollStatusText: $("scrollStatusText"),
    btnScrollTop: $("btnScrollTop"),

    cartBackdrop: $("cartBackdrop"),
    cartDrawer: $("cartDrawer"),
    btnCloseCart: $("btnCloseCart"),
    cartDrawerSub: $("cartDrawerSub"),
    cartList: $("cartList"),
    buyerContactInput: $("buyerContactInput"),
    cartSummaryQty: $("cartSummaryQty"),
    cartSummaryUsd: $("cartSummaryUsd"),
    cartDeliveryRow: $("cartDeliveryRow"),
    cartSummaryDelivery: $("cartSummaryDelivery"),
    cartDiscountRow: $("cartDiscountRow"),
    cartSummaryDiscount: $("cartSummaryDiscount"),
    cartSummaryThb: $("cartSummaryThb"),
    btnCartClear: $("btnCartClear"),
    btnCartCheckout: $("btnCartCheckout"),

    ordersBackdrop: $("ordersBackdrop"),
    ordersDrawer: $("ordersDrawer"),
    btnRefreshOrders: $("btnRefreshOrders"),
    btnCloseOrders: $("btnCloseOrders"),
    orderSearchInput: $("orderSearchInput"),
    orderStatusTabs: $("orderStatusTabs"),
    orderPendingTabCount: $("orderPendingTabCount"),
    btnExportApprovedOrders: $("btnExportApprovedOrders"),
    btnClearCancelledOrders: $("btnClearCancelledOrders"),
    ordersList: $("ordersList"),

    orderConfirmBackdrop: $("orderConfirmBackdrop"),
    btnCloseOrderConfirm: $("btnCloseOrderConfirm"),
    orderConfirmCode: $("orderConfirmCode"),
    orderConfirmSummary: $("orderConfirmSummary"),
    btnCopyOrderConfirm: $("btnCopyOrderConfirm"),
    btnOpenFbInbox: $("btnOpenFbInbox"),

    sellerLoginBackdrop: $("sellerLoginBackdrop"),
    btnCloseSellerLogin: $("btnCloseSellerLogin"),
    btnCancelSellerLogin: $("btnCancelSellerLogin"),
    btnSellerLoginSubmit: $("btnSubmitSellerLogin"),
    sellerLoginForm: $("sellerLoginForm"),
    sellerPasswordInput: $("sellerPasswordInput"),
    sellerLoginError: $("sellerLoginError"),

    cardModalBackdrop: $("cardModalBackdrop"),
    btnCloseDetailModal: $("btnCloseDetailModal"),
    btnCancelDetail: $("btnCancelDetail"),
    detailCardFrame: $("detailCardFrame"),
    detailCardImg: $("detailCardImg"),
    btnFlipCard: $("btnFlipCard"),
    btnOpenEditPrintings: $("btnOpenEditPrintings"),
    editPrintingsPanel: $("editPrintingsPanel"),
    editPrintingsTitle: $("editPrintingsTitle"),
    editPrintFilter: $("editPrintFilter"),
    btnCloseEditPrintings: $("btnCloseEditPrintings"),
    editPrintingsGrid: $("editPrintingsGrid"),
    detailCkLink: $("detailCkLink"),
    detailScryfallLink: $("detailScryfallLink"),
    detailCardTitle: $("detailCardTitle"),
    detailPriceBanner: $("detailPriceBanner"),
    detailSpecList: $("detailSpecList"),
    btnDetailAddToCart: $("btnDetailAddToCart"),
    detailEditForm: $("detailEditForm"),
    editStatusGroup: $("editStatusGroup"),
    editPriceLocked: $("editPriceLocked"),
    editCkdPrice: $("editCkdPrice"),
    btnRefreshEditCkd: $("btnRefreshEditCkd"),
    editCustomRate: $("editCustomRate"),
    modalGlobalRateHint: $("modalGlobalRateHint"),
    editCustomThb: $("editCustomThb"),
    editQuantity: $("editQuantity"),
    editCondition: $("editCondition"),
    editFinish: $("editFinish"),
    editLanguage: $("editLanguage"),
    editTags: $("editTags"),
    btnDeleteCard: $("btnDeleteCard"),

    addModalBackdrop: $("addModalBackdrop"),
    btnCloseAddModal: $("btnCloseAddModal"),
    btnCancelAdd: $("btnCancelAdd"),
    btnToggleManualAdd: $("btnToggleManualAdd"),
    addScryfallSearch: $("addScryfallSearch"),
    addScryfallResults: $("addScryfallResults"),
    addPrintingsTitle: $("addPrintingsTitle"),
    addPrintFilter: $("addPrintFilter"),
    addPrintingsGrid: $("addPrintingsGrid"),
    addSelectedPreview: $("addSelectedPreview"),
    addPreviewImg: $("addPreviewImg"),
    addPreviewName: $("addPreviewName"),
    addPreviewSet: $("addPreviewSet"),
    addPreviewCkLink: $("addPreviewCkLink"),
    addThbPreview: $("addThbPreview"),
    addManualFields: $("addManualFields"),
    addCardForm: $("addCardForm"),
    addFinishGroup: $("addFinishGroup"),
    addConditionGroup: $("addConditionGroup"),
    addLangGroup: $("addLangGroup"),
    addLangOther: $("addLangOther"),
    addStatusGroup: $("addStatusGroup"),
    addName: $("addName"),
    addEditionName: $("addEditionName"),
    addEditionCode: $("addEditionCode"),
    addCkdPrice: $("addCkdPrice"),
    btnRefreshAddCkd: $("btnRefreshAddCkd"),
    addCustomRate: $("addCustomRate"),
    addPurchasePrice: $("addPurchasePrice"),
    addTags: $("addTags"),
    addQuantity: $("addQuantity"),
    addCollectorNum: $("addCollectorNum"),
    addScryfallId: $("addScryfallId"),
    addMultiverseId: $("addMultiverseId"),
    addCkdUrl: $("addCkdUrl"),
    btnAddKeepGoing: $("btnAddKeepGoing"),
    btnAddSubmit: $("btnAddSubmit"),

    toastContainer: $("toastContainer")
  };

  // ============================================================
  // Config & Cache Helpers
  // ============================================================
  function loadJsonCache(key) {
    try {
      return JSON.parse(localStorage.getItem(key) || "{}");
    } catch {
      return {};
    }
  }

  function persistJsonCache(key, obj) {
    try {
      localStorage.setItem(key, JSON.stringify(obj));
    } catch {}
  }

  function loadLocalConfig() {
    const def = { globalRate: 25, rounding: 5, shopOpen: true };
    try {
      const parsed = JSON.parse(localStorage.getItem(CONFIG_KEY) || "null");
      if (parsed && Number(parsed.globalRate) > 0) {
        return {
          globalRate: Number(parsed.globalRate),
          rounding: Number.isFinite(Number(parsed.rounding)) ? Number(parsed.rounding) : 5,
          shopOpen: parsed.shopOpen !== false
        };
      }
    } catch {}
    return def;
  }

  function isShopOpen() {
    return state.config.shopOpen !== false;
  }

  async function loadServerConfig() {
    if (!window.location.protocol.startsWith("http")) return;
    try {
      const res = await fetch("/api/config", { cache: "no-store" });
      if (res.ok) {
        const cfg = await res.json();
        if (cfg && Number(cfg.globalRate) > 0) {
          state.config.globalRate = Number(cfg.globalRate);
          state.config.rounding = Number.isFinite(Number(cfg.rounding)) ? Number(cfg.rounding) : 5;
          state.config.shopOpen = cfg.shopOpen !== false;
          if (typeof cfg.fbMessengerUrl === "string") {
            state.config.fbMessengerUrl = cfg.fbMessengerUrl;
          }
          persistJsonCache(CONFIG_KEY, state.config);
        }
      }
    } catch {}
  }

  function saveConfig() {
    persistJsonCache(CONFIG_KEY, state.config);
    if (!state.serverConnected) return;
    clearTimeout(configSaveTimer);
    configSaveTimer = setTimeout(async () => {
      try {
        await fetch("/api/config", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(state.config)
        });
      } catch {}
    }, 250);
  }

  function cardStableKey(c) {
    return `${(c.scryfallId || c.name).toLowerCase()}|${c.editionCode}|${c.collectorNumber}|${c.finish}|${c.condition}|${c.language}`;
  }

  // ============================================================
  // RFC-4180 CSV Parser & Serializer
  // ============================================================
  function parseCsv(text) {
    const rows = [];
    let row = [];
    let field = "";
    let inQuotes = false;

    const clean = text.replace(/^\uFEFF/, "");
    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      const next = clean[i + 1];

      if (inQuotes) {
        if (ch === '"' && next === '"') {
          field += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          field += ch;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
        } else if (ch === ",") {
          row.push(field);
          field = "";
        } else if (ch === "\r" && next === "\n") {
          row.push(field);
          rows.push(row);
          row = [];
          field = "";
          i++;
        } else if (ch === "\n") {
          row.push(field);
          rows.push(row);
          row = [];
          field = "";
        } else {
          field += ch;
        }
      }
    }
    if (field.length > 0 || row.length > 0) {
      row.push(field);
      rows.push(row);
    }
    return rows.filter((r) => r.some((cell) => cell.trim() !== ""));
  }

  function escapeCsvCell(val) {
    const str = val == null ? "" : String(val);
    if (/[",\r\n]/.test(str)) {
      return '"' + str.replace(/"/g, '""') + '"';
    }
    return str;
  }

  function hydrateCardsFromCsv(csvText) {
    const rawRows = parseCsv(csvText);
    if (rawRows.length === 0) return [];

    const headers = rawRows[0].map((h) => h.trim());
    const idx = {};
    headers.forEach((h, i) => {
      idx[h.toLowerCase()] = i;
    });

    const get = (row, name) => {
      const i = idx[name.toLowerCase()];
      return i !== undefined && i < row.length ? row[i].trim() : "";
    };

    const managedLower = new Set([
      ...BASE_HEADERS.map((h) => h.toLowerCase()),
      "for sale",
      "ckd price",
      "rate",
      "custom thb",
      "ckd url",
      "price locked",
      "market mode",
      "market price",
      "trade qty"
    ]);
    state.extraHeaders = headers.filter((h) => !managedLower.has(h.toLowerCase()));

    const cards = [];
    for (let r = 1; r < rawRows.length; r++) {
      const row = rawRows[r];
      const name = get(row, "Name");
      if (!name) continue;

      const qty = Math.max(0, parseInt(get(row, "Quantity"), 10) || 0);
      const rawForSale = get(row, "For Sale").toLowerCase();
      const legacyMode = get(row, "Market Mode").toLowerCase();
      let saleStatus = "unlisted";
      if (rawForSale === "yes" || rawForSale === "true" || rawForSale === "1" || legacyMode === "sell") {
        saleStatus = "for_sale";
      } else if (rawForSale === "hold" || rawForSale === "reserved") {
        saleStatus = "hold";
      } else if (rawForSale === "sold_out" || rawForSale === "sold" || rawForSale === "soldout") {
        saleStatus = "sold_out";
      } else if (rawForSale === "nfs" || rawForSale === "no" || rawForSale === "not_for_sale") {
        saleStatus = "not_for_sale";
      }
      const forSale = saleStatus === "for_sale";
      const rawLocked = get(row, "Price Locked").toLowerCase();
      const priceLocked = rawLocked === "yes" || rawLocked === "true" || rawLocked === "1";

      const extras = {};
      state.extraHeaders.forEach((eh) => {
        extras[eh] = get(row, eh);
      });

      cards.push({
        uid: nextUid++,
        quantity: qty,
        name,
        finish: get(row, "Finish") || "Normal",
        condition: get(row, "Condition") || "NM",
        dateAdded: get(row, "Date Added") || todayIso(),
        language: get(row, "Language") || "EN",
        purchasePrice: get(row, "Purchase Price"),
        tags: get(row, "Tags"),
        editionName: get(row, "Edition Name") || "Unknown Edition",
        editionCode: (get(row, "Edition Code") || "").toLowerCase(),
        multiverseId: get(row, "Multiverse Id") || "0",
        scryfallId: get(row, "Scryfall ID"),
        collectorNumber: get(row, "Collector Number"),

        saleStatus,
        forSale,
        ckdPrice: get(row, "CKD Price"),
        customRate: get(row, "Rate"),
        customThb: get(row, "Custom THB"),
        ckdUrl: get(row, "CKD URL"),
        priceLocked,
        extras
      });
    }
    return cards;
  }

  function serializeCardsToCsv(cardsList = state.cards) {
    const headers = [
      ...BASE_HEADERS,
      "For Sale",
      "CKD Price",
      "Rate",
      "Custom THB",
      "CKD URL",
      "Price Locked",
      ...state.extraHeaders
    ];

    const lines = [headers.map(escapeCsvCell).join(",")];
    for (const c of cardsList) {
      const cells = [
        c.quantity,
        c.name,
        c.finish,
        c.condition,
        c.dateAdded,
        c.language,
        c.purchasePrice,
        c.tags,
        c.editionName,
        c.editionCode,
        c.multiverseId,
        c.scryfallId,
        c.collectorNumber,
        c.saleStatus === "for_sale"
          ? "yes"
          : c.saleStatus === "hold"
          ? "hold"
          : c.saleStatus === "sold_out"
          ? "sold_out"
          : c.saleStatus === "not_for_sale"
          ? "nfs"
          : "",
        c.ckdPrice,
        c.customRate,
        c.customThb,
        c.ckdUrl,
        c.priceLocked ? "yes" : "",
        ...state.extraHeaders.map((eh) => c.extras?.[eh] || "")
      ];
      lines.push(cells.map(escapeCsvCell).join(","));
    }
    return lines.join("\r\n") + "\r\n";
  }

  // ============================================================
  // Database Load & Auto-Save (Cloudflare D1 + Local CSV)
  // ============================================================
  const LOCAL_ORDERS_KEY = "arcane_exchange_local_orders_v1";

  function syncAuthChrome() {
    const isCf = state.backendMode === "cloudflare";
    const publicOnly = isCf && !state.sellerAuthed;
    document.body.classList.toggle("public-buyer-only", publicOnly);
    dom.btnOpenSellerLogin.classList.toggle("hidden", !publicOnly);
    dom.btnSellerLogout.classList.toggle("hidden", !(isCf && state.sellerAuthed));
  }

  async function loadCloudflareCards() {
    const res = await fetch("/api/cards", { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    state.cards = (data.cards || []).map((c) => ({
      uid: nextUid++,
      id: c.id,
      stableKey: c.stableKey || cardStableKey(c),
      quantity: Number(c.quantity) || 0,
      name: c.name || "",
      finish: c.finish || "Normal",
      condition: c.condition || "NM",
      dateAdded: c.dateAdded || "",
      language: c.language || "EN",
      purchasePrice: c.purchasePrice || "",
      tags: c.tags || "",
      editionName: c.editionName || "",
      editionCode: (c.editionCode || "").toLowerCase(),
      multiverseId: c.multiverseId || "0",
      scryfallId: c.scryfallId || "",
      collectorNumber: c.collectorNumber || "",
      saleStatus: c.saleStatus || (c.forSale ? "for_sale" : "unlisted"),
      forSale: (c.saleStatus || (c.forSale ? "for_sale" : "unlisted")) === "for_sale",
      ckdPrice: c.ckdPrice || "",
      customRate: c.customRate || "",
      customThb: c.customThb || "",
      ckdUrl: c.ckdUrl || "",
      priceLocked: Boolean(c.priceLocked),
      extras: {}
    }));
  }

  async function loadOrders() {
    if (state.backendMode === "cloudflare") {
      if (!state.sellerAuthed) return;
      try {
        const res = await fetch("/api/orders", { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          state.orders = Array.isArray(data.orders) ? data.orders : [];
          state.pendingOrdersCount = state.orders.filter((o) => o.status === "pending").length;
        }
      } catch {}
    } else if (state.backendMode === "local") {
      try {
        const res = await fetch("/api/orders", { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          state.orders = Array.isArray(data.orders) ? data.orders : [];
          state.pendingOrdersCount = state.orders.filter((o) => o.status === "pending").length;
        }
      } catch {}
    } else {
      try {
        const saved = JSON.parse(localStorage.getItem(LOCAL_ORDERS_KEY) || "[]");
        state.orders = Array.isArray(saved) ? saved : [];
        state.pendingOrdersCount = state.orders.filter((o) => o.status === "pending").length;
      } catch {
        state.orders = [];
      }
    }
    updatePendingOrdersBadges();
  }

  async function persistLocalOrders() {
    state.pendingOrdersCount = state.orders.filter((o) => o.status === "pending").length;
    updatePendingOrdersBadges();
    if (state.backendMode === "local") {
      try {
        await fetch("/api/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json; charset=utf-8" },
          body: JSON.stringify({ ok: true, orders: state.orders })
        });
      } catch {}
    } else if (state.backendMode === "offline") {
      try {
        localStorage.setItem(LOCAL_ORDERS_KEY, JSON.stringify(state.orders));
      } catch {}
    }
  }

  function updatePendingOrdersBadges() {
    const cnt = state.pendingOrdersCount || 0;
    dom.pendingOrdersBadge.textContent = cnt;
    dom.pendingOrdersBadge.classList.toggle("hidden", cnt <= 0);
    dom.orderPendingTabCount.textContent = cnt;
  }

  async function loadDatabase() {
    if (window.location.protocol.startsWith("http")) {
      try {
        const infoRes = await fetch("/api/info", { cache: "no-store" });
        if (infoRes.ok) {
          const info = await infoRes.json();
          if (info.mode === "cloudflare") {
            state.backendMode = "cloudflare";
            state.serverConnected = true;
            state.sellerAuthed = Boolean(info.authenticated);
            state.pendingOrdersCount = Number(info.pendingOrders || 0);
            syncAuthChrome();
            await loadServerConfig();
            await loadCloudflareCards();
            updateDbStatus("connected", "Cloudflare D1 · Live");
            if (state.sellerAuthed) await loadOrders();
            else updatePendingOrdersBadges();
            return;
          }
        }
      } catch {}

      try {
        const res = await fetch("/api/csv", { cache: "no-store" });
        if (res.ok) {
          const text = await res.text();
          const fname = res.headers.get("X-CSV-Filename") || state.filename;
          state.backendMode = "local";
          state.serverConnected = true;
          state.sellerAuthed = true;
          state.filename = fname;
          state.cards = hydrateCardsFromCsv(text);
          syncAuthChrome();
          updateDbStatus("connected", `${fname} · Live CSV`);
          await loadServerConfig();
          await loadOrders();
          return;
        }
      } catch {}
    }

    state.backendMode = "offline";
    state.serverConnected = false;
    state.sellerAuthed = true;
    syncAuthChrome();
    const savedLocal = localStorage.getItem(LOCAL_CSV_KEY);
    const savedName = localStorage.getItem(LOCAL_FILENAME_KEY);
    if (savedLocal) {
      state.filename = savedName || state.filename;
      state.cards = hydrateCardsFromCsv(savedLocal);
      updateDbStatus("local", `${state.filename} · Browser Saved`);
    } else if (typeof window.__INITIAL_CSV_DATA__ === "string") {
      state.filename = window.__INITIAL_CSV_FILENAME__ || state.filename;
      state.cards = hydrateCardsFromCsv(window.__INITIAL_CSV_DATA__);
      updateDbStatus("local", `${state.filename} · Local Snapshot`);
    } else {
      state.cards = [];
      updateDbStatus("local", "No CSV loaded");
    }
    await loadOrders();
  }

  let pendingCfUpserts = new Map(); // uid -> { card, prevStableKey }
  let pendingCfDeletes = new Set(); // stableKey
  let pendingCfFullSync = false;

  function ensureUniqueStableKey(card, excludeUid = null) {
    const base = cardStableKey(card);
    const used = new Set();
    for (const item of state.cards) {
      if (excludeUid != null && item.uid === excludeUid) continue;
      used.add(item.stableKey || cardStableKey(item));
    }
    if (!used.has(base)) return base;
    let n = 2;
    while (used.has(`${base}#${n}`)) n++;
    return `${base}#${n}`;
  }

  function scheduleSave(opts = {}) {
    if (state.backendMode === "cloudflare") {
      if (!state.sellerAuthed) return;

      if (opts.fullSync) {
        pendingCfFullSync = true;
        pendingCfUpserts.clear();
        pendingCfDeletes.clear();
      } else if (opts.deletedKey) {
        pendingCfDeletes.add(opts.deletedKey);
      } else if (opts.card) {
        const existing = pendingCfUpserts.get(opts.card.uid);
        pendingCfUpserts.set(opts.card.uid, {
          card: opts.card,
          prevStableKey: existing?.prevStableKey || opts.prevStableKey || null
        });
      } else if (Array.isArray(opts.cards) && opts.cards.length > 0) {
        for (const c of opts.cards) {
          const existing = pendingCfUpserts.get(c.uid);
          pendingCfUpserts.set(c.uid, {
            card: c,
            prevStableKey: existing?.prevStableKey || null
          });
        }
      } else {
        // Fallback if called with no args
        pendingCfFullSync = true;
      }

      updateDbStatus("saving", "Saving to Cloudflare D1...");
      clearTimeout(saveTimer);
      saveTimer = setTimeout(async () => {
        const doFull = pendingCfFullSync;
        const upsertEntries = [...pendingCfUpserts.values()];
        const deleteKeys = [...pendingCfDeletes];
        pendingCfFullSync = false;
        pendingCfUpserts.clear();
        pendingCfDeletes.clear();

        try {
          if (doFull) {
            const payload = state.cards.map((c) => ({
              ...c,
              stableKey: c.stableKey || cardStableKey(c)
            }));
            const res = await fetch("/api/cards", {
              method: "POST",
              headers: { "Content-Type": "application/json; charset=utf-8" },
              body: JSON.stringify({ cards: payload })
            });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
          } else if (upsertEntries.length > 0 || deleteKeys.length > 0) {
            const upserts = upsertEntries.map(({ card, prevStableKey }) => ({
              ...card,
              stableKey: card.stableKey || cardStableKey(card),
              prevStableKey: prevStableKey || undefined
            }));
            const res = await fetch("/api/cards", {
              method: "PATCH",
              headers: { "Content-Type": "application/json; charset=utf-8" },
              body: JSON.stringify({ upserts, deletes: deleteKeys })
            });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
          }
          updateDbStatus("connected", "Cloudflare D1 · Saved");
        } catch {
          updateDbStatus("local", "D1 Save Error — Export CSV");
          toast("Could not save to Cloudflare D1. Check Seller login or Export CSV.", "error");
        }
      }, 320);
      return;
    }

    const csvText = serializeCardsToCsv(state.cards);

    if (state.serverConnected) {
      updateDbStatus("saving", "Saving to CSV...");
      clearTimeout(saveTimer);
      saveTimer = setTimeout(async () => {
        try {
          const res = await fetch("/api/csv", {
            method: "POST",
            headers: { "Content-Type": "text/csv; charset=utf-8" },
            body: csvText
          });
          if (!res.ok) throw new Error("Write failed");
          updateDbStatus("connected", `${state.filename} · Saved`);
        } catch {
          updateDbStatus("local", "Save error — Export CSV");
          toast("Could not save to server CSV. Use Export CSV.", "error");
        }
      }, 280);
    } else {
      try {
        localStorage.setItem(LOCAL_CSV_KEY, csvText);
        localStorage.setItem(LOCAL_FILENAME_KEY, state.filename);
        updateDbStatus("local", `${state.filename} · Local (Export to save)`);
      } catch {}
    }
  }

  function updateDbStatus(mode, text) {
    dom.dbFilename.textContent = text;
    dom.dbStatusDot.classList.remove("connected", "saving");
    if (mode === "connected") dom.dbStatusDot.classList.add("connected");
    if (mode === "saving") dom.dbStatusDot.classList.add("saving");
  }

  // ============================================================
  // Card Kingdom Pricing Engine (CKD USD × Rate -> Thai Baht ฿)
  // ============================================================
  function getCardKingdomEntry(card) {
    const sid = (card.scryfallId || "").trim().toLowerCase();
    if (!sid) return null;
    const isFoil = (card.finish || "").toLowerCase() !== "normal";
    const primaryKey = `${sid}|${isFoil ? "foil" : "normal"}`;
    const fallbackKey = `${sid}|${isFoil ? "normal" : "foil"}`;
    return state.ckCache[primaryKey] || state.ckCache[fallbackKey] || null;
  }

  function getCardKingdomUrl(card) {
    if (card.ckdUrl && card.ckdUrl.startsWith("http")) return card.ckdUrl;
    const ck = getCardKingdomEntry(card);
    if (ck && ck.url) return ck.url;
    // Always fall back to a working direct Card Kingdom search URL for this card
    const cleanName = (card.name || "").split("//")[0].trim();
    return `https://www.cardkingdom.com/catalog/search?search=header&filter%5Bname%5D=${encodeURIComponent(cleanName)}`;
  }

  function getScryfallMeta(card) {
    return card.scryfallId ? state.scryfallCache[card.scryfallId] || null : null;
  }

  function applyRounding(val) {
    const r = Number(state.config.rounding);
    if (!r || r <= 0) return Math.round(val * 100) / 100;
    return Math.round(val / r) * r;
  }

  function getCardPricing(card) {
    const ckUrl = getCardKingdomUrl(card);
    const rate =
      card.customRate !== "" && Number(card.customRate) > 0
        ? Number(card.customRate)
        : Number(state.config.globalRate) || 25;
    const hasCustomRate = card.customRate !== "" && Number(card.customRate) > 0;

    let ckdUsd = null;
    let source = "none";

    // 1. Seller manually entered / saved Card Kingdom price in CSV
    if (card.ckdPrice !== "" && !Number.isNaN(Number(card.ckdPrice))) {
      ckdUsd = Number(card.ckdPrice);
      source = "ckd";
    } else {
      // 2. Live Card Kingdom pricelist cache (matched by Scryfall ID, finish & condition)
      const ck = getCardKingdomEntry(card);
      if (ck) {
        const cond = (card.condition || "NM").toUpperCase();
        let p = null;
        if (cond === "NM") p = ck.nm_price ?? ck.price_retail;
        else if (cond === "LP") p = ck.ex_price ?? ck.price_retail;
        else if (cond === "MP") p = ck.vg_price ?? ck.price_retail;
        else p = ck.g_price ?? ck.price_retail;
        if (p != null && !Number.isNaN(Number(p))) {
          ckdUsd = Number(p);
          source = "ckd";
        }
      }
    }

    // Calculate THB selling price strictly from Card Kingdom USD × Rate (or fixed THB override)
    let thb = null;
    let isCustomThb = false;
    if (card.customThb !== "" && !Number.isNaN(Number(card.customThb))) {
      thb = Number(card.customThb);
      isCustomThb = true;
    } else if (ckdUsd !== null) {
      thb = applyRounding(ckdUsd * rate);
    }

    return { ckdUsd, source, rate, hasCustomRate, thb, isCustomThb, ckUrl };
  }

  // ============================================================
  // Sync Card Kingdom Prices (Pricing) + Scryfall Metadata (Colors/Rarity/Text Only)
  // ============================================================
  async function syncAllPricing(force = false) {
    if (state.syncing) return;
    state.syncing = true;
    dom.syncPricesLabel.textContent = "Syncing CKD...";
    dom.syncProgressBar.classList.remove("hidden");
    dom.syncProgressFill.style.width = "15%";
    dom.syncProgressText.textContent = "Downloading live Card Kingdom pricelist (~15–20 sec first time)...";

    let ckMatched = 0;
    let ckSkippedLocked = 0;
    let ckUpdatedCsv = false;
    let ckErrorMsg = "";

    // Step 1: Fetch real Card Kingdom prices via local server proxy (/api/ck-prices)
    if (state.backendMode === "local" && state.serverConnected) {
      try {
        const res = await fetch(`/api/ck-prices${force ? "?refresh=1" : ""}`, { cache: "no-store" });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data || !data.ok) {
          ckErrorMsg = data?.error || `HTTP ${res.status}`;
        } else if (data.prices) {
          state.ckCache = { ...state.ckCache, ...data.prices };
          persistJsonCache(CK_CACHE_KEY, state.ckCache);

          // Populate CKD Price & direct CKD URL on cards so they persist in CSV
          for (const c of state.cards) {
            if (c.priceLocked) {
              ckSkippedLocked++;
              continue;
            }
            const ck = getCardKingdomEntry(c);
            if (!ck) continue;
            const cond = (c.condition || "NM").toUpperCase();
            let p = ck.price_retail;
            if (cond === "NM" && ck.nm_price != null) p = ck.nm_price;
            else if (cond === "LP" && ck.ex_price != null) p = ck.ex_price;
            else if (cond === "MP" && ck.vg_price != null) p = ck.vg_price;
            else if ((cond === "HP" || cond === "DMG") && ck.g_price != null) p = ck.g_price;

            if (p != null && (force || c.ckdPrice === "")) {
              c.ckdPrice = Number(p).toFixed(2);
              ckUpdatedCsv = true;
            }
            if (ck.url && (force || !c.ckdUrl)) {
              c.ckdUrl = ck.url;
              ckUpdatedCsv = true;
            }
            ckMatched++;
          }

          if (ckUpdatedCsv) scheduleSave();
          renderAll();
        }
      } catch (err) {
        ckErrorMsg = err?.message || "Connection failed";
      }
    } else if (state.backendMode === "cloudflare") {
      if (force) {
        toast("On Cloudflare, sync CKD prices locally via start-market.bat then click Import CSV here to update D1.", "info");
      }
    } else {
      ckErrorMsg = "Run start-market.bat so the local server can fetch Card Kingdom prices.";
    }

    if (ckErrorMsg) {
      toast(`Card Kingdom sync failed: ${ckErrorMsg}`, "error");
    }

    // Step 2: Sync Scryfall metadata ONLY for colors, rarity, type & oracle text (NEVER prices)
    const uniqueIds = [];
    const seen = new Set();
    for (const c of state.cards) {
      const id = (c.scryfallId || "").trim();
      if (!id || seen.has(id)) continue;
      seen.add(id);
      if (!state.scryfallCache[id]) uniqueIds.push(id);
    }

    const chunkSize = 75;
    try {
      for (let i = 0; i < uniqueIds.length; i += chunkSize) {
        const chunk = uniqueIds.slice(i, i + chunkSize);
        const pct = 50 + Math.round(((i + chunk.length) / Math.max(1, uniqueIds.length)) * 50);
        dom.syncProgressFill.style.width = `${pct}%`;
        dom.syncProgressText.textContent = `Syncing card colors & rarities (${Math.min(i + chunk.length, uniqueIds.length)}/${uniqueIds.length})...`;

        const res = await fetch("https://api.scryfall.com/cards/collection", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ identifiers: chunk.map((id) => ({ id })) })
        });
        if (!res.ok) break;
        const payload = await res.json();
        for (const item of payload.data || []) {
          const faces = Array.isArray(item.card_faces) ? item.card_faces : null;
          state.scryfallCache[item.id] = {
            colors: item.color_identity && item.color_identity.length ? item.color_identity : ["C"],
            rarity: item.rarity || "",
            typeLine: item.type_line || "",
            oracleText:
              item.oracle_text ||
              (faces ? faces.map((f) => `${f.name}\n${f.oracle_text || ""}`).join("\n---\n") : ""),
            hasBack: Boolean(faces && faces.length > 1 && faces[1].image_uris),
            uri: item.scryfall_uri || ""
          };
        }
        persistJsonCache(SCRYFALL_CACHE_KEY, state.scryfallCache);
        renderAll();
        if (i + chunkSize < uniqueIds.length) await sleep(120);
      }

      dom.colorSyncHint.textContent = "Synced";
      if (!ckErrorMsg && (ckMatched > 0 || ckSkippedLocked > 0)) {
        const lockNote = ckSkippedLocked > 0 ? ` (${ckSkippedLocked} locked skipped)` : "";
        toast(`Synced live Card Kingdom prices for ${ckMatched} / ${state.cards.length} cards${lockNote}!`, "success");
      }
    } catch {
      dom.colorSyncHint.textContent = "Offline";
    } finally {
      state.syncing = false;
      dom.syncPricesLabel.textContent = "Sync CKD Prices";
      dom.syncProgressFill.style.width = "100%";
      setTimeout(() => dom.syncProgressBar.classList.add("hidden"), 450);
    }
  }

  // ============================================================
  // Perspective Switching & Card Source Scope
  // ============================================================
  function setPerspective(next) {
    if (next === "seller" && state.backendMode === "cloudflare" && !state.sellerAuthed) {
      dom.btnOpenSellerLogin.click();
      return;
    }
    state.perspective = next === "buyer" ? "buyer" : "seller";
    document.body.setAttribute("data-perspective", state.perspective);

    document.querySelectorAll(".persp-btn").forEach((btn) => {
      const active = btn.dataset.perspective === state.perspective;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
    });

    state.visibleCount = SCROLL_BATCH_SIZE;
    renderAll();
  }

  function getScopeCards() {
    if (state.perspective === "buyer") {
      return state.cards.filter(
        (c) => ((c.saleStatus === "for_sale" || c.saleStatus === "hold") && c.quantity > 0) || c.saleStatus === "sold_out"
      );
    }
    return state.cards;
  }

  // ============================================================
  // Filter & Sort Engine (Stock/Qty & Date Added REMOVED)
  // ============================================================
  const CARD_TYPES_ORDER = [
    "Creature",
    "Planeswalker",
    "Instant",
    "Sorcery",
    "Artifact",
    "Enchantment",
    "Battle",
    "Land"
  ];

  function getCardPrimaryTypes(card) {
    const meta = getScryfallMeta(card);
    if (!meta || !meta.typeLine) return [];
    const mainPart = meta.typeLine.split("—")[0];
    return CARD_TYPES_ORDER.filter((typeName) => new RegExp(`\\b${typeName}\\b`, "i").test(mainPart));
  }

  function getFilteredCards() {
    const f = state.filters;
    const q = f.search.trim().toLowerCase();
    const minP = f.priceMin !== "" ? parseFloat(f.priceMin) : null;
    const maxP = f.priceMax !== "" ? parseFloat(f.priceMax) : null;

    const base = getScopeCards();

    const filtered = base.filter((c) => {
      if (state.perspective === "seller") {
        if (f.listing === "for_sale" && c.saleStatus !== "for_sale") return false;
        if (f.listing === "hold" && c.saleStatus !== "hold") return false;
        if (f.listing === "sold_out" && c.saleStatus !== "sold_out") return false;
        if (f.listing === "not_for_sale" && c.saleStatus !== "not_for_sale") return false;
        if (f.listing === "unlisted" && c.saleStatus !== "unlisted") return false;
      }

      if (q) {
        const hay = `${c.name} ${c.editionName} ${c.editionCode} ${c.collectorNumber} ${c.tags}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      if (f.rates.size > 0) {
        const { rate } = getCardPricing(c);
        if (!f.rates.has(Number(rate))) return false;
      }

      if (f.finishes.size > 0 && !f.finishes.has(c.finish)) return false;
      if (f.conditions.size > 0 && !f.conditions.has(c.condition)) return false;
      if (f.languages.size > 0 && !f.languages.has(c.language)) return false;
      if (f.editions.size > 0 && !f.editions.has(c.editionCode)) return false;

      if (minP !== null || maxP !== null) {
        const { thb } = getCardPricing(c);
        if (thb === null) return false;
        if (minP !== null && thb < minP) return false;
        if (maxP !== null && thb > maxP) return false;
      }

      if (f.colors.size > 0) {
        const meta = getScryfallMeta(c);
        if (!meta) return false;
        const cardColors = meta.colors || ["C"];
        let match = false;
        for (const col of f.colors) {
          if (cardColors.includes(col)) {
            match = true;
            break;
          }
        }
        if (!match) return false;
      }

      if (f.types.size > 0) {
        const cardTypes = getCardPrimaryTypes(c);
        if (cardTypes.length === 0) return false;
        let match = false;
        for (const tp of f.types) {
          if (cardTypes.includes(tp)) {
            match = true;
            break;
          }
        }
        if (!match) return false;
      }

      if (f.rarities.size > 0) {
        const meta = getScryfallMeta(c);
        if (!meta || !f.rarities.has(meta.rarity)) return false;
      }

      return true;
    });

    const [field, dir] = state.sort.split("-");
    const mul = dir === "asc" ? 1 : -1;

    const getColorSortRank = (card) => {
      const meta = getScryfallMeta(card);
      if (!meta || !Array.isArray(meta.colors) || meta.colors.length === 0) return 999999;
      const wubrg = ["W", "U", "B", "R", "G"];
      const cols = meta.colors.filter((col) => wubrg.includes(col));
      if (cols.length === 0) return 100000; // Colorless (C)
      if (cols.length === 1) return wubrg.indexOf(cols[0]); // W=0, U=1, B=2, R=3, G=4
      // Multicolor: ordered by color count, then canonical WUBRG order
      const sig = cols
        .map((col) => wubrg.indexOf(col))
        .sort((x, y) => x - y)
        .reduce((acc, idx) => acc * 6 + (idx + 1), 0);
      return cols.length * 10000 + sig;
    };

    const getTypeSortRank = (card) => {
      const types = getCardPrimaryTypes(card);
      if (types.length === 0) return 999;
      return CARD_TYPES_ORDER.indexOf(types[0]);
    };

    filtered.sort((a, b) => {
      switch (field) {
        case "color": {
          const diff = getColorSortRank(a) - getColorSortRank(b);
          if (diff !== 0) return diff * mul;
          return a.name.localeCompare(b.name);
        }
        case "type": {
          const diff = getTypeSortRank(a) - getTypeSortRank(b);
          if (diff !== 0) return diff * mul;
          return a.name.localeCompare(b.name);
        }
        case "name":
          return a.name.localeCompare(b.name) * mul;
        case "price": {
          const pa = getCardPricing(a).thb ?? -1;
          const pb = getCardPricing(b).thb ?? -1;
          return (pa - pb) * mul;
        }
        default:
          return 0;
      }
    });

    return filtered;
  }

  function countActiveFilters() {
    const f = state.filters;
    let n = 0;
    if (state.perspective === "seller" && f.listing !== "all") n++;
    if (f.search.trim()) n++;
    n += f.rates.size;
    n += f.finishes.size;
    n += f.conditions.size;
    n += f.languages.size;
    n += f.editions.size;
    n += f.colors.size;
    n += f.types.size;
    n += f.rarities.size;
    if (f.priceMin !== "" || f.priceMax !== "") n++;
    return n;
  }

  function resetAllFilters() {
    state.filters.listing = "all";
    state.filters.search = "";
    state.filters.rates.clear();
    state.filters.finishes.clear();
    state.filters.conditions.clear();
    state.filters.languages.clear();
    state.filters.editions.clear();
    state.filters.colors.clear();
    state.filters.types.clear();
    state.filters.rarities.clear();
    state.filters.priceMin = "";
    state.filters.priceMax = "";
    state.visibleCount = SCROLL_BATCH_SIZE;

    dom.searchInput.value = "";
    dom.filterPriceMin.value = "";
    dom.filterPriceMax.value = "";
    renderAll();
  }

  // ============================================================
  // Buyer Cart Helpers
  // ============================================================
  function getCartQty(card) {
    return state.cart[cardStableKey(card)] || 0;
  }

  function setCartQty(card, nextQty) {
    const key = cardStableKey(card);
    const clamped = Math.max(0, Math.min(card.quantity, nextQty));
    if (clamped <= 0) {
      delete state.cart[key];
    } else {
      state.cart[key] = clamped;
    }
    persistJsonCache(CART_KEY, state.cart);
    renderAll();
  }

  function getCartItems() {
    const mapByKey = new Map();
    for (const c of state.cards) {
      if (c.forSale && c.quantity > 0) {
        mapByKey.set(cardStableKey(c), c);
      }
    }
    const items = [];
    for (const [key, qty] of Object.entries(state.cart)) {
      const card = mapByKey.get(key);
      if (card && qty > 0) {
        items.push({ card, qty: Math.min(qty, card.quantity) });
      }
    }
    return items;
  }

  function computeDeliverySummary(subtotalThb, itemCount) {
    if (!itemCount || itemCount <= 0) {
      return { deliveryFee: 0, deliveryDiscount: 0, grandTotal: 0 };
    }
    const deliveryFee = DELIVERY_FEE_THB;
    const deliveryDiscount = subtotalThb > FREE_DELIVERY_MIN_THB ? DELIVERY_FEE_THB : 0;
    return {
      deliveryFee,
      deliveryDiscount,
      grandTotal: subtotalThb + deliveryFee - deliveryDiscount
    };
  }

  function buildOrderText(items, orderCode = "") {
    const buyerNote = dom.buyerContactInput.value.trim();
    const lines = ["=== ร้านดูเถื่อน(แต่ของจิงนะ) — MTG Card Shop ORDER ==="];
    if (orderCode) lines.push(`Order ID: ${orderCode}`);
    if (buyerNote) lines.push(`Buyer: ${buyerNote}`);
    lines.push(`Rate: CKD × ${state.config.globalRate} (THB)`);
    lines.push("");

    let totalThb = 0;
    let totalUsd = 0;
    let totalQty = 0;

    for (const { card, qty } of items) {
      const p = getCardPricing(card);
      const unitThb = p.thb || 0;
      const lineThb = unitThb * qty;
      totalThb += lineThb;
      totalUsd += (p.ckdUsd || 0) * qty;
      totalQty += qty;

      const ckdPart = p.ckdUsd != null ? `CKD $${p.ckdUsd.toFixed(2)}×${p.rate}` : "Custom";
      lines.push(
        `${qty}x ${card.name} [${card.editionCode.toUpperCase()} #${card.collectorNumber}] (${card.condition}, ${card.finish}, ${card.language}) — ${ckdPart} = ${formatThb(lineThb)}`
      );
    }

    const ship = computeDeliverySummary(totalThb, totalQty);
    lines.push("");
    lines.push(`Total Items: ${totalQty} card(s)`);
    lines.push(`CKD Ref: ${formatUsd(totalUsd)}`);
    lines.push(`Delivery Fee: ${formatThb(ship.deliveryFee)}`);
    if (ship.deliveryDiscount > 0) {
      lines.push(`Delivery Discount (เกิน 1,000 ส่งฟรี): -${formatThb(ship.deliveryDiscount)}`);
    }
    lines.push(`TOTAL: ${formatThb(ship.grandTotal)}`);
    return lines.join("\n");
  }

  // ============================================================
  // Main Render Pipeline
  // ============================================================
  function renderAll() {
    const filtered = getFilteredCards();
    state.currentFiltered = filtered;

    renderHeadersAndStats(filtered);
    renderFilterSidebar();
    renderActiveFilterPills();
    renderCatalog(filtered);
    renderCartDrawer();
  }

  function t(key) {
    const dict = I18N[state.lang] || I18N.th;
    return dict[key] ?? I18N.en[key] ?? key;
  }

  function applyLanguage() {
    document.documentElement.lang = state.lang;
    dom.langSwitch.querySelectorAll(".lang-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.lang === state.lang);
    });
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const val = t(el.dataset.i18n);
      if (typeof val === "string") el.textContent = val;
    });
    document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
      const val = t(el.dataset.i18nPlaceholder);
      if (typeof val === "string") el.placeholder = val;
    });
    if (state.editingCardId != null && !dom.cardModalBackdrop.classList.contains("hidden")) {
      const activeCard = findCard(state.editingCardId);
      if (activeCard) {
        const meta = getScryfallMeta(activeCard);
        const p = getCardPricing(activeCard);
        renderDetailPriceBanner(p.thb, p.ckdUsd, p.rate, p.isCustomThb);
        renderDetailSpecList(activeCard, meta);
        const inCart = getCartQty(activeCard);
        dom.btnDetailAddToCart.textContent =
          inCart > 0
            ? t("removeFromCartBtn")
            : `${t("addToCartBtn")} (${p.thb != null ? formatThb(p.thb) : "—"})`;
      }
    }
  }

  function renderHeadersAndStats(filtered = []) {
    let forSaleCount = 0;
    let holdCount = 0;
    let soldOutCount = 0;
    let nfsCount = 0;
    let buyerShopCount = 0;
    let unlistedCount = 0;
    let forSaleThb = 0;
    let forSaleUsd = 0;

    for (const c of state.cards) {
      if (c.saleStatus === "for_sale") {
        forSaleCount++;
        if (c.quantity > 0) buyerShopCount++;
        const p = getCardPricing(c);
        const qty = Math.max(1, c.quantity);
        forSaleThb += (p.thb || 0) * qty;
        forSaleUsd += (p.ckdUsd || 0) * qty;
      } else if (c.saleStatus === "hold") {
        holdCount++;
      } else if (c.saleStatus === "sold_out") {
        soldOutCount++;
      } else if (c.saleStatus === "not_for_sale") {
        nfsCount++;
      } else {
        unlistedCount++;
      }
    }

    dom.countAll.textContent = state.cards.length;
    dom.countForSale.textContent = forSaleCount;
    dom.countForSaleTab.textContent = forSaleCount;
    dom.countHoldTab.textContent = holdCount;
    dom.countSoldOutTab.textContent = soldOutCount;
    dom.countNfsTab.textContent = nfsCount;
    dom.countUnlisted.textContent = unlistedCount;
    dom.buyerShopCountBadge.textContent = buyerShopCount;
    dom.buyerAvailableCount.textContent = buyerShopCount;
    dom.resultCountText.innerHTML = t("resultCount")(filtered.length);
    updatePendingOrdersBadges();

    dom.kpiForSaleThb.textContent = formatThb(forSaleThb);
    dom.kpiForSaleUsd.textContent = formatUsd(forSaleUsd);

    // Rate controls sync
    if (document.activeElement !== dom.globalRateInput) {
      dom.globalRateInput.value = state.config.globalRate;
    }
    dom.roundingSelect.value = String(state.config.rounding);
    dom.bulkGlobalRateLabel.textContent = state.config.globalRate;
    dom.modalGlobalRateHint.textContent = state.config.globalRate;

    dom.ratePresets.querySelectorAll(".rate-chip").forEach((btn) => {
      btn.classList.toggle("active", Number(btn.dataset.rate) === Number(state.config.globalRate));
    });

    dom.buyerHeroRate.textContent = "CKD";
    dom.buyerPricingSubtitle.innerHTML = t("buyerSubtitle");
    dom.cartDrawerSub.textContent = t("cartSub");

    // Shop Open / Closed switch & Buyer notice banner
    const shopOpen = isShopOpen();
    if (dom.btnShopStatusToggle) {
      dom.btnShopStatusToggle.classList.toggle("is-open", shopOpen);
      dom.btnShopStatusToggle.classList.toggle("is-closed", !shopOpen);
      dom.btnShopStatusToggle.setAttribute("aria-checked", shopOpen ? "true" : "false");
    }
    if (dom.shopStatusLabel) {
      dom.shopStatusLabel.textContent = shopOpen ? t("shopOpenLabel") : t("shopClosedLabel");
    }
    if (dom.shopClosedBanner) {
      dom.shopClosedBanner.classList.toggle("hidden", shopOpen);
    }

    // Selection Mode & Bulk Scope sync
    const isSeller = state.perspective === "seller";
    const selCount = state.selectedUids.size;
    document.body.classList.toggle("select-mode-active", isSeller && state.selectMode);
    dom.btnToggleSelectMode.classList.toggle("active", state.selectMode || selCount > 0);
    dom.selectionDock.classList.toggle("hidden", !(isSeller && (state.selectMode || selCount > 0)));
    dom.selCountText.textContent = t("selCount")(selCount);
    dom.bulkScopeHint.textContent =
      selCount > 0 ? t("bulkScopeSelected")(selCount) : t("bulkScopeFiltered")(filtered.length);

    // Disable Selection Dock action buttons when 0 cards are selected (prevents accidental mass-edits)
    const noSel = selCount === 0;
    dom.btnSelClear.disabled = noSel;
    dom.btnDockApplyRate.disabled = noSel;
    dom.btnDockListSale.disabled = noSel;
    dom.btnDockHold.disabled = noSel;
    dom.btnDockSoldOut.disabled = noSel;
    dom.btnDockNfs.disabled = noSel;
    dom.btnDockUnlist.disabled = noSel;
    dom.selCustomRateInput.disabled = noSel;
    dom.selectionDock.querySelectorAll("[data-dock-rate]").forEach((b) => {
      b.disabled = noSel;
    });

    // Populate "Replace Entire Rate" dropdown with all currently active rates across the entire collection
    const allRateMap = new Map();
    for (const c of state.cards) {
      const p = getCardPricing(c);
      if (p.isCustomThb) continue;
      const r = Number(p.rate);
      if (!Number.isFinite(r) || r <= 0) continue;
      allRateMap.set(r, (allRateMap.get(r) || 0) + 1);
    }
    const prevFrom = dom.bulkFromRateSelect.value;
    const allRatesSorted = [...allRateMap.entries()].sort((a, b) => a[0] - b[0]);
    dom.bulkFromRateSelect.innerHTML = allRatesSorted
      .map(([r, cnt]) => `<option value="${r}">×${r} (${cnt})</option>`)
      .join("");
    if (prevFrom && allRateMap.has(Number(prevFrom))) {
      dom.bulkFromRateSelect.value = prevFrom;
    } else if (allRateMap.has(Number(state.config.globalRate))) {
      dom.bulkFromRateSelect.value = String(state.config.globalRate);
    }

    // Seller listing tabs active state
    document.querySelectorAll(".mode-tab").forEach((btn) => {
      const active = btn.dataset.listing === state.filters.listing;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
    });

    // Cart header pill & floating bottom-right cart button
    const cartItems = getCartItems();
    const cartQty = cartItems.reduce((s, it) => s + it.qty, 0);
    const cartThb = cartItems.reduce((s, it) => s + (getCardPricing(it.card).thb || 0) * it.qty, 0);
    dom.cartCountBadge.textContent = cartQty;
    dom.cartTotalChip.textContent = formatThb(cartThb);
    dom.floatingCartBadge.textContent = cartQty;
    dom.floatingCartBtn.classList.toggle("hidden", cartQty <= 0);

    dom.cardGrid.className = `card-grid zoom-${state.zoomCols}`;
    dom.cardZoomControl.classList.toggle("hidden", state.view !== "grid");
    dom.zoomLabel.textContent = t("zoomColsLabel")(state.zoomCols);
    dom.btnZoomIn.disabled = state.zoomCols <= ZOOM_LEVELS[0];
    dom.btnZoomOut.disabled = state.zoomCols >= ZOOM_LEVELS[ZOOM_LEVELS.length - 1];

    // Active filter badges
    const activeCount = countActiveFilters();
    dom.activeFilterCount.textContent = activeCount;
    dom.activeFilterCount.classList.toggle("hidden", activeCount === 0);
    dom.toolbarFilterBadge.textContent = activeCount;
    dom.toolbarFilterBadge.classList.toggle("hidden", activeCount === 0);
  }

  function renderFilterSidebar() {
    const f = state.filters;
    const scopeCards = getScopeCards();

    // Seller listing chips
    dom.filterListingChips.querySelectorAll(".chip").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.filterListing === f.listing);
    });

    // Dynamic CKD Multiply Rate chips (ONLY show rates currently present on available cards)
    const rateCounts = new Map();
    for (const c of scopeCards) {
      const p = getCardPricing(c);
      if (p.isCustomThb) continue;
      const r = Number(p.rate);
      if (!Number.isFinite(r) || r <= 0) continue;
      rateCounts.set(r, (rateCounts.get(r) || 0) + 1);
    }
    const sortedRates = [...rateCounts.entries()].sort((a, b) => a[0] - b[0]);

    dom.filterRateChips.innerHTML = "";
    sortedRates.forEach(([rateVal, count], idx) => {
      const active = f.rates.has(rateVal);
      const btn = document.createElement("button");
      btn.className = `q-pill q-pill-c${idx % 5}` + (active ? " active" : "");
      btn.innerHTML = `${active ? '<span class="q-check">✓</span>' : '<span class="q-dot"></span>'}<span>CKD ×${rateVal}</span><span class="chip-count">(${count})</span>`;
      btn.addEventListener("click", () => {
        toggleSet(f.rates, rateVal);
        state.visibleCount = SCROLL_BATCH_SIZE;
        renderAll();
      });
      dom.filterRateChips.appendChild(btn);
    });

    // Inline Quick Rate Pills (dynamic — shows only rates that exist!)
    dom.quickRatePills.innerHTML = "";
    const allRateBtn = document.createElement("button");
    allRateBtn.className = "q-pill q-pill-all" + (f.rates.size === 0 ? " active" : "");
    allRateBtn.textContent = t("allLabel");
    allRateBtn.addEventListener("click", () => {
      f.rates.clear();
      state.visibleCount = SCROLL_BATCH_SIZE;
      renderAll();
    });
    dom.quickRatePills.appendChild(allRateBtn);

    sortedRates.forEach(([rateVal, count], idx) => {
      const active = f.rates.has(rateVal);
      const btn = document.createElement("button");
      btn.className = `q-pill q-pill-c${idx % 5}` + (active ? " active" : "");
      btn.innerHTML = `${active ? '<span class="q-check">✓</span>' : '<span class="q-dot"></span>'}<span>CKD ×${rateVal}</span><span class="chip-count">(${count})</span>`;
      btn.addEventListener("click", () => {
        toggleSet(f.rates, rateVal);
        state.visibleCount = SCROLL_BATCH_SIZE;
        renderAll();
      });
      dom.quickRatePills.appendChild(btn);
    });

    const finishes = tally(scopeCards, (c) => c.finish);
    const conditions = tally(scopeCards, (c) => c.condition);
    const languages = tally(scopeCards, (c) => c.language);

    renderFacetChips(
      dom.filterFinishChips,
      finishes,
      f.finishes,
      (val) => {
        toggleSet(f.finishes, val);
        state.visibleCount = SCROLL_BATCH_SIZE;
        renderAll();
      },
      (val) => {
        const low = String(val).toLowerCase();
        if (low === "foil") return "chip-finish-foil";
        if (low === "etched") return "chip-finish-etched";
        return "";
      }
    );

    const condOrder = ["NM", "LP", "MP", "HP", "DMG"];
    const sortedConds = [...conditions.entries()].sort((a, b) => {
      const ia = condOrder.indexOf(a[0]);
      const ib = condOrder.indexOf(b[0]);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
    renderFacetChips(
      dom.filterConditionChips,
      new Map(sortedConds),
      f.conditions,
      (val) => {
        toggleSet(f.conditions, val);
        state.visibleCount = SCROLL_BATCH_SIZE;
        renderAll();
      },
      (val) => `chip-cond-${val}`
    );

    renderFacetChips(dom.filterLanguageChips, languages, f.languages, (val) => {
      toggleSet(f.languages, val);
      state.visibleCount = SCROLL_BATCH_SIZE;
      renderAll();
    });

    dom.filterColorPips.querySelectorAll(".mana-pip").forEach((btn) => {
      btn.classList.toggle("active", f.colors.has(btn.dataset.color));
    });

    // Card Type chips (with live counts in canonical MTG order)
    const typeCounts = new Map();
    for (const c of scopeCards) {
      for (const tp of getCardPrimaryTypes(c)) {
        typeCounts.set(tp, (typeCounts.get(tp) || 0) + 1);
      }
    }
    const orderedTypes = new Map();
    for (const tp of CARD_TYPES_ORDER) {
      if (typeCounts.has(tp)) orderedTypes.set(tp, typeCounts.get(tp));
    }
    renderFacetChips(dom.filterTypeChips, orderedTypes, f.types, (val) => {
      toggleSet(f.types, val);
      state.visibleCount = SCROLL_BATCH_SIZE;
      renderAll();
    });

    dom.filterRarityChips.querySelectorAll(".chip").forEach((btn) => {
      btn.classList.toggle("active", f.rarities.has(btn.dataset.rarity));
    });

    dom.filterPricePresets.querySelectorAll(".chip").forEach((btn) => {
      const isMatch =
        btn.dataset.min === String(f.priceMin) &&
        btn.dataset.max === String(f.priceMax) &&
        (f.priceMin !== "" || f.priceMax !== "");
      btn.classList.toggle("active", isMatch);
    });

    // Edition list
    const editionMap = new Map();
    for (const c of scopeCards) {
      const code = c.editionCode || "unknown";
      if (!editionMap.has(code)) {
        editionMap.set(code, { code, name: c.editionName, count: 0 });
      }
      editionMap.get(code).count++;
    }
    const allEditions = [...editionMap.values()].sort(
      (a, b) => b.count - a.count || a.name.localeCompare(b.name)
    );
    dom.editionCountHint.textContent = `${allEditions.length} sets`;

    const eq = state.editionSearch.trim().toLowerCase();
    const visibleEditions = eq
      ? allEditions.filter((e) => e.name.toLowerCase().includes(eq) || e.code.toLowerCase().includes(eq))
      : allEditions;

    // Selected Edition chips (visible even when dropdown is collapsed)
    if (f.editions.size > 0) {
      dom.selectedEditionsPills.classList.remove("hidden");
      dom.selectedEditionsPills.innerHTML = [...f.editions]
        .map((code) => {
          const info = editionMap.get(code);
          const label = info ? `${info.code.toUpperCase()} · ${info.name}` : code.toUpperCase();
          return `<button type="button" class="chip chip-sm active" data-remove-edition="${escapeHtml(code)}" title="Remove set filter"><span>${escapeHtml(label)}</span><span>&times;</span></button>`;
        })
        .join("");
    } else {
      dom.selectedEditionsPills.classList.add("hidden");
      dom.selectedEditionsPills.innerHTML = "";
    }

    dom.filterEditionList.classList.toggle("hidden", !state.editionDropdownOpen);
    dom.filterEditionList.innerHTML = visibleEditions
      .map((ed) => {
        const active = f.editions.has(ed.code) ? " active" : "";
        return `<button type="button" class="edition-item${active}" data-edition="${escapeHtml(ed.code)}" title="${escapeHtml(ed.name)}">
          <span class="edition-name">${escapeHtml(ed.name)}</span>
          <span class="edition-meta">${escapeHtml(ed.code.toUpperCase())} · ${ed.count}</span>
        </button>`;
      })
      .join("");
  }

  function renderFacetChips(container, map, selectedSet, onClick, getExtraClass) {
    container.innerHTML = "";
    for (const [val, count] of map.entries()) {
      const btn = document.createElement("button");
      const isActive = selectedSet.has(val);
      const extra = getExtraClass ? getExtraClass(val) : "";
      btn.className = `chip${extra ? " " + extra : ""}${isActive ? " active" : ""}`;
      btn.innerHTML = `<span>${escapeHtml(val)}</span><span class="chip-count">${count}</span>`;
      btn.addEventListener("click", () => onClick(val));
      container.appendChild(btn);
    }
  }

  function renderActiveFilterPills() {
    const f = state.filters;
    const pills = [];

    if (state.perspective === "seller" && f.listing !== "all") {
      const lbl =
        f.listing === "for_sale"
          ? "Status: For Sale"
          : f.listing === "hold"
          ? "Status: On Hold"
          : f.listing === "sold_out"
          ? "Status: Sold Out"
          : f.listing === "not_for_sale"
          ? "Status: Not For Sale"
          : "Status: Unlisted";
      pills.push({
        label: lbl,
        clear: () => { f.listing = "all"; }
      });
    }
    if (f.search.trim()) {
      pills.push({
        label: `Search: "${f.search.trim()}"`,
        clear: () => { f.search = ""; dom.searchInput.value = ""; }
      });
    }
    // Note: Selected CKD Rate pills are already highlighted directly above & Clear Filter is on the right
    f.finishes.forEach((v) => pills.push({ label: `Finish: ${v}`, clear: () => f.finishes.delete(v) }));
    f.conditions.forEach((v) => pills.push({ label: `Cond: ${v}`, clear: () => f.conditions.delete(v) }));
    f.languages.forEach((v) => pills.push({ label: `Lang: ${v}`, clear: () => f.languages.delete(v) }));
    f.editions.forEach((v) => pills.push({ label: `Set: ${v.toUpperCase()}`, clear: () => f.editions.delete(v) }));
    f.colors.forEach((v) => pills.push({ label: `Color: ${v}`, clear: () => f.colors.delete(v) }));
    f.types.forEach((v) => pills.push({ label: `Type: ${v}`, clear: () => f.types.delete(v) }));
    f.rarities.forEach((v) => pills.push({ label: `Rarity: ${v}`, clear: () => f.rarities.delete(v) }));
    if (f.priceMin !== "" || f.priceMax !== "") {
      pills.push({
        label: `Price: ฿${f.priceMin || "0"} – ฿${f.priceMax || "∞"}`,
        clear: () => {
          f.priceMin = "";
          f.priceMax = "";
          dom.filterPriceMin.value = "";
          dom.filterPriceMax.value = "";
        }
      });
    }

    if (pills.length === 0) {
      dom.activeFiltersBar.classList.add("hidden");
      dom.activeFiltersBar.innerHTML = "";
      return;
    }

    dom.activeFiltersBar.classList.remove("hidden");
    dom.activeFiltersBar.innerHTML = "";
    for (const p of pills) {
      const el = document.createElement("span");
      el.className = "active-pill";
      el.innerHTML = `<span>${escapeHtml(p.label)}</span><button type="button" aria-label="Remove filter">&times;</button>`;
      el.querySelector("button").addEventListener("click", () => {
        p.clear();
        state.visibleCount = SCROLL_BATCH_SIZE;
        renderAll();
      });
      dom.activeFiltersBar.appendChild(el);
    }
  }

  let scrollObserver = null;

  function updateScrollStatusBar(shown, total) {
    if (total === 0) {
      dom.scrollLoadBar.classList.add("hidden");
      return;
    }
    dom.scrollLoadBar.classList.remove("hidden");
    if (shown < total) {
      dom.scrollStatusText.textContent = t("scrollMore")(shown, total);
    } else {
      dom.scrollStatusText.textContent = t("scrollAllLoaded")(total);
    }
    dom.btnScrollTop.classList.toggle("hidden", shown <= SCROLL_BATCH_SIZE);
  }

  function ensureScrollObserver() {
    if (!("IntersectionObserver" in window)) return;
    if (!scrollObserver) {
      scrollObserver = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            appendNextBatch();
          }
        },
        { rootMargin: "450px 0px" }
      );
    }
    scrollObserver.unobserve(dom.scrollSentinel);
    if (state.visibleCount < state.currentFiltered.length) {
      scrollObserver.observe(dom.scrollSentinel);
    }
  }

  function appendNextBatch() {
    const filtered = state.currentFiltered;
    if (!filtered || state.visibleCount >= filtered.length) return;
    const start = state.visibleCount;
    const end = Math.min(filtered.length, start + SCROLL_BATCH_SIZE);
    const nextSlice = filtered.slice(start, end);
    state.visibleCount = end;

    if (state.view === "grid") {
      dom.cardGrid.insertAdjacentHTML("beforeend", buildCardGridHtml(nextSlice));
    } else {
      dom.cardTableBody.insertAdjacentHTML("beforeend", buildCardTableRowsHtml(nextSlice));
    }

    updateScrollStatusBar(end, filtered.length);

    if (end < filtered.length) {
      requestAnimationFrame(() => {
        const rect = dom.scrollSentinel.getBoundingClientRect();
        if (rect.top <= window.innerHeight + 450) {
          appendNextBatch();
        }
      });
    } else if (scrollObserver) {
      scrollObserver.unobserve(dom.scrollSentinel);
    }
  }

  function renderCatalog(filtered) {
    if (filtered.length === 0) {
      dom.cardGrid.classList.add("hidden");
      dom.cardTableWrap.classList.add("hidden");
      dom.emptyState.classList.remove("hidden");
      dom.scrollLoadBar.classList.add("hidden");
      if (scrollObserver) scrollObserver.unobserve(dom.scrollSentinel);

      const noListedAtAll = state.perspective === "buyer" && getScopeCards().length === 0;
      if (noListedAtAll) {
        dom.emptyTitle.textContent = t("emptyNoSaleTitle");
        dom.emptySubtitle.textContent = t("emptyNoSaleSub");
        dom.emptyActions.innerHTML = `<button class="btn-pill btn-pill-primary" id="btnGoToSellerEmpty">${escapeHtml(t("emptyNoSaleBtn"))}</button>`;
        $("btnGoToSellerEmpty")?.addEventListener("click", () => setPerspective("seller"));
      } else {
        dom.emptyTitle.textContent = t("emptyNoMatchTitle");
        dom.emptySubtitle.textContent = t("emptyNoMatchSub");
        dom.emptyActions.innerHTML = `<button class="btn-pill btn-pill-primary" id="btnEmptyResetDyn">${escapeHtml(t("emptyResetBtn"))}</button>`;
        $("btnEmptyResetDyn")?.addEventListener("click", resetAllFilters);
      }
      return;
    }

    dom.emptyState.classList.add("hidden");

    const showCount = Math.min(filtered.length, Math.max(SCROLL_BATCH_SIZE, state.visibleCount));
    state.visibleCount = showCount;
    const visibleCards = filtered.slice(0, showCount);

    // Precompute Card Type group totals when Sort: Card Type is active
    state.lastRenderedGroup = null;
    state.typeGroupCounts = new Map();
    if (state.sort === "type-asc") {
      for (const c of filtered) {
        const grp = getCardTypeGroup(c);
        state.typeGroupCounts.set(grp, (state.typeGroupCounts.get(grp) || 0) + 1);
      }
    }

    if (state.view === "grid") {
      dom.cardGrid.classList.remove("hidden");
      dom.cardTableWrap.classList.add("hidden");
      renderCardGrid(visibleCards);
    } else {
      dom.cardGrid.classList.add("hidden");
      dom.cardTableWrap.classList.remove("hidden");
      renderCardTable(visibleCards);
    }

    updateScrollStatusBar(showCount, filtered.length);
    ensureScrollObserver();
  }

  function getCardColorTheme(card) {
    const meta = getScryfallMeta(card);
    if (!meta || !Array.isArray(meta.colors)) return "theme-C";
    const wubrg = ["W", "U", "B", "R", "G"];
    const cols = meta.colors.filter((col) => wubrg.includes(col));
    if (cols.length === 0) return "theme-C";
    if (cols.length === 1) return `theme-${cols[0]}`;
    return "theme-M";
  }

  function getCardTypeGroup(card) {
    const types = getCardPrimaryTypes(card);
    return types.length > 0 ? types[0] : "Other";
  }

  function renderCardGrid(cards) {
    dom.cardGrid.innerHTML = buildCardGridHtml(cards);
  }

  function buildCardGridHtml(cards) {
    const isBuyer = state.perspective === "buyer";
    const groupByType = state.sort === "type-asc";

    return cards
      .map((c) => {
        let groupHeaderHtml = "";
        if (groupByType) {
          const grp = getCardTypeGroup(c);
          if (grp !== state.lastRenderedGroup) {
            state.lastRenderedGroup = grp;
            const grpCount = state.typeGroupCounts.get(grp) || 0;
            groupHeaderHtml = `<div class="type-group-header">
              <span class="type-group-title">${escapeHtml(grp)}</span>
              <span class="type-group-count">${grpCount}</span>
              <span class="type-group-line"></span>
            </div>`;
          }
        }
        const p = getCardPricing(c);
        const finLower = c.finish.toLowerCase();
        const artClass = finLower === "foil" ? " is-foil" : finLower === "etched" ? " is-etched" : "";
        const cartQty = getCartQty(c);
        const colorTheme = getCardColorTheme(c);

        const isSelected = !isBuyer && state.selectedUids.has(c.uid);
        const isHold = c.saleStatus === "hold";
        const isSoldOut = c.saleStatus === "sold_out";
        const isNfs = c.saleStatus === "not_for_sale";
        const tileClass =
          ` ${colorTheme}` +
          (isBuyer
            ? (cartQty > 0 ? " in-cart" : "") + (isHold ? " is-hold" : "") + (isSoldOut ? " is-sold-out" : "")
            : (c.forSale ? " is-for-sale" : "") + (isHold ? " is-hold" : "") + (isSoldOut ? " is-sold-out" : "") + (isNfs ? " is-nfs" : "") + (isSelected ? " is-selected" : ""));

        const finishBadge =
          finLower === "foil"
            ? `<span class="badge badge-foil">FOIL</span>`
            : finLower === "etched"
            ? `<span class="badge badge-etched">ETCHED</span>`
            : "";
        const langBadge =
          c.language && c.language.toUpperCase() !== "EN"
            ? `<span class="badge">${escapeHtml(c.language)}</span>`
            : "";

        const cornerBtn = isBuyer
          ? cartQty > 0
            ? `<button type="button" class="card-corner-btn is-active-cart" data-action="cart-remove" title="In Cart (click to remove)">✓</button>`
            : ""
          : state.selectMode || state.selectedUids.size > 0
          ? `<button type="button" class="select-check-pill" data-action="toggle-select-card" title="Select card">${isSelected ? "✓" : ""}</button>`
          : isHold
          ? `<button type="button" class="card-corner-btn is-active-hold" data-action="toggle-sale" title="On Hold (click to list For Sale)">⏸</button>`
          : isSoldOut
          ? `<button type="button" class="card-corner-btn is-active-sold-out" data-action="toggle-sale" title="Sold Out (click to list For Sale)">⊘</button>`
          : isNfs
          ? `<button type="button" class="card-corner-btn is-active-nfs" data-action="toggle-nfs" title="Not For Sale (click to clear)">✕</button>`
          : `<button type="button" class="card-corner-btn${c.forSale ? " is-active-sell" : ""}" data-action="toggle-sale" title="${c.forSale ? "For Sale (click to unlist)" : "Click to list For Sale"}">${c.forSale ? "✓" : "☆"}</button>`;

        const ribbon = isBuyer
          ? isSoldOut
            ? `<span class="card-status-ribbon ribbon-sold-out">${state.lang === "th" ? "ขายแล้ว" : "SOLD OUT"}</span>`
            : isHold
            ? `<span class="card-status-ribbon ribbon-hold">${state.lang === "th" ? "ติดจอง" : "On Hold"}</span>`
            : cartQty > 0
            ? `<span class="card-status-ribbon ribbon-cart">${escapeHtml(t("inCartBadge"))}</span>`
            : ""
          : c.forSale
          ? `<span class="card-status-ribbon ribbon-sell">For Sale</span>`
          : isHold
          ? `<span class="card-status-ribbon ribbon-hold">On Hold</span>`
          : isSoldOut
          ? `<span class="card-status-ribbon ribbon-sold-out">Sold Out</span>`
          : isNfs
          ? `<span class="card-status-ribbon ribbon-nfs">Not For Sale</span>`
          : "";

        const thbDisplay =
          p.thb != null
            ? `<span class="thb-price">${formatThb(p.thb)}</span>`
            : `<span class="thb-price unpriced">Set CKD $</span>`;

        const rateBadge = p.isCustomThb
          ? `<span class="rate-tag">Fixed ฿</span>`
          : `<span class="rate-tag">×${p.rate}</span>`;

        const ckdShort = p.ckdUsd != null ? formatUsd(p.ckdUsd) : "N/A";

        const imgUrl = getCardImageUrl(c);
        const fallbackUrl = buildPlaceholderSvg(c);

        let bottomControlsHtml = "";
        if (isBuyer) {
          if (isSoldOut) {
            bottomControlsHtml = `
              <div class="card-actions" style="grid-template-columns:1fr">
                <button class="action-btn action-btn-sold-out-disabled" disabled>${state.lang === "th" ? "ขายแล้ว (Sold Out)" : "Sold Out"}</button>
              </div>`;
          } else if (isHold) {
            bottomControlsHtml = `
              <div class="card-actions" style="grid-template-columns:1fr">
                <button class="action-btn action-btn-hold-disabled" disabled>${state.lang === "th" ? "⏸ ติดจองแล้ว" : "⏸ On Hold"}</button>
              </div>`;
          } else if (!isShopOpen()) {
            bottomControlsHtml = `
              <div class="card-actions" style="grid-template-columns:1fr">
                <button class="action-btn action-btn-closed-disabled" disabled>${escapeHtml(t("shopClosedBtn"))}</button>
              </div>`;
          } else if (cartQty > 0) {
            bottomControlsHtml = `
              <div class="card-actions" style="grid-template-columns:1fr">
                <button class="action-btn action-btn-remove" data-action="cart-remove">${escapeHtml(t("removeFromCartBtn"))}</button>
              </div>`;
          } else {
            bottomControlsHtml = `
              <div class="card-actions" style="grid-template-columns:1fr">
                <button class="action-btn action-btn-buy" data-action="cart-add">${escapeHtml(t("addToCartBtn"))}</button>
              </div>`;
          }
        } else {
          const lockIconSvg = c.priceLocked
            ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`
            : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/></svg>`;
          bottomControlsHtml = `
            <div class="seller-inline-row">
              <label class="mini-input-wrap${c.priceLocked ? " is-locked" : ""}" title="${c.priceLocked ? "Price Locked (skipped by Sync CKD)" : "Card Kingdom price in USD"}">
                <span>$</span>
                <input type="number" data-action="ckd-price" min="0" step="0.01" placeholder="${p.ckdUsd != null ? p.ckdUsd.toFixed(2) : "CKD"}" value="${escapeHtml(c.ckdPrice)}" />
              </label>
              <label class="mini-input-wrap" title="Multiply rate override (blank = global ×${state.config.globalRate})">
                <span>×</span>
                <input type="number" data-action="custom-rate" min="1" step="0.5" placeholder="${state.config.globalRate}" value="${escapeHtml(c.customRate)}" />
              </label>
              <button type="button" class="price-lock-btn${c.priceLocked ? " active" : ""}" data-action="toggle-price-lock" title="${c.priceLocked ? "Price Locked — click to unlock" : "Lock price (skip Sync CKD Prices)"}">${lockIconSvg}</button>
            </div>
            <div class="card-actions-seller">
              <button class="action-btn action-btn-sell${c.forSale ? " active" : ""}" data-action="toggle-sale">
                ${c.forSale ? "✓ For Sale" : "Sell"}
              </button>
              <button class="action-btn action-btn-nfs${isNfs ? " active" : ""}" data-action="toggle-nfs" title="Mark as Not For Sale">
                ${isNfs ? "✕ NFS" : "Not For Sale"}
              </button>
              <button class="action-btn" data-action="detail" title="Edit details">•••</button>
            </div>`;
        }

        return `${groupHeaderHtml}<article class="card-tile${tileClass}" data-uid="${c.uid}">
          <div class="card-art-mat">
            <div class="card-art-wrap${artClass}" data-action="detail">
              <img src="${imgUrl}" alt="${escapeHtml(c.name)}" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='${fallbackUrl}'" />
              ${cornerBtn ? `<div class="card-badges-top">${cornerBtn}</div>` : ""}
              ${ribbon}
            </div>
          </div>
          <div class="card-body">
            <div class="card-name-row">
              <div class="card-name" data-action="detail" title="${escapeHtml(c.name)} (${escapeHtml(c.editionName)})">${escapeHtml(c.name)}</div>
              <div class="card-meta-badges">
                <span class="badge badge-cond-${escapeHtml(c.condition)}">${escapeHtml(c.condition)}</span>
                ${finishBadge}
                ${langBadge}
              </div>
            </div>

            <div class="price-panel">
              ${thbDisplay}
              <div class="price-inline-right">
                <a class="ckd-inline-link" href="${escapeHtml(p.ckUrl)}" target="_blank" rel="noopener" title="Open on Card Kingdom">${ckdShort}</a>
                ${rateBadge}
              </div>
            </div>

            ${bottomControlsHtml}
          </div>
        </article>`;
      })
      .join("");
  }

  function renderCardTable(cards) {
    const isBuyer = state.perspective === "buyer";

    if (isBuyer) {
      dom.tableHeaderRow.innerHTML = `
        <th>Card</th>
        <th>Edition</th>
        <th>Finish</th>
        <th>Cond</th>
        <th>Lang</th>
        <th>Card Kingdom</th>
        <th>Price (THB)</th>
        <th>Cart</th>
      `;
    } else {
      const showSelCol = state.selectMode || state.selectedUids.size > 0;
      dom.tableHeaderRow.innerHTML = `
        ${showSelCol ? "<th>✓</th>" : ""}
        <th>Card</th>
        <th>Edition</th>
        <th>Finish</th>
        <th>Cond</th>
        <th>Qty</th>
        <th>CKD ($)</th>
        <th>Rate (×)</th>
        <th>Price (THB)</th>
        <th>For Sale</th>
        <th></th>
      `;
    }

    dom.cardTableBody.innerHTML = buildCardTableRowsHtml(cards);
  }

  function buildCardTableRowsHtml(cards) {
    const isBuyer = state.perspective === "buyer";
    const groupByType = state.sort === "type-asc";
    const colSpan = isBuyer ? 8 : 11;
    return cards
      .map((c) => {
        let groupRowHtml = "";
        if (groupByType) {
          const grp = getCardTypeGroup(c);
          if (grp !== state.lastRenderedGroup) {
            state.lastRenderedGroup = grp;
            const grpCount = state.typeGroupCounts.get(grp) || 0;
            groupRowHtml = `<tr class="table-group-row"><td colspan="${colSpan}"><span class="type-group-title" style="font-size:14.5px">${escapeHtml(grp)}</span> <span class="type-group-count">${grpCount}</span></td></tr>`;
          }
        }
        const p = getCardPricing(c);
        const imgUrl = getCardImageUrl(c);
        const fallbackUrl = buildPlaceholderSvg(c);
        const ckdText = p.ckdUsd != null ? formatUsd(p.ckdUsd) : "N/A";

        if (isBuyer) {
          const cartQty = getCartQty(c);
          const isHoldRow = c.saleStatus === "hold";
          const isSoldOutRow = c.saleStatus === "sold_out";
          const cartCtrl = isSoldOutRow
            ? `<button class="action-btn action-btn-sold-out-disabled" disabled>${state.lang === "th" ? "ขายแล้ว" : "Sold Out"}</button>`
            : isHoldRow
            ? `<button class="action-btn action-btn-hold-disabled" disabled>${state.lang === "th" ? "⏸ ติดจอง" : "⏸ On Hold"}</button>`
            : !isShopOpen()
            ? `<button class="action-btn action-btn-closed-disabled" disabled>${escapeHtml(t("shopClosedBtn"))}</button>`
            : cartQty > 0
            ? `<button class="action-btn action-btn-remove" data-action="cart-remove">${escapeHtml(t("removeFromCartBtn"))}</button>`
            : `<button class="action-btn action-btn-buy" data-action="cart-add">${escapeHtml(t("addToCartBtn"))}</button>`;

          return `${groupRowHtml}<tr data-uid="${c.uid}">
            <td>
              <div class="table-card-cell" data-action="detail">
                <img class="table-thumb" src="${imgUrl}" alt="" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='${fallbackUrl}'" />
                <div><strong>${escapeHtml(c.name)}</strong><div class="card-edition">#${escapeHtml(c.collectorNumber)}</div></div>
              </div>
            </td>
            <td>${escapeHtml(c.editionName)} <span class="edition-meta">(${escapeHtml(c.editionCode.toUpperCase())})</span></td>
            <td>${escapeHtml(c.finish)}</td>
            <td><span class="badge badge-cond-${escapeHtml(c.condition)}">${escapeHtml(c.condition)}</span></td>
            <td>${escapeHtml(c.language)}</td>
            <td>
              <span class="ckd-price-text">${ckdText}</span>
              <a class="ckd-link" href="${escapeHtml(p.ckUrl)}" target="_blank" rel="noopener">CKD ↗</a>
            </td>
            <td><strong class="thb-price" style="font-size:16px">${p.thb != null ? formatThb(p.thb) : "—"}</strong> <span class="rate-tag">${p.isCustomThb ? "Fixed" : "×" + p.rate}</span></td>
            <td>${cartCtrl}</td>
          </tr>`;
        }

        const showSelCol = state.selectMode || state.selectedUids.size > 0;
        const isSelected = state.selectedUids.has(c.uid);

        return `${groupRowHtml}<tr data-uid="${c.uid}"${isSelected ? ' style="background:var(--primary-soft)"' : ""}>
          ${showSelCol ? `<td><input type="checkbox" data-action="toggle-select-card" ${isSelected ? "checked" : ""} style="width:17px;height:17px;accent-color:var(--primary);cursor:pointer" /></td>` : ""}
          <td>
            <div class="table-card-cell" data-action="detail">
              <img class="table-thumb" src="${imgUrl}" alt="" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='${fallbackUrl}'" />
              <div><strong>${escapeHtml(c.name)}</strong><div class="card-edition">#${escapeHtml(c.collectorNumber)}</div></div>
            </div>
          </td>
          <td>${escapeHtml(c.editionName)} <span class="edition-meta">(${escapeHtml(c.editionCode.toUpperCase())})</span></td>
          <td>${escapeHtml(c.finish)}</td>
          <td><span class="badge badge-cond-${escapeHtml(c.condition)}">${escapeHtml(c.condition)}</span></td>
          <td><strong>${c.quantity}</strong></td>
          <td>
            <div style="display:flex;align-items:center;gap:5px">
              <input type="number" class="inline-price-input" data-action="ckd-price" min="0" step="0.01" placeholder="${p.ckdUsd != null ? p.ckdUsd.toFixed(2) : "0.00"}" value="${escapeHtml(c.ckdPrice)}"${c.priceLocked ? ' style="border-color:#f59e0b;background:#fffbeb"' : ""} />
              <button type="button" class="price-lock-btn${c.priceLocked ? " active" : ""}" data-action="toggle-price-lock" title="${c.priceLocked ? "Price Locked — click to unlock" : "Lock price (skip Sync CKD Prices)"}">${
                c.priceLocked
                  ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`
                  : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/></svg>`
              }</button>
              <a class="ckd-link" href="${escapeHtml(p.ckUrl)}" target="_blank" rel="noopener">CKD ↗</a>
            </div>
          </td>
          <td>
            <input type="number" class="inline-price-input" style="width:58px" data-action="custom-rate" min="1" step="0.5" placeholder="${state.config.globalRate}" value="${escapeHtml(c.customRate)}" />
          </td>
          <td><strong class="thb-price" style="font-size:16px">${p.thb != null ? formatThb(p.thb) : "—"}</strong></td>
          <td>
            <div style="display:inline-flex;gap:5px">
              <button class="action-btn action-btn-sell${c.forSale ? " active" : ""}" data-action="toggle-sale" style="padding:5px 10px;font-size:12px">
                ${c.forSale ? "✓ Sell" : "Sell"}
              </button>
              <button class="action-btn action-btn-nfs${c.saleStatus === "not_for_sale" ? " active" : ""}" data-action="toggle-nfs" style="padding:5px 10px;font-size:12px">
                ${c.saleStatus === "not_for_sale" ? "✕ NFS" : "NFS"}
              </button>
            </div>
          </td>
          <td><button class="btn btn-ghost btn-xs" data-action="detail">Edit</button></td>
        </tr>`;
      })
      .join("");
  }

  // ============================================================
  // Buyer Shopping Cart Drawer
  // ============================================================
  function renderCartDrawer() {
    const items = getCartItems();
    let totalQty = 0;
    let totalUsd = 0;
    let totalThb = 0;

    if (items.length === 0) {
      dom.cartList.innerHTML = `<div class="empty-state" style="padding:40px 14px">
        <div class="empty-icon empty-icon-cart">
          <svg class="empty-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="9" cy="20" r="1.5"/>
            <circle cx="18" cy="20" r="1.5"/>
            <path d="M2.5 3h3l2.1 10.6a1.8 1.8 0 0 0 1.8 1.4h8.8a1.8 1.8 0 0 0 1.75-1.38L21.5 7H6.2"/>
          </svg>
        </div>
        <h3>${escapeHtml(t("emptyCartTitle"))}</h3>
        <p>${t("emptyCartSub")}</p>
      </div>`;
    } else {
      dom.cartList.innerHTML = items
        .map(({ card, qty }) => {
          const p = getCardPricing(card);
          const unitThb = p.thb || 0;
          const lineThb = unitThb * qty;
          totalQty += qty;
          totalUsd += (p.ckdUsd || 0) * qty;
          totalThb += lineThb;

          const imgUrl = getCardImageUrl(card);
          const fallbackUrl = buildPlaceholderSvg(card);
          const ckdNote = p.ckdUsd != null ? `CKD ${formatUsd(p.ckdUsd)} × ${p.rate}` : "Custom";

          return `<div class="desk-item" data-uid="${card.uid}">
            <img class="desk-thumb" src="${imgUrl}" alt="" onerror="this.onerror=null;this.src='${fallbackUrl}'" />
            <div class="desk-item-info">
              <div class="desk-item-name" title="${escapeHtml(card.name)}">${escapeHtml(card.name)}</div>
              <div class="desk-item-meta">${escapeHtml(card.editionCode.toUpperCase())} · ${escapeHtml(card.condition)} · ${escapeHtml(card.finish)} · ${ckdNote} <a class="ckd-link" href="${escapeHtml(p.ckUrl)}" target="_blank" rel="noopener">CKD ↗</a></div>
              <div class="desk-item-controls">
                <div class="qty-stepper">
                  <button type="button" data-cart-action="dec">−</button>
                  <span>${qty}</span>
                  <button type="button" data-cart-action="inc" ${qty >= card.quantity ? "disabled" : ""}>+</button>
                </div>
                <strong class="thb-price" style="font-size:14px">${formatThb(lineThb)}</strong>
                <button type="button" class="cart-item-remove-btn" data-cart-action="remove" title="Remove" aria-label="Remove item">&times;</button>
              </div>
            </div>
          </div>`;
        })
        .join("");
    }

    const ship = computeDeliverySummary(totalThb, totalQty);
    dom.cartSummaryQty.textContent = `${totalQty} card${totalQty === 1 ? "" : "s"} (${items.length} unique)`;
    dom.cartSummaryUsd.textContent = formatUsd(totalUsd);
    dom.cartSummaryDelivery.textContent = formatThb(ship.deliveryFee);
    dom.cartDiscountRow.classList.toggle("hidden", ship.deliveryDiscount <= 0);
    dom.cartSummaryDiscount.textContent = `-${formatThb(ship.deliveryDiscount)}`;
    dom.cartSummaryThb.textContent = formatThb(ship.grandTotal);
    const shopOpen = isShopOpen();
    dom.btnCartCheckout.disabled = items.length === 0 || !shopOpen;
    dom.btnCartCheckout.textContent = shopOpen ? t("cartCheckout") : t("shopClosedBtn");
    dom.btnCartClear.disabled = items.length === 0;
  }

  // ============================================================
  // Detail Modal (Seller Edit + Buyer Preview)
  // ============================================================
  function findCard(uid) {
    return state.cards.find((c) => c.uid === Number(uid));
  }

  async function lookupCardKingdomPricesForSids(sids, forceRefresh = false) {
    if (!state.serverConnected) return 0;
    const cleanIds = [...new Set(sids.map((s) => String(s || "").trim()).filter((s) => s.length >= 32))];
    if (cleanIds.length === 0) return 0;

    let totalMatched = 0;
    let routeMissing = false;
    for (let i = 0; i < cleanIds.length; i += 40) {
      const chunk = cleanIds.slice(i, i + 40);
      try {
        const res = await fetch(
          `/api/ck-lookup?sids=${encodeURIComponent(chunk.join(","))}${forceRefresh ? "&refresh=1" : ""}`,
          { cache: "no-store" }
        );
        if (res.status === 404) {
          routeMissing = true;
          break;
        }
        if (!res.ok) continue;
        const data = await res.json();
        if (data && data.ok && data.prices) {
          state.ckCache = { ...state.ckCache, ...data.prices };
          totalMatched += Number(data.matched || 0);
        }
      } catch {}
    }

    // Fallback to /api/ck-prices if older server.ps1 is still running without restart
    if (routeMissing) {
      toast("Restart start-market.bat once to enable live CKD prices for new cards/printings!", "sell");
      try {
        const res = await fetch(`/api/ck-prices${forceRefresh ? "?refresh=1" : ""}`, { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          if (data && data.prices) {
            state.ckCache = { ...state.ckCache, ...data.prices };
            totalMatched = Number(data.matched || Object.keys(data.prices).length);
          }
        }
      } catch {}
    }

    if (totalMatched > 0) {
      persistJsonCache(CK_CACHE_KEY, state.ckCache);
    }
    return totalMatched;
  }

  function getPrintingScryfallUsd(item, finish) {
    const p = item?.prices;
    if (!p) return null;
    const fin = String(finish || "Normal").toLowerCase();
    const raw =
      fin === "etched"
        ? p.usd_etched || p.usd_foil || p.usd
        : fin === "foil"
        ? p.usd_foil || p.usd || p.usd_etched
        : p.usd || p.usd_foil || p.usd_etched;
    if (!raw) return null;
    const num = parseFloat(raw);
    return Number.isFinite(num) ? num : null;
  }

  function resolveCkdPriceFromCache(sid, finish, condition) {
    const id = String(sid || "").trim().toLowerCase();
    if (!id) return null;
    const isFoil = String(finish || "Normal").toLowerCase() !== "normal";
    const ck =
      state.ckCache[`${id}|${isFoil ? "foil" : "normal"}`] ||
      state.ckCache[`${id}|${isFoil ? "normal" : "foil"}`] ||
      null;
    if (!ck) return null;
    const cond = String(condition || "NM").toUpperCase();
    let price = ck.price_retail;
    if (cond === "NM" && ck.nm_price != null) price = ck.nm_price;
    else if (cond === "LP" && ck.ex_price != null) price = ck.ex_price;
    else if (cond === "MP" && ck.vg_price != null) price = ck.vg_price;
    else if ((cond === "HP" || cond === "DMG") && ck.g_price != null) price = ck.g_price;
    return { price: price != null ? Number(price) : null, url: ck.url || "" };
  }

  const COND_FULL_NAMES = {
    NM: "Near Mint",
    LP: "Lightly Played",
    MP: "Moderately Played",
    HP: "Heavily Played",
    DMG: "Damaged"
  };

  function renderDetailPriceBanner(thb, ckdUsd, rate, isCustomThb = false) {
    const ckdPart =
      ckdUsd != null
        ? `<div class="detail-price-ckd">Card Kingdom: ${formatUsd(ckdUsd)}</div>
           <span class="detail-price-rate-pill">${isCustomThb ? "Fixed ฿" : `×${rate}`}</span>`
        : `<div class="detail-price-ckd">${escapeHtml(t("ckNotListed"))}</div>`;

    dom.detailPriceBanner.innerHTML = `
      <div>
        <div class="detail-price-label">${escapeHtml(t("sellingPriceLabel"))}</div>
        <strong class="detail-price-thb">${thb != null ? formatThb(thb) : "—"}</strong>
      </div>
      <div class="detail-price-right">
        ${ckdPart}
      </div>
    `;
  }

  function renderDetailSpecList(cardData, meta) {
    const condCode = String(cardData.condition || "NM").toUpperCase();
    const condFull = COND_FULL_NAMES[condCode] || "";
    const fin = String(cardData.finish || "Normal");
    const finLower = fin.toLowerCase();
    const finishHtml =
      finLower === "foil"
        ? `<span class="badge badge-foil">FOIL</span>`
        : finLower === "etched"
        ? `<span class="badge badge-etched">ETCHED</span>`
        : `<span class="detail-spec-pill">Normal</span>`;

    const setCode = (cardData.editionCode || "").toUpperCase();
    const colNum = cardData.collectorNumber ? ` #${cardData.collectorNumber}` : "";
    const editionValue = `${escapeHtml(cardData.editionName || "—")}${
      setCode ? ` <span class="detail-spec-sub">(${escapeHtml(setCode)}${escapeHtml(colNum)})</span>` : ""
    }`;

    const rows = [
      { label: t("specEdition"), valueHtml: editionValue },
      {
        label: t("specCondition"),
        valueHtml: `<span class="badge cond-${escapeHtml(condCode.toLowerCase())}">${escapeHtml(condCode)}</span>${
          condFull ? `<span class="detail-spec-sub">${escapeHtml(condFull)}</span>` : ""
        }`
      },
      { label: t("specFinish"), valueHtml: finishHtml },
      { label: t("specLanguage"), valueHtml: `<span class="detail-spec-pill">${escapeHtml(cardData.language || "EN")}</span>` }
    ];

    if (meta?.typeLine) {
      rows.push({ label: t("specType"), valueHtml: escapeHtml(meta.typeLine) });
    }
    if (meta?.rarity) {
      const rKey = meta.rarity.toLowerCase();
      rows.push({
        label: t("specRarity"),
        valueHtml: `<span class="rarity-pill rarity-${escapeHtml(rKey)}">${escapeHtml(meta.rarity)}</span>`
      });
    }
    if (cardData.tags && cardData.tags.trim()) {
      rows.push({ label: t("specTags"), valueHtml: escapeHtml(cardData.tags.trim()) });
    }
    if (meta?.oracleText) {
      rows.push({
        label: t("specOracle"),
        valueHtml: `<div class="detail-spec-oracle">${escapeHtml(meta.oracleText)}</div>`
      });
    }

    dom.detailSpecList.innerHTML = rows
      .map(
        (r) => `
        <div class="detail-spec-row">
          <div class="detail-spec-label">${escapeHtml(r.label)}</div>
          <div class="detail-spec-value">${r.valueHtml}</div>
        </div>`
      )
      .join("");
  }

  function openDetailModal(uid) {
    const c = findCard(uid);
    if (!c) return;
    state.editingCardId = c.uid;
    state.detailFlipped = false;
    state.editPrintings = [];
    state.editPendingPrinting = null;
    dom.editPrintingsPanel.classList.add("hidden");
    dom.editPrintFilter.value = "";

    const meta = getScryfallMeta(c);
    const p = getCardPricing(c);

    dom.detailCardImg.src = getCardImageUrl(c, "front");
    dom.detailCardImg.onerror = () => {
      dom.detailCardImg.onerror = null;
      dom.detailCardImg.src = buildPlaceholderSvg(c);
    };
    const finLower = (c.finish || "").toLowerCase();
    dom.detailCardFrame.classList.toggle("is-foil", finLower === "foil");
    dom.detailCardFrame.classList.toggle("is-etched", finLower === "etched");
    dom.detailCardFrame.classList.remove("foil-active");
    dom.btnFlipCard.classList.toggle("hidden", !(meta?.hasBack || c.name.includes("//")));

    dom.detailCkLink.href = p.ckUrl;
    dom.detailScryfallLink.href =
      meta?.uri || `https://scryfall.com/search?q=${encodeURIComponent(c.name)}`;

    dom.detailCardTitle.textContent = c.name;
    renderDetailPriceBanner(p.thb, p.ckdUsd, p.rate, p.isCustomThb);
    renderDetailSpecList(c, meta);

    // Buyer detail add / remove from cart toggle (large full-width CTA)
    const inCart = getCartQty(c);
    if (c.saleStatus === "sold_out") {
      dom.btnDetailAddToCart.textContent = state.lang === "th" ? "ขายแล้ว (Sold Out)" : "Sold Out";
      dom.btnDetailAddToCart.className = "btn-pill action-btn-sold-out-disabled btn-detail-cta";
      dom.btnDetailAddToCart.disabled = true;
    } else if (c.saleStatus === "hold") {
      dom.btnDetailAddToCart.textContent = state.lang === "th" ? "⏸ ติดจองแล้ว" : "⏸ On Hold";
      dom.btnDetailAddToCart.className = "btn-pill action-btn-hold-disabled btn-detail-cta";
      dom.btnDetailAddToCart.disabled = true;
    } else if (!isShopOpen()) {
      dom.btnDetailAddToCart.textContent = t("shopClosedBtn");
      dom.btnDetailAddToCart.className = "btn-pill action-btn-closed-disabled btn-detail-cta";
      dom.btnDetailAddToCart.disabled = true;
    } else if (inCart > 0) {
      dom.btnDetailAddToCart.textContent = t("removeFromCartBtn");
      dom.btnDetailAddToCart.className = "btn-pill action-btn-remove btn-detail-cta";
      dom.btnDetailAddToCart.disabled = false;
    } else {
      dom.btnDetailAddToCart.textContent = `${t("addToCartBtn")} (${p.thb != null ? formatThb(p.thb) : "—"})`;
      dom.btnDetailAddToCart.className = "btn-pill btn-pill-primary btn-detail-cta";
      dom.btnDetailAddToCart.disabled = !c.forSale || c.quantity <= 0;
    }

    // Seller form fields
    state.editStatus = c.saleStatus || (c.forSale ? "for_sale" : "unlisted");
    syncStatusGroup(dom.editStatusGroup, state.editStatus);
    dom.editPriceLocked.checked = Boolean(c.priceLocked);
    dom.editCkdPrice.value = c.ckdPrice;
    dom.editCustomRate.value = c.customRate;
    dom.editCustomThb.value = c.customThb;
    dom.editQuantity.value = c.quantity;
    dom.editCondition.value = c.condition;
    dom.editFinish.value = c.finish;
    dom.editLanguage.value = c.language;
    dom.editTags.value = c.tags;

    dom.cardModalBackdrop.classList.remove("hidden");
  }

  function renderEditPrintingsGrid() {
    const c = findCard(state.editingCardId);
    const activeSid = state.editPendingPrinting?.id || c?.scryfallId || "";
    const q = (dom.editPrintFilter.value || "").trim().toLowerCase();
    const list = q
      ? state.editPrintings.filter(
          (item) =>
            (item.set_name || "").toLowerCase().includes(q) ||
            (item.set || "").toLowerCase().includes(q) ||
            (item.collector_number || "").toLowerCase().includes(q)
        )
      : state.editPrintings;

    dom.editPrintingsTitle.textContent = `Printings (${list.length}/${state.editPrintings.length})`;
    if (list.length === 0) {
      dom.editPrintingsGrid.innerHTML = `<div class="printings-placeholder"><p>No matching printings.</p></div>`;
      return;
    }

    const fin = dom.editFinish.value || "Normal";
    const cond = dom.editCondition.value || "NM";

    dom.editPrintingsGrid.innerHTML = list
      .map((item) => {
        const img = item.image_uris?.small || item.card_faces?.[0]?.image_uris?.small || "";
        const active = activeSid.toLowerCase() === item.id.toLowerCase() ? " active" : "";
        const ckInfo = resolveCkdPriceFromCache(item.id, fin, cond);
        const sfUsd = getPrintingScryfallUsd(item, fin);
        const priceRow = `<div class="printing-prices-row">
          ${ckInfo?.price != null ? `<span class="printing-ckd-price">CKD ${formatUsd(ckInfo.price)}</span>` : ""}
          ${sfUsd != null ? `<span class="printing-sf-price">SF ${formatUsd(sfUsd)}</span>` : ""}
        </div>`;
        const year = (item.released_at || "").slice(0, 4);
        return `<button type="button" class="printing-card${active}" data-edit-print-id="${escapeHtml(item.id)}" title="${escapeHtml(item.set_name)} (${escapeHtml((item.set || "").toUpperCase())} #${escapeHtml(item.collector_number)})">
          <img src="${escapeHtml(img)}" alt="${escapeHtml(item.name)}" loading="lazy" />
          <div class="printing-set-name">${escapeHtml(item.set_name)}</div>
          <div class="printing-meta-row">
            <span>${escapeHtml((item.set || "").toUpperCase())} #${escapeHtml(item.collector_number)}${year ? " · " + year : ""}</span>
          </div>
          ${priceRow}
        </button>`;
      })
      .join("");
  }

  async function openEditPrintingsPicker() {
    const c = findCard(state.editingCardId);
    if (!c) return;
    dom.editPrintingsPanel.classList.remove("hidden");
    dom.editPrintingsTitle.textContent = "Loading printings...";
    dom.editPrintingsGrid.innerHTML = `<div class="printings-placeholder"><p>Loading all printings of "${escapeHtml(c.name)}"...</p></div>`;

    try {
      const res = await fetch(
        `https://api.scryfall.com/cards/search?q=${encodeURIComponent(`!"${c.name}"`)}&unique=prints&order=released&dir=desc`
      );
      if (!res.ok) throw new Error("Not found");
      const data = await res.json();
      state.editPrintings = (data.data || []).filter((it) => it.paper !== false);
      if (state.editPrintings.length === 0) state.editPrintings = data.data || [];
      renderEditPrintingsGrid();

      // Lookup live Card Kingdom prices for all printings of this card
      if (state.editPrintings.length > 0) {
        await lookupCardKingdomPricesForSids(state.editPrintings.map((it) => it.id), false);
        renderEditPrintingsGrid();
      }
    } catch {
      dom.editPrintingsTitle.textContent = "Error";
      dom.editPrintingsGrid.innerHTML = `<div class="printings-placeholder"><p>Could not load printings from Scryfall.</p></div>`;
    }
  }

  async function applyEditPrintingSelection(item) {
    const c = findCard(state.editingCardId);
    if (!c || !item) return;
    state.editPendingPrinting = item;

    // Cache Scryfall metadata for this printing
    const faces = Array.isArray(item.card_faces) ? item.card_faces : null;
    state.scryfallCache[item.id] = {
      colors: item.color_identity && item.color_identity.length ? item.color_identity : ["C"],
      rarity: item.rarity || "",
      typeLine: item.type_line || "",
      oracleText:
        item.oracle_text ||
        (faces ? faces.map((f) => `${f.name}\n${f.oracle_text || ""}`).join("\n---\n") : ""),
      hasBack: Boolean(faces && faces.length > 1 && faces[1].image_uris),
      uri: item.scryfall_uri || ""
    };
    persistJsonCache(SCRYFALL_CACHE_KEY, state.scryfallCache);

    // Update preview art & spec rows immediately
    const imgUrl = item.image_uris?.normal || item.card_faces?.[0]?.image_uris?.normal || getCardImageUrl({ scryfallId: item.id });
    dom.detailCardImg.src = imgUrl;
    renderDetailSpecList(
      {
        editionName: item.set_name,
        editionCode: item.set,
        collectorNumber: item.collector_number,
        condition: dom.editCondition.value,
        finish: dom.editFinish.value,
        language: dom.editLanguage.value,
        tags: dom.editTags.value
      },
      state.scryfallCache[item.id]
    );
    dom.detailScryfallLink.href = item.scryfall_uri || dom.detailScryfallLink.href;

    renderEditPrintingsGrid();

    // Auto-refresh Card Kingdom price for this printing
    let ckInfo = resolveCkdPriceFromCache(item.id, dom.editFinish.value, dom.editCondition.value);
    if (!ckInfo && state.serverConnected) {
      await lookupCardKingdomPricesForSids([item.id], false);
      ckInfo = resolveCkdPriceFromCache(item.id, dom.editFinish.value, dom.editCondition.value);
    }
    if (ckInfo?.price != null) {
      dom.editCkdPrice.value = ckInfo.price.toFixed(2);
      const rate = parseFloat(dom.editCustomRate.value) || Number(state.config.globalRate) || 25;
      renderDetailPriceBanner(applyRounding(ckInfo.price * rate), ckInfo.price, rate, false);
    } else {
      dom.editCkdPrice.value = "";
    }
    if (ckInfo?.url) {
      dom.detailCkLink.href = ckInfo.url;
    }
    toast(`Selected ${item.set_name} (#${item.collector_number})${ckInfo?.price != null ? " · CKD " + formatUsd(ckInfo.price) : ""}. Click Save to CSV!`, "success");
  }

  function closeDetailModal() {
    dom.cardModalBackdrop.classList.add("hidden");
    dom.editPrintingsPanel.classList.add("hidden");
    state.editingCardId = null;
    state.editPendingPrinting = null;
  }

  // ============================================================
  // Add Card Modal (Seller Only)
  // ============================================================
  let scryfallSearchTimer = null;

  function syncStatusGroup(container, status) {
    container.querySelectorAll("[data-status]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.status === status);
    });
  }

  function setCardStatus(card, status) {
    card.saleStatus = status;
    card.forSale = status === "for_sale";
    if (status === "for_sale" && (!card.quantity || card.quantity < 1)) {
      card.quantity = 1;
    }
  }

  function syncAddOptionPills() {
    dom.addFinishGroup.querySelectorAll("[data-finish]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.finish === state.addFinish);
    });
    dom.addConditionGroup.querySelectorAll("[data-cond]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.cond === state.addCondition);
    });
    const isPresetLang = state.addLanguage === "EN" || state.addLanguage === "JP";
    dom.addLangGroup.querySelectorAll("[data-lang-code]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.langCode === state.addLanguage);
    });
    dom.addLangOther.value = isPresetLang ? "" : state.addLanguage;
    dom.addLangOther.classList.toggle("active", !isPresetLang);
    syncStatusGroup(dom.addStatusGroup, state.addStatus);
  }

  function updateAddCkdPriceFromCache() {
    const sid = (dom.addScryfallId.value || "").trim().toLowerCase();
    if (!sid) {
      updateAddThbPreview();
      return;
    }
    const ckInfo = resolveCkdPriceFromCache(sid, state.addFinish, state.addCondition);
    if (ckInfo) {
      if (ckInfo.price != null) dom.addCkdPrice.value = ckInfo.price.toFixed(2);
      if (ckInfo.url) {
        dom.addCkdUrl.value = ckInfo.url;
        dom.addPreviewCkLink.href = ckInfo.url;
      }
    }
    updateAddThbPreview();
  }

  function updateAddThbPreview() {
    const ckdVal = parseFloat(dom.addCkdPrice.value);
    const rateVal = parseFloat(dom.addCustomRate.value) || Number(state.config.globalRate) || 25;
    if (Number.isFinite(ckdVal) && ckdVal > 0) {
      dom.addThbPreview.textContent = formatThb(applyRounding(ckdVal * rateVal));
    } else {
      dom.addThbPreview.textContent = "—";
    }
  }

  function renderAddPrintingsGrid() {
    const q = (dom.addPrintFilter.value || "").trim().toLowerCase();
    const list = q
      ? state.addPrintings.filter(
          (item) =>
            (item.set_name || "").toLowerCase().includes(q) ||
            (item.set || "").toLowerCase().includes(q) ||
            (item.collector_number || "").toLowerCase().includes(q)
        )
      : state.addPrintings;

    dom.addPrintingsTitle.textContent = `Printings (${list.length}/${state.addPrintings.length})`;
    if (list.length === 0) {
      dom.addPrintingsGrid.innerHTML = `<div class="printings-placeholder"><p>No matching printings found.</p></div>`;
      return;
    }

    dom.addPrintingsGrid.innerHTML = list
      .map((item) => {
        const img = item.image_uris?.small || item.card_faces?.[0]?.image_uris?.small || "";
        const active = state.addSelectedPrinting?.id === item.id ? " active" : "";
        const fins = Array.isArray(item.finishes) ? item.finishes : [];
        const finDots = [
          fins.includes("nonfoil") ? `<span class="fin-dot" title="Normal">N</span>` : "",
          fins.includes("foil") ? `<span class="fin-dot fin-dot-foil" title="Foil">F</span>` : "",
          fins.includes("etched") ? `<span class="fin-dot fin-dot-etched" title="Etched">E</span>` : ""
        ].join("");
        const ckInfo = resolveCkdPriceFromCache(item.id, state.addFinish, state.addCondition);
        const sfUsd = getPrintingScryfallUsd(item, state.addFinish);
        const priceRow = `<div class="printing-prices-row">
          ${ckInfo?.price != null ? `<span class="printing-ckd-price">CKD ${formatUsd(ckInfo.price)}</span>` : ""}
          ${sfUsd != null ? `<span class="printing-sf-price">SF ${formatUsd(sfUsd)}</span>` : ""}
        </div>`;
        const year = (item.released_at || "").slice(0, 4);
        return `<button type="button" class="printing-card${active}" data-print-id="${escapeHtml(item.id)}" title="${escapeHtml(item.set_name)} (${escapeHtml((item.set || "").toUpperCase())} #${escapeHtml(item.collector_number)})">
          <img src="${escapeHtml(img)}" alt="${escapeHtml(item.name)}" loading="lazy" />
          <div class="printing-set-name">${escapeHtml(item.set_name)}</div>
          <div class="printing-meta-row">
            <span>${escapeHtml((item.set || "").toUpperCase())} #${escapeHtml(item.collector_number)}${year ? " · " + year : ""}</span>
            <span class="printing-finishes">${finDots}</span>
          </div>
          ${priceRow}
        </button>`;
      })
      .join("");
  }

  function selectAddPrinting(item) {
    if (!item) return;
    state.addSelectedPrinting = item;

    dom.addName.value = item.name || "";
    dom.addEditionName.value = item.set_name || "";
    dom.addEditionCode.value = (item.set || "").toLowerCase();
    dom.addCollectorNum.value = item.collector_number || "";
    dom.addScryfallId.value = item.id || "";
    dom.addMultiverseId.value = (item.multiverse_ids && item.multiverse_ids[0]) || "0";
    dom.addCkdPrice.value = "";
    dom.addCkdUrl.value = "";

    // Cache Scryfall metadata right away (colors, rarity, type, oracle text — never Scryfall prices)
    const faces = Array.isArray(item.card_faces) ? item.card_faces : null;
    state.scryfallCache[item.id] = {
      colors: item.color_identity && item.color_identity.length ? item.color_identity : ["C"],
      rarity: item.rarity || "",
      typeLine: item.type_line || "",
      oracleText:
        item.oracle_text ||
        (faces ? faces.map((f) => `${f.name}\n${f.oracle_text || ""}`).join("\n---\n") : ""),
      hasBack: Boolean(faces && faces.length > 1 && faces[1].image_uris),
      uri: item.scryfall_uri || ""
    };
    persistJsonCache(SCRYFALL_CACHE_KEY, state.scryfallCache);

    // Highlight available finishes for this printing & auto-switch if current finish doesn't exist
    const fins = Array.isArray(item.finishes) ? item.finishes : ["nonfoil", "foil"];
    const finMap = { Normal: "nonfoil", Foil: "foil", Etched: "etched" };
    dom.addFinishGroup.querySelectorAll("[data-finish]").forEach((btn) => {
      const avail = fins.includes(finMap[btn.dataset.finish]);
      btn.classList.toggle("unavailable", !avail);
    });
    if (!fins.includes(finMap[state.addFinish])) {
      if (fins.includes("nonfoil")) state.addFinish = "Normal";
      else if (fins.includes("foil")) state.addFinish = "Foil";
      else if (fins.includes("etched")) state.addFinish = "Etched";
    }
    syncAddOptionPills();

    // Update preview banner
    const previewImg = item.image_uris?.small || item.card_faces?.[0]?.image_uris?.small || "";
    dom.addPreviewImg.src = previewImg;
    dom.addPreviewName.textContent = item.name;
    dom.addPreviewSet.textContent = `${item.set_name} · ${(item.set || "").toUpperCase()} #${item.collector_number}`;
    const cleanName = (item.name || "").split("//")[0].trim();
    dom.addPreviewCkLink.href = `https://www.cardkingdom.com/catalog/search?search=header&filter%5Bname%5D=${encodeURIComponent(cleanName)}`;
    dom.addSelectedPreview.classList.remove("hidden");

    updateAddCkdPriceFromCache();
    renderAddPrintingsGrid();
  }

  async function loadCardPrintingsForAdd(cardName) {
    const clean = cardName.trim();
    if (!clean) return;
    dom.addScryfallResults.classList.add("hidden");
    dom.addScryfallSearch.value = clean;
    dom.addPrintFilter.value = "";
    dom.addPrintFilter.classList.add("hidden");
    dom.addPrintingsTitle.textContent = "Loading printings...";
    dom.addPrintingsGrid.innerHTML = `<div class="printings-placeholder"><p>Loading all printings of "${escapeHtml(clean)}"...</p></div>`;

    try {
      let res = await fetch(
        `https://api.scryfall.com/cards/search?q=${encodeURIComponent(`!"${clean}"`)}&unique=prints&order=released&dir=desc`
      );
      if (!res.ok) {
        res = await fetch(
          `https://api.scryfall.com/cards/search?q=${encodeURIComponent(clean)}&unique=prints&order=released&dir=desc`
        );
      }
      if (!res.ok) {
        state.addPrintings = [];
        dom.addPrintingsTitle.textContent = "Printings (0)";
        dom.addPrintingsGrid.innerHTML = `<div class="printings-placeholder"><p>No printings found for "${escapeHtml(clean)}". Try another name or use Manual Entry.</p></div>`;
        return;
      }
      const data = await res.json();
      state.addPrintings = (data.data || []).filter((it) => it.paper !== false);
      if (state.addPrintings.length === 0) state.addPrintings = data.data || [];
      dom.addPrintFilter.classList.toggle("hidden", state.addPrintings.length < 4);
      if (state.addPrintings.length > 0) {
        selectAddPrinting(state.addPrintings[0]);
        // Live lookup Card Kingdom prices for ALL printings of this card!
        if (state.serverConnected) {
          dom.addPrintingsTitle.textContent = `Printings (${state.addPrintings.length}) · Fetching CKD...`;
          await lookupCardKingdomPricesForSids(state.addPrintings.map((it) => it.id), false);
          updateAddCkdPriceFromCache();
          renderAddPrintingsGrid();
        }
      } else {
        renderAddPrintingsGrid();
      }
    } catch {
      dom.addPrintingsTitle.textContent = "Offline";
      dom.addPrintingsGrid.innerHTML = `<div class="printings-placeholder"><p>Could not load printings from Scryfall. Click <strong>Manual Entry</strong> to add manually.</p></div>`;
    }
  }

  function openAddModal() {
    dom.addCardForm.reset();
    state.addStatus = "for_sale";
    state.addFinish = "Normal";
    state.addCondition = "NM";
    state.addLanguage = "EN";
    state.addManualMode = false;
    state.addPrintings = [];
    state.addSelectedPrinting = null;

    dom.addQuantity.value = "1";
    dom.addScryfallId.value = "";
    dom.addMultiverseId.value = "0";
    dom.addCkdUrl.value = "";
    dom.addScryfallSearch.value = "";
    dom.addScryfallResults.innerHTML = "";
    dom.addScryfallResults.classList.add("hidden");
    dom.addSelectedPreview.classList.add("hidden");
    dom.addManualFields.classList.add("hidden");
    dom.addPrintFilter.value = "";
    dom.addPrintFilter.classList.add("hidden");
    dom.addPrintingsTitle.textContent = "Select Printing";
    dom.addPrintingsGrid.innerHTML = `<div class="printings-placeholder"><div class="empty-icon"><svg class="empty-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7.5"/><line x1="21" y1="21" x2="16.4" y2="16.4"/></svg></div><p>${escapeHtml(t("addStepHint"))}</p></div>`;
    dom.addFinishGroup.querySelectorAll("[data-finish]").forEach((b) => b.classList.remove("unavailable"));
    syncAddOptionPills();
    updateAddThbPreview();

    dom.addModalBackdrop.classList.remove("hidden");
    setTimeout(() => dom.addScryfallSearch.focus(), 50);
  }

  function closeAddModal() {
    dom.addModalBackdrop.classList.add("hidden");
  }

  async function searchScryfallForAdd(query) {
    const q = query.trim();
    if (q.length < 2) {
      dom.addScryfallResults.classList.add("hidden");
      return;
    }

    try {
      const res = await fetch(`https://api.scryfall.com/cards/autocomplete?q=${encodeURIComponent(q)}`);
      if (!res.ok) {
        dom.addScryfallResults.classList.add("hidden");
        return;
      }
      const data = await res.json();
      const names = (data.data || []).slice(0, 12);
      if (names.length === 0) {
        dom.addScryfallResults.innerHTML = `<div style="padding:10px 14px;color:var(--text-muted);font-size:12.5px">No card names matched. Press Enter to search or use Manual Entry.</div>`;
        dom.addScryfallResults.classList.remove("hidden");
        return;
      }
      dom.addScryfallResults.innerHTML = names
        .map(
          (name) =>
            `<button type="button" class="scryfall-result-item" data-card-name="${escapeHtml(name)}">${escapeHtml(name)}</button>`
        )
        .join("");

      dom.addScryfallResults.querySelectorAll("[data-card-name]").forEach((btn) => {
        btn.addEventListener("click", () => loadCardPrintingsForAdd(btn.dataset.cardName));
      });
      dom.addScryfallResults.classList.remove("hidden");
    } catch {
      dom.addScryfallResults.classList.add("hidden");
    }
  }

  // ============================================================
  // Event Binding
  // ============================================================
  function bindEvents() {
    // 2-Perspective Switcher
    document.querySelectorAll(".persp-btn").forEach((btn) => {
      btn.addEventListener("click", () => setPerspective(btn.dataset.perspective));
    });

    // Seller Listing Tabs
    document.querySelectorAll(".mode-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.filters.listing = btn.dataset.listing;
        state.visibleCount = SCROLL_BATCH_SIZE;
        renderAll();
      });
    });

    // Seller Global Multiply Rate Control (e.g. CKD x 25 -> THB)
    const updateGlobalRate = (val) => {
      const num = parseFloat(val);
      if (!Number.isFinite(num) || num <= 0) return;
      state.config.globalRate = num;
      saveConfig();
      renderAll();
    };

    dom.globalRateInput.addEventListener("input", () => updateGlobalRate(dom.globalRateInput.value));
    dom.ratePresets.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-rate]");
      if (!btn) return;
      dom.globalRateInput.value = btn.dataset.rate;
      updateGlobalRate(btn.dataset.rate);
      toast(`Multiply rate set to CKD × ${btn.dataset.rate} (THB)`, "sell");
    });

    dom.roundingSelect.addEventListener("change", () => {
      state.config.rounding = Number(dom.roundingSelect.value);
      saveConfig();
      renderAll();
    });

    if (dom.btnShopStatusToggle) {
      dom.btnShopStatusToggle.addEventListener("click", () => {
        const nextOpen = !isShopOpen();
        state.config.shopOpen = nextOpen;
        saveConfig();
        renderAll();
        toast(
          nextOpen
            ? state.lang === "th"
              ? "เปิดร้านรับออเดอร์เรียบร้อย!"
              : "Shop is now OPEN for orders!"
            : state.lang === "th"
            ? "ปิดร้านชั่วคราวแล้ว — ลูกค้ายังดูการ์ดได้แต่กดสั่งซื้อไม่ได้"
            : "Shop is now CLOSED — buyers can still browse, ordering is paused.",
          nextOpen ? "success" : "info"
        );
      });
    }

    dom.btnCopyBuyerLink.addEventListener("click", async () => {
      const url = new URL(window.location.href);
      url.searchParams.set("view", "buyer");
      try {
        await navigator.clipboard.writeText(url.toString());
        toast("Copied Buyer Shop link (?view=buyer) to clipboard!", "success");
      } catch {
        toast(`Buyer URL: ${url.toString()}`);
      }
    });

    // Filter Tab listing chips
    dom.filterListingChips.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-filter-listing]");
      if (!btn) return;
      state.filters.listing = btn.dataset.filterListing;
      state.visibleCount = SCROLL_BATCH_SIZE;
      renderAll();
    });

    // Slide-over Filter Tab drawer toggle
    const toggleFilterTab = (forceOpen) => {
      const currentlyHidden = dom.filterSidebar.classList.contains("hidden");
      const open = typeof forceOpen === "boolean" ? forceOpen : currentlyHidden;
      dom.filterSidebar.classList.toggle("hidden", !open);
      dom.sidebarBackdrop.classList.toggle("hidden", !open);
      dom.btnToggleFilterTab.classList.toggle("active", open);
      dom.btnToggleFilterTab.setAttribute("aria-expanded", open ? "true" : "false");
      if (!open && state.editionDropdownOpen) {
        state.editionDropdownOpen = false;
        dom.filterEditionList.classList.add("hidden");
      }
    };

    dom.btnToggleFilterTab.addEventListener("click", () => toggleFilterTab());
    dom.btnCloseFilterMobile.addEventListener("click", () => toggleFilterTab(false));
    dom.sidebarBackdrop.addEventListener("click", () => toggleFilterTab(false));

    dom.btnResetFilters.addEventListener("click", resetAllFilters);
    dom.btnClearInline.addEventListener("click", resetAllFilters);

    // Search
    dom.searchInput.addEventListener("input", () => {
      state.filters.search = dom.searchInput.value;
      state.visibleCount = SCROLL_BATCH_SIZE;
      renderAll();
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "/" && !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) {
        e.preventDefault();
        dom.searchInput.focus();
      } else if (e.key === "Escape") {
        closeDetailModal();
        closeAddModal();
        closeCartDrawer();
        dom.ordersBackdrop.classList.add("hidden");
        dom.ordersDrawer.classList.add("hidden");
        dom.orderConfirmBackdrop.classList.add("hidden");
        dom.sellerLoginBackdrop.classList.add("hidden");
        toggleFilterTab(false);
        dom.bulkDropdown.classList.add("hidden");
      }
    });

    // Price Range (THB)
    dom.filterPriceMin.addEventListener("input", () => {
      state.filters.priceMin = dom.filterPriceMin.value;
      state.visibleCount = SCROLL_BATCH_SIZE;
      renderAll();
    });
    dom.filterPriceMax.addEventListener("input", () => {
      state.filters.priceMax = dom.filterPriceMax.value;
      state.visibleCount = SCROLL_BATCH_SIZE;
      renderAll();
    });
    dom.filterPricePresets.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-min]");
      if (!btn) return;
      const same = state.filters.priceMin === btn.dataset.min && state.filters.priceMax === btn.dataset.max;
      state.filters.priceMin = same ? "" : btn.dataset.min;
      state.filters.priceMax = same ? "" : btn.dataset.max;
      dom.filterPriceMin.value = state.filters.priceMin;
      dom.filterPriceMax.value = state.filters.priceMax;
      state.visibleCount = SCROLL_BATCH_SIZE;
      renderAll();
    });

    // Color & Rarity & Edition
    dom.filterColorPips.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-color]");
      if (!btn) return;
      toggleSet(state.filters.colors, btn.dataset.color);
      state.visibleCount = SCROLL_BATCH_SIZE;
      renderAll();
    });

    dom.filterRarityChips.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-rarity]");
      if (!btn) return;
      toggleSet(state.filters.rarities, btn.dataset.rarity);
      state.visibleCount = SCROLL_BATCH_SIZE;
      renderAll();
    });

    const openEditionDropdown = () => {
      if (!state.editionDropdownOpen) {
        state.editionDropdownOpen = true;
        dom.filterEditionList.classList.remove("hidden");
      }
    };

    dom.editionSearchInput.addEventListener("focus", openEditionDropdown);
    dom.editionSearchInput.addEventListener("click", openEditionDropdown);
    dom.editionSearchInput.addEventListener("input", () => {
      state.editionDropdownOpen = true;
      state.editionSearch = dom.editionSearchInput.value;
      renderFilterSidebar();
    });

    dom.filterSidebar.addEventListener("click", (e) => {
      if (state.editionDropdownOpen && !e.target.closest("#editionFilterGroup")) {
        state.editionDropdownOpen = false;
        dom.filterEditionList.classList.add("hidden");
      }
    });

    dom.selectedEditionsPills.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-remove-edition]");
      if (!btn) return;
      state.filters.editions.delete(btn.dataset.removeEdition);
      state.visibleCount = SCROLL_BATCH_SIZE;
      renderAll();
    });

    dom.filterEditionList.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-edition]");
      if (!btn) return;
      toggleSet(state.filters.editions, btn.dataset.edition);
      state.visibleCount = SCROLL_BATCH_SIZE;
      renderAll();
    });

    // Sort & View Mode
    dom.sortSelect.addEventListener("change", () => {
      state.sort = dom.sortSelect.value;
      state.visibleCount = SCROLL_BATCH_SIZE;
      renderAll();
    });

    // Card Zoom Out (smaller cards, more per row) / Zoom In (larger cards)
    const stepZoom = (delta) => {
      const idx = ZOOM_LEVELS.indexOf(state.zoomCols);
      const nextIdx = Math.max(0, Math.min(ZOOM_LEVELS.length - 1, idx + delta));
      state.zoomCols = ZOOM_LEVELS[nextIdx];
      localStorage.setItem(ZOOM_KEY, String(state.zoomCols));
      renderAll();
    };
    dom.btnZoomOut.addEventListener("click", () => stepZoom(1));
    dom.btnZoomIn.addEventListener("click", () => stepZoom(-1));

    document.querySelectorAll(".view-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.view = btn.dataset.view;
        document.querySelectorAll(".view-btn").forEach((b) => b.classList.toggle("active", b === btn));
        renderAll();
      });
    });

    // Seller Custom Selection Mode & Bulk Actions
    const getBulkTargets = (requireSelection = false) => {
      if (state.selectedUids.size > 0) {
        return { cards: state.cards.filter((c) => state.selectedUids.has(c.uid)), fromSelection: true };
      }
      if (requireSelection) {
        return { cards: [], fromSelection: true };
      }
      return { cards: getFilteredCards(), fromSelection: false };
    };

    const applyBulkRate = (rateVal, requireSelection = false) => {
      const rateNum = parseFloat(rateVal);
      if (!Number.isFinite(rateNum) || rateNum <= 0) {
        toast("Please enter a valid CKD rate (e.g. 22, 25, 30).", "error");
        return;
      }
      const { cards: targets, fromSelection } = getBulkTargets(requireSelection);
      if (targets.length === 0) {
        toast("Select at least 1 card first.", "error");
        return;
      }
      if (!fromSelection && !window.confirm(`Set CKD × ${rateNum} on all ${targets.length} filtered card(s)?`)) {
        return;
      }
      targets.forEach((c) => {
        c.customRate = String(rateNum);
        c.customThb = "";
      });
      scheduleSave({ cards: targets });
      renderAll();
      toast(`Set CKD × ${rateNum} on ${targets.length} card(s)!`, "sell");
    };

    const applyBulkStatus = (statusVal, requireSelection = false) => {
      const { cards: targets, fromSelection } = getBulkTargets(requireSelection);
      if (targets.length === 0) {
        toast("Select at least 1 card first.", "error");
        return;
      }
      const labelMap = {
        for_sale: "For Sale",
        hold: "On Hold",
        sold_out: "Sold Out",
        not_for_sale: "Not For Sale",
        unlisted: "Unlisted"
      };
      if (!fromSelection && !window.confirm(`Mark all ${targets.length} filtered card(s) as "${labelMap[statusVal]}"?`)) {
        return;
      }
      targets.forEach((c) => setCardStatus(c, statusVal));
      scheduleSave({ cards: targets });
      renderAll();
      if (statusVal === "for_sale") {
        toast(`Listed ${targets.length} card(s) For Sale!`, "sell");
      } else if (statusVal === "hold") {
        toast(`Marked ${targets.length} card(s) as On Hold (ติดจอง).`, "info");
      } else if (statusVal === "sold_out") {
        toast(`Marked ${targets.length} card(s) as Sold Out (ขายแล้ว).`, "info");
      } else if (statusVal === "not_for_sale") {
        toast(`Marked ${targets.length} card(s) as Not For Sale.`, "error");
      } else {
        toast(`Cleared ${targets.length} card(s) to Unlisted.`);
      }
    };

    const toggleSelectMode = (forceState) => {
      const next = typeof forceState === "boolean" ? forceState : !state.selectMode;
      state.selectMode = next;
      if (!next) state.selectedUids.clear();
      renderAll();
    };

    dom.btnToggleSelectMode.addEventListener("click", () => toggleSelectMode());

    dom.btnBulkMenu.addEventListener("click", (e) => {
      e.stopPropagation();
      dom.bulkDropdown.classList.toggle("hidden");
    });
    dom.bulkDropdown.addEventListener("click", (e) => e.stopPropagation());
    document.addEventListener("click", () => dom.bulkDropdown.classList.add("hidden"));

    dom.bulkCustomRateInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        applyBulkRate(dom.bulkCustomRateInput.value);
        dom.bulkDropdown.classList.add("hidden");
      }
    });

    const replaceEntireRate = (fromVal, toVal) => {
      const fromRate = parseFloat(fromVal);
      const toRate = parseFloat(toVal);
      if (!Number.isFinite(fromRate) || fromRate <= 0 || !Number.isFinite(toRate) || toRate <= 0) {
        toast("Enter a valid target rate (e.g. 24).", "error");
        return;
      }
      if (fromRate === toRate) {
        toast("New rate is the same as the current rate.", "info");
        return;
      }

      const matchingCards = state.cards.filter((c) => {
        const p = getCardPricing(c);
        return !p.isCustomThb && Number(p.rate) === fromRate;
      });
      if (matchingCards.length === 0) {
        toast(`No cards currently use CKD ×${fromRate}.`, "error");
        return;
      }

      if (!window.confirm(`Change all ${matchingCards.length} card(s) from CKD ×${fromRate} → CKD ×${toRate}?`)) {
        return;
      }

      const changedCards = [];
      const globalMatches = Number(state.config.globalRate) === fromRate;
      if (globalMatches) {
        state.config.globalRate = toRate;
        saveConfig();
        // Cards that explicitly had customRate == fromRate can now inherit the new globalRate cleanly
        matchingCards.forEach((c) => {
          if (c.customRate !== "" && Number(c.customRate) === fromRate) {
            c.customRate = "";
            changedCards.push(c);
          }
        });
      } else {
        matchingCards.forEach((c) => {
          c.customRate = Number(state.config.globalRate) === toRate ? "" : String(toRate);
          changedCards.push(c);
        });
      }

      // If the user was filtering by the old rate, smoothly follow to the new rate
      if (state.filters.rates.has(fromRate)) {
        state.filters.rates.delete(fromRate);
        state.filters.rates.add(toRate);
      }

      dom.bulkToRateInput.value = "";
      if (changedCards.length > 0) scheduleSave({ cards: changedCards });
      renderAll();
      toast(`Replaced CKD ×${fromRate} → CKD ×${toRate} on ${matchingCards.length} card(s)!`, "sell");
    };

    dom.bulkToRateInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        replaceEntireRate(dom.bulkFromRateSelect.value, dom.bulkToRateInput.value);
        dom.bulkDropdown.classList.add("hidden");
      }
    });

    dom.bulkDropdown.addEventListener("click", (e) => {
      const rateBtn = e.target.closest("[data-bulk-rate]");
      if (rateBtn) {
        applyBulkRate(rateBtn.dataset.bulkRate);
        dom.bulkDropdown.classList.add("hidden");
        return;
      }

      const btn = e.target.closest("[data-bulk]");
      if (!btn) return;
      const action = btn.dataset.bulk;

      if (action === "toggle-select") {
        toggleSelectMode(true);
        dom.bulkDropdown.classList.add("hidden");
        return;
      }
      if (action === "apply-custom-rate") {
        applyBulkRate(dom.bulkCustomRateInput.value);
        dom.bulkDropdown.classList.add("hidden");
        return;
      }
      if (action === "replace-rate") {
        replaceEntireRate(dom.bulkFromRateSelect.value, dom.bulkToRateInput.value);
        dom.bulkDropdown.classList.add("hidden");
        return;
      }
      if (action === "list-all") {
        applyBulkStatus("for_sale");
      } else if (action === "hold-all") {
        applyBulkStatus("hold");
      } else if (action === "sold-out-all") {
        applyBulkStatus("sold_out");
      } else if (action === "nfs-all") {
        applyBulkStatus("not_for_sale");
      } else if (action === "unlist-all") {
        applyBulkStatus("unlisted");
      } else if (action === "reset-rates") {
        const { cards: targets, fromSelection } = getBulkTargets(false);
        if (targets.length === 0) return;
        if (!fromSelection && !window.confirm(`Reset custom rates on all ${targets.length} filtered card(s) back to Global Rate (CKD×${state.config.globalRate})?`)) {
          return;
        }
        targets.forEach((c) => { c.customRate = ""; c.customThb = ""; });
        scheduleSave({ cards: targets });
        renderAll();
        toast(`Reset ${targets.length} card(s) to Global Rate (CKD×${state.config.globalRate}).`, "success");
      }
      dom.bulkDropdown.classList.add("hidden");
    });

    // Floating Selection Dock Actions (strictly requires selected cards — NEVER falls back to all cards)
    dom.btnSelPage.addEventListener("click", () => {
      const loadedCards = state.currentFiltered.slice(0, state.visibleCount);
      loadedCards.forEach((c) => state.selectedUids.add(c.uid));
      renderAll();
    });
    dom.btnSelFiltered.addEventListener("click", () => {
      getFilteredCards().forEach((c) => state.selectedUids.add(c.uid));
      renderAll();
    });
    dom.btnSelClear.addEventListener("click", () => {
      state.selectedUids.clear();
      renderAll();
    });
    dom.btnDockDone.addEventListener("click", () => toggleSelectMode(false));
    dom.selectionDock.addEventListener("click", (e) => {
      const rBtn = e.target.closest("[data-dock-rate]");
      if (rBtn && !rBtn.disabled) applyBulkRate(rBtn.dataset.dockRate, true);
    });
    dom.btnDockApplyRate.addEventListener("click", () => applyBulkRate(dom.selCustomRateInput.value, true));
    dom.selCustomRateInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        applyBulkRate(dom.selCustomRateInput.value, true);
      }
    });
    dom.btnDockListSale.addEventListener("click", () => applyBulkStatus("for_sale", true));
    dom.btnDockHold.addEventListener("click", () => applyBulkStatus("hold", true));
    dom.btnDockSoldOut.addEventListener("click", () => applyBulkStatus("sold_out", true));
    dom.btnDockNfs.addEventListener("click", () => applyBulkStatus("not_for_sale", true));
    dom.btnDockUnlist.addEventListener("click", () => applyBulkStatus("unlisted", true));

    // Delegated Card Grid & Table Actions
    const handleCatalogClick = (e) => {
      if (e.target.closest("a") || e.target.closest("input[type='number']")) return;
      const host = e.target.closest("[data-uid]");
      if (!host) return;
      const c = findCard(host.dataset.uid);
      if (!c) return;
      const actEl = e.target.closest("[data-action]");
      const action = actEl?.dataset.action;

      if (action === "toggle-select-card") {
        toggleSet(state.selectedUids, c.uid);
        renderAll();
        return;
      }

      // In Seller Select Mode, clicking the card tile toggles selection directly (unless clicking Edit / Sell button)
      if (state.perspective === "seller" && state.selectMode && (!action || action === "detail")) {
        if (actEl?.classList.contains("action-btn") && action === "detail") {
          openDetailModal(c.uid);
          return;
        }
        toggleSet(state.selectedUids, c.uid);
        renderAll();
        return;
      }

      if (!action) return;

      if (action === "toggle-sale") {
        const next = c.saleStatus === "for_sale" ? "unlisted" : "for_sale";
        setCardStatus(c, next);
        scheduleSave({ card: c });
        renderAll();
        toast(next === "for_sale" ? `Listed "${c.name}" For Sale.` : `Unlisted "${c.name}".`, next === "for_sale" ? "sell" : "info");
      } else if (action === "toggle-price-lock") {
        c.priceLocked = !c.priceLocked;
        if (c.priceLocked && c.ckdPrice === "") {
          const curUsd = getCardPricing(c).ckdUsd;
          if (curUsd != null) c.ckdPrice = curUsd.toFixed(2);
        }
        scheduleSave({ card: c });
        renderAll();
        toast(
          c.priceLocked
            ? `🔒 Locked price for "${c.name}" (won't update on Sync CKD).`
            : `🔓 Unlocked price for "${c.name}".`,
          c.priceLocked ? "sell" : "info"
        );
      } else if (action === "toggle-nfs") {
        const next = c.saleStatus === "not_for_sale" ? "unlisted" : "not_for_sale";
        setCardStatus(c, next);
        scheduleSave({ card: c });
        renderAll();
        toast(next === "not_for_sale" ? `Marked "${c.name}" as Not For Sale.` : `Cleared "${c.name}" to Unlisted.`, next === "not_for_sale" ? "error" : "info");
      } else if (action === "cart-add" || action === "cart-inc") {
        if (!isShopOpen()) {
          toast(t("shopClosedTitle"), "error");
          return;
        }
        setCartQty(c, getCartQty(c) + 1);
        toast(`Added "${c.name}" to Cart.`, "success");
      } else if (action === "cart-remove") {
        setCartQty(c, 0);
        toast(`Removed "${c.name}" from Cart.`);
      } else if (action === "cart-dec") {
        setCartQty(c, getCartQty(c) - 1);
      } else if (action === "detail") {
        openDetailModal(c.uid);
      }
    };

    const handleCatalogChange = (e) => {
      const act = e.target.dataset.action;
      if (act !== "ckd-price" && act !== "custom-rate") return;
      const host = e.target.closest("[data-uid]");
      if (!host) return;
      const c = findCard(host.dataset.uid);
      if (!c) return;

      if (act === "ckd-price") c.ckdPrice = e.target.value.trim();
      if (act === "custom-rate") c.customRate = e.target.value.trim();
      scheduleSave({ card: c });
      renderAll();
    };

    dom.cardGrid.addEventListener("click", handleCatalogClick);
    dom.cardTableBody.addEventListener("click", handleCatalogClick);
    dom.cardGrid.addEventListener("change", handleCatalogChange);
    dom.cardTableBody.addEventListener("change", handleCatalogChange);

    // Interactive Buyer-Perspective Foil & Etched Foil Mouse Glare / 3D Tilt
    let activeFoilEl = null;
    const resetFoilEl = (el) => {
      if (!el) return;
      el.classList.remove("foil-active");
      el.style.removeProperty("--mx");
      el.style.removeProperty("--my");
      el.style.removeProperty("--bg-x");
      el.style.removeProperty("--bg-y");
      el.style.removeProperty("--rx");
      el.style.removeProperty("--ry");
    };

    const handleFoilPointerMove = (e) => {
      if (state.perspective !== "buyer") {
        if (activeFoilEl) { resetFoilEl(activeFoilEl); activeFoilEl = null; }
        return;
      }
      const target = e.target.closest(".card-art-wrap.is-foil, .card-art-wrap.is-etched, .detail-card-frame.is-foil, .detail-card-frame.is-etched");
      if (activeFoilEl && activeFoilEl !== target) {
        resetFoilEl(activeFoilEl);
        activeFoilEl = null;
      }
      if (!target) return;
      activeFoilEl = target;
      const rect = target.getBoundingClientRect();
      const px = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const py = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
      const rx = ((0.5 - py) * 11).toFixed(2);
      const ry = ((px - 0.5) * 11).toFixed(2);
      target.classList.add("foil-active");
      target.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
      target.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
      target.style.setProperty("--bg-x", `${(px * 100).toFixed(1)}%`);
      target.style.setProperty("--bg-y", `${(py * 100).toFixed(1)}%`);
      target.style.setProperty("--rx", `${rx}deg`);
      target.style.setProperty("--ry", `${ry}deg`);
    };

    dom.cardGrid.addEventListener("pointermove", handleFoilPointerMove);
    dom.cardGrid.addEventListener("pointerleave", () => { resetFoilEl(activeFoilEl); activeFoilEl = null; });
    dom.detailCardFrame.addEventListener("pointermove", handleFoilPointerMove);
    dom.detailCardFrame.addEventListener("pointerleave", () => { resetFoilEl(dom.detailCardFrame); activeFoilEl = null; });

    // Back to Top button
    dom.btnScrollTop.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });

    // Buyer Cart Drawer
    const openCartDrawer = () => {
      dom.cartBackdrop.classList.remove("hidden");
      dom.cartDrawer.classList.remove("hidden");
      renderCartDrawer();
    };
    const closeCartDrawer = () => {
      dom.cartBackdrop.classList.add("hidden");
      dom.cartDrawer.classList.add("hidden");
    };

    dom.btnOpenCart.addEventListener("click", openCartDrawer);
    dom.floatingCartBtn.addEventListener("click", openCartDrawer);
    dom.btnCloseCart.addEventListener("click", closeCartDrawer);
    dom.cartBackdrop.addEventListener("click", closeCartDrawer);

    dom.cartList.addEventListener("click", (e) => {
      if (e.target.closest("a")) return;
      const itemEl = e.target.closest(".desk-item");
      if (!itemEl) return;
      const c = findCard(itemEl.dataset.uid);
      if (!c) return;
      const act = e.target.closest("[data-cart-action]")?.dataset.cartAction;
      if (!act) return;

      if (act === "inc") setCartQty(c, getCartQty(c) + 1);
      else if (act === "dec") setCartQty(c, getCartQty(c) - 1);
      else if (act === "remove") setCartQty(c, 0);
    });

    dom.btnCartClear.addEventListener("click", () => {
      const items = getCartItems();
      if (items.length === 0) return;
      const totalQty = items.reduce((s, i) => s + i.qty, 0);
      const msg =
        state.lang === "th"
          ? `ต้องการล้างการ์ดทั้งหมด ${totalQty} ใบออกจากตะกร้าใช่หรือไม่?`
          : `Clear all ${totalQty} card(s) from your cart?`;
      if (!window.confirm(msg)) return;
      state.cart = {};
      persistJsonCache(CART_KEY, state.cart);
      renderAll();
      toast(state.lang === "th" ? "ล้างตะกร้าเรียบร้อย" : "Cart cleared.");
    });

    // Method 2 Checkout: Confirm -> Create Timestamped Pending Order & Copy (NO direct stock deduction!)
    const makeLocalOrderCode = () => {
      const d = new Date();
      const yy = String(d.getFullYear()).slice(-2);
      const mm = String(d.getMonth() + 1).padStart(2, "0");
      const dd = String(d.getDate()).padStart(2, "0");
      const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
      let r = "";
      for (let i = 0; i < 4; i++) r += chars[Math.floor(Math.random() * chars.length)];
      return `ORD-${yy}${mm}${dd}-${r}`;
    };

    const DEFAULT_FB_URL = "https://www.facebook.com/ikyoman.firenub.9/";

    const showOrderConfirmationModal = (orderCode, summaryText) => {
      dom.orderConfirmCode.textContent = orderCode;
      dom.orderConfirmSummary.value = summaryText;
      dom.btnOpenFbInbox.href =
        state.config.fbMessengerUrl && state.config.fbMessengerUrl.startsWith("http")
          ? state.config.fbMessengerUrl
          : DEFAULT_FB_URL;
      dom.orderConfirmBackdrop.classList.remove("hidden");
    };

    const closeOrderConfirmModal = () => dom.orderConfirmBackdrop.classList.add("hidden");
    dom.btnCloseOrderConfirm.addEventListener("click", closeOrderConfirmModal);
    dom.orderConfirmBackdrop.addEventListener("click", (e) => {
      if (e.target === dom.orderConfirmBackdrop) closeOrderConfirmModal();
    });
    dom.btnCopyOrderConfirm.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(dom.orderConfirmSummary.value);
        toast(state.lang === "th" ? "คัดลอกข้อความเรียบร้อย!" : "Copied order to clipboard!", "success");
      } catch {
        dom.orderConfirmSummary.select();
      }
    });

    dom.btnCartCheckout.addEventListener("click", async () => {
      if (!isShopOpen()) {
        toast(t("shopClosedTitle"), "error");
        return;
      }
      const items = getCartItems();
      if (items.length === 0) return;

      const previewQty = items.reduce((s, i) => s + i.qty, 0);
      const previewSubThb = items.reduce((s, i) => s + (getCardPricing(i.card).thb || 0) * i.qty, 0);
      const previewShip = computeDeliverySummary(previewSubThb, previewQty);
      const confirmMsg =
        state.lang === "th"
          ? `ยืนยันสร้างออเดอร์จำนวน ${previewQty} ใบ ยอดรวมสุทธิ ${formatThb(previewShip.grandTotal)} และคัดลอกรายการสั่งซื้อใช่หรือไม่?`
          : `Confirm placing order for ${previewQty} card(s) totaling ${formatThb(previewShip.grandTotal)} and copying the order summary?`;
      if (!window.confirm(confirmMsg)) return;

      const buyerContact = dom.buyerContactInput.value.trim();
      dom.btnCartCheckout.disabled = true;

      try {
        let orderCode = "";
        let orderSummary = "";

        if (state.backendMode === "cloudflare") {
          const res = await fetch("/api/orders", {
            method: "POST",
            headers: { "Content-Type": "application/json; charset=utf-8" },
            body: JSON.stringify({
              buyerContact,
              items: items.map(({ card, qty }) => ({
                id: card.id,
                stableKey: card.stableKey || cardStableKey(card),
                qty
              }))
            })
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok || !data.ok) {
            if (res.status === 429 && data.retryAfterSec) {
              const mins = Math.floor(data.retryAfterSec / 60);
              const secs = data.retryAfterSec % 60;
              const waitText =
                state.lang === "th"
                  ? mins > 0
                    ? `${mins} นาที ${secs} วินาที`
                    : `${secs} วินาที`
                  : mins > 0
                  ? `${mins}m ${secs}s`
                  : `${secs}s`;
              toast(
                state.lang === "th"
                  ? `ส่งออเดอร์ถี่เกินไป (จำกัด 3 ครั้ง/10 นาที) กรุณารออีก ${waitText}`
                  : `Too many orders placed recently (max 3 per 10 min). Please wait ${waitText}.`,
                "error"
              );
              return;
            }
            toast(data.error || "Could not create order. Please refresh cart.", "error");
            await loadCloudflareCards();
            renderAll();
            return;
          }
          const ord = data.order;
          orderCode = ord.orderCode;
          const lines = [
            "=== ร้านดูเถื่อน(แต่ของจิงนะ) — MTG Card Shop ORDER ===",
            `Order ID: ${ord.orderCode}`
          ];
          if (ord.buyerContact) lines.push(`Buyer: ${ord.buyerContact}`);
          lines.push("");
          for (const it of ord.items) {
            const ckdPart = it.ckdUsd != null ? `CKD $${Number(it.ckdUsd).toFixed(2)}×${it.rate}` : "Custom";
            lines.push(
              `${it.qty}x ${it.name} [${it.editionCode} #${it.collectorNumber}] (${it.condition}, ${it.finish}, ${it.language}) — ${ckdPart} = ${formatThb(it.lineThb)}`
            );
          }
          lines.push("");
          lines.push(`Total Items: ${ord.totalQty} card(s)`);
          lines.push(`CKD Ref: ${formatUsd(ord.totalUsd)}`);
          const ordDeliveryFee = ord.deliveryFee != null ? ord.deliveryFee : DELIVERY_FEE_THB;
          const ordDiscount = ord.deliveryDiscount != null ? ord.deliveryDiscount : 0;
          lines.push(`Delivery Fee: ${formatThb(ordDeliveryFee)}`);
          if (ordDiscount > 0) {
            lines.push(`Delivery Discount (เกิน 1,000 ส่งฟรี): -${formatThb(ordDiscount)}`);
          }
          lines.push(`TOTAL: ${formatThb(ord.totalThb)}`);
          orderSummary = lines.join("\n");
        } else {
          // Local / Offline Method 2 Pending Order
          orderCode = makeLocalOrderCode();
          const verifiedItems = items.map(({ card, qty }) => {
            const p = getCardPricing(card);
            const unitThb = p.thb || 0;
            return {
              stableKey: card.stableKey || cardStableKey(card),
              name: card.name,
              editionCode: card.editionCode.toUpperCase(),
              collectorNumber: card.collectorNumber,
              condition: card.condition,
              finish: card.finish,
              language: card.language,
              qty,
              ckdUsd: p.ckdUsd,
              rate: p.rate,
              unitThb,
              lineThb: unitThb * qty
            };
          });
          const totalQty = verifiedItems.reduce((s, i) => s + i.qty, 0);
          const subThb = verifiedItems.reduce((s, i) => s + i.lineThb, 0);
          const ship = computeDeliverySummary(subThb, totalQty);
          const totalUsd = verifiedItems.reduce((s, i) => s + (i.ckdUsd || 0) * i.qty, 0);
          state.orders.unshift({
            orderCode,
            buyerContact,
            items: verifiedItems,
            totalQty,
            subtotalThb: subThb,
            deliveryFee: ship.deliveryFee,
            deliveryDiscount: ship.deliveryDiscount,
            totalThb: ship.grandTotal,
            totalUsd: Math.round(totalUsd * 100) / 100,
            status: "pending",
            createdAt: new Date().toISOString(),
            resolvedAt: ""
          });
          await persistLocalOrders();
          orderSummary = buildOrderText(items, orderCode);
        }

        state.cart = {};
        persistJsonCache(CART_KEY, state.cart);
        renderAll();
        closeCartDrawer();

        try {
          await navigator.clipboard.writeText(orderSummary);
        } catch {}
        showOrderConfirmationModal(orderCode, orderSummary);
        toast(`Created ${orderCode} & copied to clipboard!`, "success");
      } finally {
        dom.btnCartCheckout.disabled = false;
      }
    });

    // Seller Orders Queue Drawer (Method 2 FCFS)
    const renderOrdersDrawer = () => {
      const q = state.orderSearch.trim().toLowerCase();
      const stockMap = new Map();
      for (const c of state.cards) {
        stockMap.set(c.stableKey || cardStableKey(c), { qty: c.quantity, status: c.saleStatus });
      }

      const tabOrders = state.orders
        .filter((o) => o.status === state.orderTab)
        .filter((o) => {
          if (!q) return true;
          const hay = `${o.orderCode} ${o.buyerContact} ${(o.items || []).map((i) => i.name).join(" ")}`.toLowerCase();
          return hay.includes(q);
        });

      // FCFS: oldest first for pending; newest first for approved/cancelled
      tabOrders.sort((a, b) => {
        const ta = new Date(a.createdAt || 0).getTime();
        const tb = new Date(b.createdAt || 0).getTime();
        return state.orderTab === "pending" ? ta - tb : tb - ta;
      });

      dom.orderStatusTabs.querySelectorAll("[data-order-tab]").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.orderTab === state.orderTab);
      });
      const cancelledTotal = state.orders.filter((o) => o.status === "cancelled").length;
      dom.btnClearCancelledOrders.classList.toggle("hidden", !(state.orderTab === "cancelled" && cancelledTotal > 0));
      updatePendingOrdersBadges();

      if (tabOrders.length === 0) {
        dom.ordersList.innerHTML = `<div class="empty-state" style="padding:40px 14px">
          <h3>${state.lang === "th" ? "ไม่มีรายการออเดอร์ในแท็บนี้" : "No orders in this tab"}</h3>
          <p>${state.lang === "th" ? "เมื่อลูกค้ากดสั่งซื้อจากหน้าร้าน ออเดอร์พร้อมเวลาจะมาแสดงที่นี่ตามลำดับก่อน-หลัง" : "Customer orders will appear here in First-Come, First-Served order."}</p>
        </div>`;
        return;
      }

      dom.ordersList.innerHTML = tabOrders
        .map((o) => {
          const dt = o.createdAt ? new Date(o.createdAt).toLocaleString() : "";
          const itemsHtml = (o.items || [])
            .map((it) => {
              const live = it.liveQty != null ? { qty: it.liveQty, status: it.liveStatus } : stockMap.get(it.stableKey) || { qty: 0, status: "missing" };
              let stockBadge = "";
              if (o.status === "pending") {
                if (live.qty < it.qty) {
                  stockBadge = `<span class="stock-pill stock-pill-out">⚠ ${live.qty} left</span>`;
                } else if (live.status === "hold") {
                  stockBadge = `<span class="stock-pill stock-pill-hold">⏸ Hold (${live.qty})</span>`;
                } else {
                  stockBadge = `<span class="stock-pill stock-pill-ok">✓ ${live.qty} left</span>`;
                }
              }
              return `<div class="order-item-row">
                <span class="order-item-name" title="${escapeHtml(it.name)}">${it.qty}× ${escapeHtml(it.name)} <span style="opacity:0.65;font-weight:600">[${escapeHtml(it.editionCode || "")} · ${escapeHtml(it.condition || "NM")}${it.finish && it.finish !== "Normal" ? " · " + escapeHtml(it.finish) : ""}]</span></span>
                <span class="order-item-right">
                  ${stockBadge}
                  <strong>${formatThb(it.lineThb || 0)}</strong>
                </span>
              </div>`;
            })
            .join("");

          const actionsHtml =
            o.status === "pending"
              ? `<button type="button" class="btn-pill btn-pill-primary btn-xs" data-order-act="approve" data-order-code="${escapeHtml(o.orderCode)}">✓ อนุมัติ & ตัดสต็อก</button>
                 <button type="button" class="btn-pill btn-hold-pill btn-xs" data-order-act="hold" data-order-code="${escapeHtml(o.orderCode)}">⏸ ติดจอง</button>
                 <button type="button" class="btn-pill btn-danger-pill btn-xs" data-order-act="cancel" data-order-code="${escapeHtml(o.orderCode)}">✕ ยกเลิก</button>`
              : o.status === "cancelled"
              ? `<button type="button" class="btn-pill btn-pill-soft btn-xs" data-order-act="reopen" data-order-code="${escapeHtml(o.orderCode)}">↺ Reopen</button>
                 <button type="button" class="btn-pill btn-danger-pill btn-xs" data-order-act="delete" data-order-code="${escapeHtml(o.orderCode)}">🗑 Delete</button>`
              : `<button type="button" class="btn-pill btn-pill-soft btn-xs" data-order-act="reopen" data-order-code="${escapeHtml(o.orderCode)}">↺ Reopen</button>`;

          return `<div class="order-card status-${escapeHtml(o.status)}">
            <div class="order-card-head">
              <div>
                <div class="order-code-tag">${escapeHtml(o.orderCode)}</div>
                <div class="order-time-meta">${escapeHtml(dt)}${o.buyerContact ? " · " + escapeHtml(o.buyerContact) : ""}</div>
              </div>
              <span class="order-status-pill ${escapeHtml(o.status)}">${escapeHtml(o.status)}</span>
            </div>
            <div class="order-items-list">${itemsHtml}</div>
            <div class="order-card-foot">
              <div><strong>${formatThb(o.totalThb || 0)}</strong> <span class="order-time-meta">(${o.totalQty || 0} cards · ${formatUsd(o.totalUsd || 0)})</span></div>
              <div class="order-card-actions">${actionsHtml}</div>
            </div>
          </div>`;
        })
        .join("");
    };

    const openOrdersDrawer = async () => {
      dom.ordersBackdrop.classList.remove("hidden");
      dom.ordersDrawer.classList.remove("hidden");
      await loadOrders();
      renderOrdersDrawer();
    };
    const closeOrdersDrawer = () => {
      dom.ordersBackdrop.classList.add("hidden");
      dom.ordersDrawer.classList.add("hidden");
    };

    dom.btnOpenOrders.addEventListener("click", openOrdersDrawer);
    dom.btnCloseOrders.addEventListener("click", closeOrdersDrawer);
    dom.ordersBackdrop.addEventListener("click", closeOrdersDrawer);
    dom.btnRefreshOrders.addEventListener("click", async () => {
      await loadOrders();
      renderOrdersDrawer();
      toast("Refreshed orders queue.", "info");
    });
    dom.orderSearchInput.addEventListener("input", () => {
      state.orderSearch = dom.orderSearchInput.value;
      renderOrdersDrawer();
    });
    dom.orderStatusTabs.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-order-tab]");
      if (!btn) return;
      state.orderTab = btn.dataset.orderTab;
      renderOrdersDrawer();
    });

    // Export Approved Orders CSV (UTF-8 BOM — ready to open/import directly into Google Sheets)
    dom.btnExportApprovedOrders.addEventListener("click", () => {
      const approved = state.orders.filter((o) => o.status === "approved");
      if (approved.length === 0) {
        toast("No approved orders to export yet.", "info");
        return;
      }
      const headers = [
        "Order ID",
        "Approved Time",
        "Ordered Time",
        "Buyer Contact",
        "Card Name",
        "Set",
        "Collector #",
        "Condition",
        "Finish",
        "Language",
        "Qty",
        "CKD USD",
        "Rate",
        "Unit THB",
        "Line THB",
        "Delivery Fee (THB)",
        "Delivery Discount (THB)",
        "Order Grand Total (THB)"
      ];
      const rows = [headers.map(escapeCsvCell).join(",")];
      for (const o of approved) {
        const items = Array.isArray(o.items) ? o.items : [];
        const subThb = items.reduce((s, it) => s + Number(it.lineThb || 0), 0);
        const ship = computeDeliverySummary(subThb, o.totalQty || items.length);
        items.forEach((it, idx) => {
          rows.push(
            [
              o.orderCode,
              o.resolvedAt || "",
              o.createdAt || "",
              o.buyerContact || "",
              it.name || "",
              it.editionCode || "",
              it.collectorNumber || "",
              it.condition || "NM",
              it.finish || "Normal",
              it.language || "EN",
              it.qty || 1,
              it.ckdUsd != null ? Number(it.ckdUsd).toFixed(2) : "",
              it.rate != null ? it.rate : "",
              it.unitThb || 0,
              it.lineThb || 0,
              idx === 0 ? ship.deliveryFee : "",
              idx === 0 ? (ship.deliveryDiscount > 0 ? -ship.deliveryDiscount : 0) : "",
              idx === 0 ? o.totalThb || ship.grandTotal : ""
            ]
              .map(escapeCsvCell)
              .join(",")
          );
        });
      }
      // UTF-8 BOM ensures Thai text renders cleanly in Google Sheets & Excel
      downloadCsv("\uFEFF" + rows.join("\r\n") + "\r\n", `approved-orders-${todayIso()}.csv`);
      toast(`Exported ${approved.length} approved order(s) to CSV for Google Sheets!`, "success");
    });

    dom.btnClearCancelledOrders.addEventListener("click", async () => {
      const cnt = state.orders.filter((o) => o.status === "cancelled").length;
      if (cnt === 0) return;
      if (!window.confirm(`Permanently delete all ${cnt} cancelled order(s) from database?`)) return;

      if (state.backendMode === "cloudflare") {
        const res = await fetch("/api/orders", {
          method: "DELETE",
          headers: { "Content-Type": "application/json; charset=utf-8" },
          body: JSON.stringify({ clearCancelled: true })
        });
        if (!res.ok) {
          toast("Could not clear cancelled orders.", "error");
          return;
        }
        await loadOrders();
      } else {
        state.orders = state.orders.filter((o) => o.status !== "cancelled");
        await persistLocalOrders();
      }
      renderOrdersDrawer();
      toast(`Deleted ${cnt} cancelled order(s).`, "info");
    });

    dom.ordersList.addEventListener("click", async (e) => {
      const btn = e.target.closest("[data-order-act]");
      if (!btn) return;
      const action = btn.dataset.orderAct;
      const orderCode = btn.dataset.orderCode;
      const order = state.orders.find((o) => o.orderCode === orderCode);
      if (!order) return;

      if (action === "delete") {
        if (!window.confirm(`Permanently delete cancelled order ${orderCode}?`)) return;
        if (state.backendMode === "cloudflare") {
          const res = await fetch("/api/orders", {
            method: "DELETE",
            headers: { "Content-Type": "application/json; charset=utf-8" },
            body: JSON.stringify({ orderCode })
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok || !data.ok) {
            toast(data.error || "Delete failed.", "error");
            return;
          }
          await loadOrders();
        } else {
          state.orders = state.orders.filter((o) => o.orderCode !== orderCode);
          await persistLocalOrders();
        }
        renderOrdersDrawer();
        toast(`Deleted order ${orderCode}.`, "info");
        return;
      }

      if (action === "approve" && !window.confirm(`Approve ${orderCode} (${formatThb(order.totalThb)}) and deduct stock from shop?`)) {
        return;
      }
      if (
        action === "reopen" &&
        order.status === "approved" &&
        !window.confirm(
          state.lang === "th"
            ? `เปิดออเดอร์ ${orderCode} กลับมาเป็นรอตรวจ และคืนสต็อกการ์ดกลับเข้าร้านใช่หรือไม่?`
            : `Reopen approved order ${orderCode} to Pending and restore its deducted card stock back to the shop?`
        )
      ) {
        return;
      }
      let releaseHolds = false;
      if (action === "cancel") {
        if (!window.confirm(`Cancel order ${orderCode}?`)) return;
        releaseHolds = true;
      }

      if (state.backendMode === "cloudflare") {
        const res = await fetch("/api/orders", {
          method: "PATCH",
          headers: { "Content-Type": "application/json; charset=utf-8" },
          body: JSON.stringify({ orderCode, action, releaseHolds })
        });
        const data = await res.json().catch(() => ({}));
        if (res.status === 409 && data.code === "INSUFFICIENT_STOCK") {
          if (!window.confirm(`${data.error}\n\nStill approve & deduct remaining available stock?`)) return;
          const forceRes = await fetch("/api/orders", {
            method: "PATCH",
            headers: { "Content-Type": "application/json; charset=utf-8" },
            body: JSON.stringify({ orderCode, action: "approve", force: true })
          });
          if (!forceRes.ok) {
            toast("Approve failed.", "error");
            return;
          }
        } else if (!res.ok || !data.ok) {
          toast(data.error || "Order action failed.", "error");
          return;
        }
        await loadCloudflareCards();
        await loadOrders();
        renderAll();
        renderOrdersDrawer();
        toast(`Order ${orderCode}: ${action} completed!`, action === "cancel" ? "info" : "success");
        return;
      }

      // Local / Offline Mode order handling
      const cardByKey = new Map(state.cards.map((c) => [c.stableKey || cardStableKey(c), c]));
      if (action === "approve") {
        const shortages = [];
        for (const it of order.items || []) {
          const card = cardByKey.get(it.stableKey);
          const curQty = card ? card.quantity : 0;
          if (curQty < it.qty) shortages.push(`${it.name} (need ${it.qty}, have ${curQty})`);
        }
        if (shortages.length > 0 && !window.confirm(`Insufficient stock: ${shortages.join(", ")}\n\nStill approve & deduct remaining stock?`)) {
          return;
        }
        for (const it of order.items || []) {
          const card = cardByKey.get(it.stableKey);
          if (!card) continue;
          card.quantity = Math.max(0, card.quantity - it.qty);
          if (card.quantity === 0) setCardStatus(card, "sold_out");
          else if (card.saleStatus === "hold") setCardStatus(card, "for_sale");
        }
        order.status = "approved";
        order.resolvedAt = new Date().toISOString();
        scheduleSave();
      } else if (action === "hold") {
        for (const it of order.items || []) {
          const card = cardByKey.get(it.stableKey);
          if (card && card.saleStatus === "for_sale" && card.quantity > 0) setCardStatus(card, "hold");
        }
        scheduleSave();
      } else if (action === "cancel") {
        order.status = "cancelled";
        order.resolvedAt = new Date().toISOString();
        if (releaseHolds) {
          for (const it of order.items || []) {
            const card = cardByKey.get(it.stableKey);
            if (card && card.saleStatus === "hold" && card.quantity > 0) setCardStatus(card, "for_sale");
          }
          scheduleSave();
        }
      } else if (action === "reopen") {
        // Restore deducted stock only when reopening an APPROVED order
        if (order.status === "approved") {
          for (const it of order.items || []) {
            const card = cardByKey.get(it.stableKey);
            if (!card) continue;
            card.quantity = (Number(card.quantity) || 0) + (parseInt(it.qty, 10) || 1);
            if (card.saleStatus === "unlisted" || card.saleStatus === "sold_out") setCardStatus(card, "for_sale");
          }
          scheduleSave();
        }
        order.status = "pending";
        order.resolvedAt = "";
      }

      await persistLocalOrders();
      renderAll();
      renderOrdersDrawer();
      toast(`Order ${orderCode}: ${action} completed!`, action === "cancel" ? "info" : "success");
    });

    // Seller Login / Logout Modal (Cloudflare Mode with 3-Fail Lockout Timer)
    const LOGIN_LOCK_KEY = "mtg_seller_lock_until_ms";
    let loginLockTimer = null;

    const formatCountdown = (sec) => {
      const m = Math.floor(sec / 60);
      const s = sec % 60;
      return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    };

    const stopLoginLockTimer = () => {
      if (loginLockTimer) {
        clearInterval(loginLockTimer);
        loginLockTimer = null;
      }
    };

    const syncLoginLockUI = () => {
      const untilMs = Number(localStorage.getItem(LOGIN_LOCK_KEY) || "0");
      const remainSec = Math.ceil((untilMs - Date.now()) / 1000);
      if (remainSec > 0) {
        dom.sellerPasswordInput.disabled = true;
        dom.btnSellerLoginSubmit.disabled = true;
        const clock = formatCountdown(remainSec);
        dom.btnSellerLoginSubmit.textContent = clock;
        dom.sellerLoginError.textContent =
          state.lang === "th"
            ? `ใส่รหัสผิดเกิน 3 ครั้ง กรุณารอ ${clock} ก่อนลองใหม่`
            : `Too many failed attempts. Please wait ${clock} before trying again.`;
        dom.sellerLoginError.classList.remove("hidden");
        if (!loginLockTimer) {
          loginLockTimer = setInterval(syncLoginLockUI, 500);
        }
        return true;
      }
      stopLoginLockTimer();
      localStorage.removeItem(LOGIN_LOCK_KEY);
      dom.sellerPasswordInput.disabled = false;
      dom.btnSellerLoginSubmit.disabled = false;
      dom.btnSellerLoginSubmit.textContent = "Unlock Seller";
      return false;
    };

    const startLoginLockout = (seconds) => {
      const sec = Math.max(1, Number(seconds) || 300);
      localStorage.setItem(LOGIN_LOCK_KEY, String(Date.now() + sec * 1000));
      syncLoginLockUI();
    };

    const openSellerLoginModal = async () => {
      dom.sellerLoginError.classList.add("hidden");
      dom.sellerPasswordInput.value = "";
      dom.sellerLoginBackdrop.classList.remove("hidden");
      const lockedLocally = syncLoginLockUI();

      // Also sync active server-side IP lockout status (cannot be bypassed by clearing localStorage)
      if (state.backendMode === "cloudflare") {
        try {
          const r = await fetch("/api/auth", { cache: "no-store" });
          if (r.ok) {
            const info = await r.json();
            if (info.locked && info.retryAfterSec > 0) {
              startLoginLockout(info.retryAfterSec);
              return;
            }
          }
        } catch {}
      }

      if (!lockedLocally) {
        setTimeout(() => dom.sellerPasswordInput.focus(), 50);
      }
    };
    const closeSellerLoginModal = () => {
      stopLoginLockTimer();
      dom.sellerLoginBackdrop.classList.add("hidden");
    };

    dom.btnOpenSellerLogin.addEventListener("click", openSellerLoginModal);
    dom.btnCloseSellerLogin.addEventListener("click", closeSellerLoginModal);
    dom.btnCancelSellerLogin.addEventListener("click", closeSellerLoginModal);
    dom.sellerLoginBackdrop.addEventListener("click", (e) => {
      if (e.target === dom.sellerLoginBackdrop) closeSellerLoginModal();
    });

    dom.sellerLoginForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (syncLoginLockUI()) return;
      dom.sellerLoginError.classList.add("hidden");
      dom.btnSellerLoginSubmit.disabled = true;
      try {
        const res = await fetch("/api/auth", {
          method: "POST",
          headers: { "Content-Type": "application/json; charset=utf-8" },
          body: JSON.stringify({ password: dom.sellerPasswordInput.value })
        });
        const data = await res.json().catch(() => ({}));
        if (res.status === 429 || data.locked) {
          dom.sellerPasswordInput.value = "";
          startLoginLockout(data.retryAfterSec || 300);
          return;
        }
        if (!res.ok || !data.ok) {
          dom.btnSellerLoginSubmit.disabled = false;
          if (data.attemptsLeft != null) {
            dom.sellerLoginError.textContent =
              state.lang === "th"
                ? `รหัสผ่านไม่ถูกต้อง (เหลือโอกาสอีก ${data.attemptsLeft} ครั้งก่อนล็อกชั่วคราว)`
                : `Invalid password (${data.attemptsLeft} attempt${data.attemptsLeft === 1 ? "" : "s"} left before lockout)`;
          } else {
            dom.sellerLoginError.textContent = data.error || "Invalid password";
          }
          dom.sellerLoginError.classList.remove("hidden");
          dom.sellerPasswordInput.select();
          return;
        }
        localStorage.removeItem(LOGIN_LOCK_KEY);
        stopLoginLockTimer();
        state.sellerAuthed = true;
        syncAuthChrome();
        closeSellerLoginModal();
        await loadCloudflareCards();
        await loadOrders();
        setPerspective("seller");
        toast("Seller Manager unlocked!", "success");
      } catch {
        dom.btnSellerLoginSubmit.disabled = false;
        dom.sellerLoginError.textContent = "Connection failed.";
        dom.sellerLoginError.classList.remove("hidden");
      }
    });

    dom.btnSellerLogout.addEventListener("click", async () => {
      await fetch("/api/auth", { method: "DELETE" }).catch(() => {});
      state.sellerAuthed = false;
      state.orders = [];
      state.pendingOrdersCount = 0;
      syncAuthChrome();
      await loadCloudflareCards();
      setPerspective("buyer");
      toast("Logged out of Seller Manager.");
    });

    document.addEventListener("keydown", (e) => {
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "l" && state.backendMode === "cloudflare" && !state.sellerAuthed) {
        e.preventDefault();
        openSellerLoginModal();
      }
    });

    // Detail Modal
    dom.btnCloseDetailModal.addEventListener("click", closeDetailModal);
    dom.btnCancelDetail.addEventListener("click", closeDetailModal);
    dom.cardModalBackdrop.addEventListener("click", (e) => {
      if (e.target === dom.cardModalBackdrop) closeDetailModal();
    });

    dom.btnFlipCard.addEventListener("click", () => {
      const c = findCard(state.editingCardId);
      if (!c) return;
      state.detailFlipped = !state.detailFlipped;
      dom.detailCardImg.src = getCardImageUrl(c, state.detailFlipped ? "back" : "front");
    });

    dom.btnDetailAddToCart.addEventListener("click", () => {
      const c = findCard(state.editingCardId);
      if (!c) return;
      if (!isShopOpen()) {
        toast(t("shopClosedTitle"), "error");
        return;
      }
      if (getCartQty(c) > 0) {
        setCartQty(c, 0);
        toast(`Removed "${c.name}" from Cart.`);
      } else {
        setCartQty(c, 1);
        toast(`Added "${c.name}" to Cart.`, "success");
      }
      openDetailModal(c.uid); // Refresh modal button state
    });

    dom.editStatusGroup.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-status]");
      if (!btn) return;
      state.editStatus = btn.dataset.status;
      syncStatusGroup(dom.editStatusGroup, state.editStatus);

      // Apply & save listing status immediately on click (so Seller doesn't have to scroll down to Save)
      const c = findCard(state.editingCardId);
      if (c && c.saleStatus !== state.editStatus) {
        setCardStatus(c, state.editStatus);
        dom.editQuantity.value = c.quantity;
        scheduleSave({ card: c });
        renderAll();
        const statusNames = {
          for_sale: state.lang === "th" ? "ลงขาย" : "For Sale",
          hold: state.lang === "th" ? "ติดจอง" : "On Hold",
          sold_out: state.lang === "th" ? "ขายแล้ว (Sold Out)" : "Sold Out",
          not_for_sale: state.lang === "th" ? "ไม่ขาย" : "Not For Sale",
          unlisted: state.lang === "th" ? "ยังไม่ระบุ" : "Unlisted"
        };
        toast(`"${c.name}" → ${statusNames[state.editStatus] || state.editStatus}`, "success");
      }
    });

    dom.addStatusGroup.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-status]");
      if (!btn) return;
      state.addStatus = btn.dataset.status;
      syncStatusGroup(dom.addStatusGroup, state.addStatus);
    });

    dom.btnOpenEditPrintings.addEventListener("click", openEditPrintingsPicker);
    dom.btnCloseEditPrintings.addEventListener("click", () => dom.editPrintingsPanel.classList.add("hidden"));
    dom.editPrintFilter.addEventListener("input", renderEditPrintingsGrid);
    dom.editPrintingsGrid.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-edit-print-id]");
      if (!btn) return;
      const found = state.editPrintings.find((it) => it.id === btn.dataset.editPrintId);
      if (found) applyEditPrintingSelection(found);
    });

    dom.btnRefreshEditCkd.addEventListener("click", async () => {
      const c = findCard(state.editingCardId);
      if (!c) return;
      const sid = state.editPendingPrinting?.id || c.scryfallId;
      if (!sid) {
        toast("No Scryfall ID on this card.", "error");
        return;
      }
      dom.btnRefreshEditCkd.disabled = true;
      dom.btnRefreshEditCkd.textContent = "...";
      try {
        await lookupCardKingdomPricesForSids([sid], true);
        const ckInfo = resolveCkdPriceFromCache(sid, dom.editFinish.value, dom.editCondition.value);
        if (ckInfo?.price != null) {
          dom.editCkdPrice.value = ckInfo.price.toFixed(2);
          const rate = parseFloat(dom.editCustomRate.value) || Number(state.config.globalRate) || 25;
          renderDetailPriceBanner(applyRounding(ckInfo.price * rate), ckInfo.price, rate, false);
          if (ckInfo.url) {
            dom.detailCkLink.href = ckInfo.url;
          }
          toast(`Refreshed Card Kingdom price: ${formatUsd(ckInfo.price)}`, "success");
        } else {
          toast("Card Kingdom price not found for this printing (restart start-market.bat for newly added cards).", "error");
        }
      } finally {
        dom.btnRefreshEditCkd.disabled = false;
        dom.btnRefreshEditCkd.textContent = "↻ CKD";
      }
    });

    dom.detailEditForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const c = findCard(state.editingCardId);
      if (!c) return;
      const prevKey = c.stableKey || cardStableKey(c);
      if (state.editPendingPrinting) {
        const item = state.editPendingPrinting;
        c.name = item.name || c.name;
        c.editionName = item.set_name || c.editionName;
        c.editionCode = (item.set || c.editionCode).toLowerCase();
        c.collectorNumber = item.collector_number || c.collectorNumber;
        c.multiverseId = (item.multiverse_ids && item.multiverse_ids[0]) || "0";
        c.scryfallId = item.id || c.scryfallId;
      }
      setCardStatus(c, state.editStatus);
      c.priceLocked = dom.editPriceLocked.checked;
      c.ckdPrice = dom.editCkdPrice.value.trim();
      if (c.priceLocked && c.ckdPrice === "") {
        const curUsd = getCardPricing(c).ckdUsd;
        if (curUsd != null) c.ckdPrice = curUsd.toFixed(2);
      }
      const ckLatest = resolveCkdPriceFromCache(c.scryfallId, dom.editFinish.value, dom.editCondition.value);
      if (ckLatest?.url) c.ckdUrl = ckLatest.url;
      c.customRate = dom.editCustomRate.value.trim();
      c.customThb = dom.editCustomThb.value.trim();
      c.quantity = Math.max(0, parseInt(dom.editQuantity.value, 10) || 0);
      c.condition = dom.editCondition.value;
      c.finish = dom.editFinish.value;
      c.language = dom.editLanguage.value.trim() || "EN";
      c.tags = dom.editTags.value.trim();
      c.stableKey = ensureUniqueStableKey(c, c.uid);

      scheduleSave({ card: c, prevStableKey: prevKey });
      closeDetailModal();
      renderAll();
      toast(`Saved "${c.name}".`, "success");
    });

    dom.btnDeleteCard.addEventListener("click", () => {
      const c = findCard(state.editingCardId);
      if (!c) return;
      if (!window.confirm(`Delete "${c.name}" (${c.editionName}) from your database?`)) return;
      const delKey = c.stableKey || cardStableKey(c);
      state.cards = state.cards.filter((item) => item.uid !== c.uid);
      scheduleSave({ deletedKey: delKey });
      closeDetailModal();
      renderAll();
      toast(`Deleted "${c.name}".`, "sell");
    });

    // Add Card Modal (Archidekt 2-step flow)
    dom.btnOpenAddModal.addEventListener("click", openAddModal);
    dom.btnCloseAddModal.addEventListener("click", closeAddModal);
    dom.btnCancelAdd.addEventListener("click", closeAddModal);
    dom.addModalBackdrop.addEventListener("click", (e) => {
      if (e.target === dom.addModalBackdrop) closeAddModal();
    });

    dom.btnToggleManualAdd.addEventListener("click", () => {
      state.addManualMode = !state.addManualMode;
      dom.addManualFields.classList.toggle("hidden", !state.addManualMode);
      if (state.addManualMode) dom.addName.focus();
    });

    dom.addScryfallSearch.addEventListener("input", () => {
      clearTimeout(scryfallSearchTimer);
      scryfallSearchTimer = setTimeout(() => searchScryfallForAdd(dom.addScryfallSearch.value), 220);
    });
    dom.addScryfallSearch.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        clearTimeout(scryfallSearchTimer);
        loadCardPrintingsForAdd(dom.addScryfallSearch.value);
      }
    });

    dom.addPrintFilter.addEventListener("input", renderAddPrintingsGrid);
    dom.addPrintingsGrid.addEventListener("click", (e) => {
      const cardBtn = e.target.closest("[data-print-id]");
      if (!cardBtn) return;
      const found = state.addPrintings.find((it) => it.id === cardBtn.dataset.printId);
      if (found) selectAddPrinting(found);
    });

    dom.addFinishGroup.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-finish]");
      if (!btn) return;
      state.addFinish = btn.dataset.finish;
      syncAddOptionPills();
      updateAddCkdPriceFromCache();
      if (state.addPrintings.length > 0) renderAddPrintingsGrid();
    });

    dom.addConditionGroup.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-cond]");
      if (!btn) return;
      state.addCondition = btn.dataset.cond;
      syncAddOptionPills();
      updateAddCkdPriceFromCache();
      if (state.addPrintings.length > 0) renderAddPrintingsGrid();
    });

    dom.addLangGroup.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-lang-code]");
      if (!btn) return;
      state.addLanguage = btn.dataset.langCode;
      syncAddOptionPills();
    });

    dom.addLangOther.addEventListener("change", () => {
      if (dom.addLangOther.value) {
        state.addLanguage = dom.addLangOther.value;
        syncAddOptionPills();
      }
    });

    dom.addCkdPrice.addEventListener("input", updateAddThbPreview);
    dom.addCustomRate.addEventListener("input", updateAddThbPreview);

    dom.btnRefreshAddCkd.addEventListener("click", async () => {
      const sid = (dom.addScryfallId.value || "").trim();
      if (!sid) {
        toast("Pick a card printing first.", "error");
        return;
      }
      dom.btnRefreshAddCkd.disabled = true;
      dom.btnRefreshAddCkd.textContent = "...";
      try {
        // Lookup all loaded printings (or just the selected one) using the cached/fresh CK pricelist
        const idsToFetch = state.addPrintings.length > 0 ? state.addPrintings.map((it) => it.id) : [sid];
        await lookupCardKingdomPricesForSids(idsToFetch, false);
        updateAddCkdPriceFromCache();
        renderAddPrintingsGrid();
        const ckInfo = resolveCkdPriceFromCache(sid, state.addFinish, state.addCondition);
        if (ckInfo?.price != null) {
          toast(`Card Kingdom price: ${formatUsd(ckInfo.price)}`, "success");
        } else {
          toast("Card Kingdom price not found for this printing.", "error");
        }
      } finally {
        dom.btnRefreshAddCkd.disabled = false;
        dom.btnRefreshAddCkd.textContent = "↻";
      }
    });

    const commitNewCard = (keepOpen) => {
      const cardName = dom.addName.value.trim();
      if (!cardName) {
        toast("Please search and pick a card printing first (or click Manual Entry).", "error");
        dom.addScryfallSearch.focus();
        return;
      }
      const qty = Math.max(1, parseInt(dom.addQuantity.value, 10) || 1);
      const newCard = {
        uid: nextUid++,
        quantity: qty,
        name: cardName,
        finish: state.addFinish,
        condition: state.addCondition,
        dateAdded: todayIso(),
        language: state.addLanguage || "EN",
        purchasePrice: dom.addPurchasePrice.value.trim(),
        tags: dom.addTags.value.trim(),
        editionName: dom.addEditionName.value.trim() || "Custom Edition",
        editionCode: dom.addEditionCode.value.trim().toLowerCase() || "cst",
        multiverseId: dom.addMultiverseId.value || "0",
        scryfallId: dom.addScryfallId.value.trim(),
        collectorNumber: dom.addCollectorNum.value.trim(),
        saleStatus: state.addStatus,
        forSale: state.addStatus === "for_sale",
        ckdPrice: dom.addCkdPrice.value.trim(),
        customRate: dom.addCustomRate.value.trim(),
        customThb: "",
        ckdUrl: dom.addCkdUrl.value.trim(),
        priceLocked: false,
        extras: {}
      };

      newCard.stableKey = ensureUniqueStableKey(newCard);
      state.cards.unshift(newCard);
      scheduleSave({ card: newCard });
      renderAll();
      toast(
        `Added ${qty}x "${newCard.name}" [${newCard.editionCode.toUpperCase()} · ${newCard.finish} · ${newCard.condition} · ${newCard.language}] to CSV!`,
        "success"
      );

      if (!keepOpen) {
        closeAddModal();
      }
    };

    dom.addCardForm.addEventListener("submit", (e) => {
      e.preventDefault();
      commitNewCard(false);
    });
    dom.btnAddKeepGoing.addEventListener("click", () => commitNewCard(true));

    // Import / Export / Sync
    dom.csvFileInput.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const imported = hydrateCardsFromCsv(String(reader.result || ""));
        if (imported.length === 0) {
          toast("No valid card rows found in that CSV file.", "error");
          return;
        }
        state.cards = imported;
        state.filename = file.name;
        state.visibleCount = SCROLL_BATCH_SIZE;
        scheduleSave({ fullSync: true });
        renderAll();
        toast(`Loaded ${imported.length} cards from ${file.name}.`, "success");
        syncAllPricing(false);
      };
      reader.readAsText(file, "utf-8");
      e.target.value = "";
    });

    dom.btnExportCsv.addEventListener("click", () => {
      downloadCsv(serializeCardsToCsv(state.cards), state.filename || "card-market.csv");
      toast(`Exported ${state.cards.length} cards to CSV.`, "success");
    });

    dom.btnSyncPrices.addEventListener("click", () => syncAllPricing(true));

    // EN / TH Language Switcher
    dom.langSwitch.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-lang]");
      if (!btn) return;
      state.lang = btn.dataset.lang === "en" ? "en" : "th";
      localStorage.setItem(LANG_KEY, state.lang);
      applyLanguage();
      renderAll();
    });
    applyLanguage();

    // Theme toggle (defaults to airy light theme matching reference)
    const savedTheme = localStorage.getItem(THEME_KEY) || "light";
    document.documentElement.setAttribute("data-theme", savedTheme);
    dom.btnThemeToggle.addEventListener("click", () => {
      const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      localStorage.setItem(THEME_KEY, next);
    });
  }

  // ============================================================
  // Image & Formatting Utilities
  // ============================================================
  function getCardImageUrl(card, face = "front") {
    const id = (card.scryfallId || "").trim();
    if (id && id.length >= 32) {
      return `https://cards.scryfall.io/normal/${face}/${id[0]}/${id[1]}/${id}.jpg`;
    }
    return buildPlaceholderSvg(card);
  }

  function buildPlaceholderSvg(card) {
    const safeName = (card.name || "Card").replace(/[<>&"]/g, "");
    const safeSet = (card.editionCode || "MTG").toUpperCase().replace(/[<>&"]/g, "");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 252 352">
      <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#1e2436"/><stop offset="100%" stop-color="#0f121b"/></linearGradient></defs>
      <rect width="252" height="352" rx="14" fill="url(#g)" stroke="#e5a93b" stroke-opacity="0.4" stroke-width="3"/>
      <text x="126" y="160" text-anchor="middle" fill="#eef1f7" font-family="sans-serif" font-size="16" font-weight="600">${safeName.slice(0, 22)}</text>
      <text x="126" y="190" text-anchor="middle" fill="#94a0b8" font-family="monospace" font-size="13">${safeSet}</text>
    </svg>`;
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  }

  function tally(arr, fn) {
    const map = new Map();
    for (const item of arr) {
      const k = fn(item) || "Unknown";
      map.set(k, (map.get(k) || 0) + 1);
    }
    return map;
  }

  function toggleSet(set, val) {
    if (set.has(val)) set.delete(val);
    else set.add(val);
  }

  function formatUsd(num) {
    return "$" + Number(num || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function formatThb(num) {
    const n = Number(num || 0);
    const hasDecimals = Math.abs(n - Math.round(n)) > 0.001;
    return (
      "฿" +
      n.toLocaleString("en-US", {
        minimumFractionDigits: hasDecimals ? 2 : 0,
        maximumFractionDigits: hasDecimals ? 2 : 0
      })
    );
  }

  function todayIso() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function downloadCsv(content, filename) {
    const blob = new Blob([content], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function toast(message, type = "info") {
    const el = document.createElement("div");
    el.className = `toast toast-${type}`;
    el.textContent = message;
    dom.toastContainer.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transition = "opacity 0.25s";
      setTimeout(() => el.remove(), 260);
    }, 3200);
  }

  function sleep(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }

  // ============================================================
  // Bootstrap
  // ============================================================
  async function init() {
    bindEvents();

    // Respect ?view=buyer, ?view=seller, or ?admin=1 query param
    const params = new URLSearchParams(window.location.search);
    await loadDatabase();

    let initialView = params.get("view") === "buyer" ? "buyer" : "seller";
    if (state.backendMode === "cloudflare" && !state.sellerAuthed) {
      initialView = "buyer";
    }
    setPerspective(initialView);

    if (params.get("admin") === "1" && state.backendMode === "cloudflare" && !state.sellerAuthed) {
      dom.btnOpenSellerLogin.click();
    }

    if (state.cards.length > 0) {
      syncAllPricing(false);
    }
  }

  init();
})();
