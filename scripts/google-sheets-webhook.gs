/**
 * Google Apps Script — Auto-Collect Approved MTG Shop Orders in Google Sheets
 *
 * SETUP (100% Free, ~2 minutes):
 * 1. Open Google Sheets -> Create a new spreadsheet (e.g. "MTG Shop Approved Orders").
 * 2. Click Extensions -> Apps Script.
 * 3. Delete existing code, paste THIS entire file, and click Save.
 * 4. Click Deploy -> New deployment -> Select type: Web app
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 5. Authorize and copy the generated Web App URL (https://script.google.com/macros/s/.../exec).
 * 6. In Cloudflare Worker -> Settings -> Variables and Secrets, add:
 *    - Variable name: GOOGLE_SHEET_WEBHOOK_URL
 *    - Value: (paste your Web App URL)
 *
 * Every time you click "✓ อนุมัติ & ตัดสต็อก" in Seller Manager, the order is automatically
 * logged into BOTH "Orders Summary" and "Order Items" tabs!
 */

function doPost(e) {
  try {
    var data = JSON.parse(e.postData.contents || "{}");
    var ss = SpreadsheetApp.getActiveSpreadsheet();

    // Tab 1: Orders Summary (1 row per approved order)
    var summarySheet = ss.getSheetByName("Orders Summary");
    if (!summarySheet) {
      summarySheet = ss.insertSheet("Orders Summary");
      summarySheet.appendRow([
        "Order ID",
        "Approved Time",
        "Ordered Time",
        "Buyer Contact",
        "Total Cards",
        "Cards Summary",
        "Card Subtotal (THB)",
        "Delivery Fee (THB)",
        "Discount (THB)",
        "Grand Total (THB)",
        "CKD Ref (USD)"
      ]);
      summarySheet.setFrozenRows(1);
    }

    var items = Array.isArray(data.items) ? data.items : [];
    var cardsSummary = items
      .map(function (it) {
        return (
          (it.qty || 1) +
          "x " +
          (it.name || "") +
          " [" +
          (it.editionCode || "") +
          " " +
          (it.condition || "NM") +
          (it.finish && it.finish !== "Normal" ? " " + it.finish : "") +
          "]"
        );
      })
      .join(" | ");

    summarySheet.appendRow([
      data.orderCode || "",
      data.approvedAt || new Date().toISOString(),
      data.createdAt || "",
      data.buyerContact || "",
      Number(data.totalQty || 0),
      cardsSummary,
      Number(data.subtotalThb || 0),
      Number(data.deliveryFee || 0),
      Number(data.deliveryDiscount || 0) > 0 ? -Number(data.deliveryDiscount) : 0,
      Number(data.totalThb || 0),
      Number(data.totalUsd || 0)
    ]);

    // Tab 2: Order Items (1 row per card line item for detailed profit/sales tracking)
    var itemsSheet = ss.getSheetByName("Order Items");
    if (!itemsSheet) {
      itemsSheet = ss.insertSheet("Order Items");
      itemsSheet.appendRow([
        "Order ID",
        "Approved Time",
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
        "Line THB"
      ]);
      itemsSheet.setFrozenRows(1);
    }

    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      itemsSheet.appendRow([
        data.orderCode || "",
        data.approvedAt || new Date().toISOString(),
        data.buyerContact || "",
        it.name || "",
        it.editionCode || "",
        it.collectorNumber || "",
        it.condition || "NM",
        it.finish || "Normal",
        it.language || "EN",
        Number(it.qty || 1),
        it.ckdUsd != null ? Number(it.ckdUsd) : "",
        it.rate != null ? Number(it.rate) : "",
        Number(it.unitThb || 0),
        Number(it.lineThb || 0)
      ]);
    }

    return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(
      ContentService.MimeType.JSON
    );
  } catch (err) {
    return ContentService.createTextOutput(
      JSON.stringify({ ok: false, error: String(err) })
    ).setMimeType(ContentService.MimeType.JSON);
  }
}
