import jsPDF from "jspdf";

export type InvoiceItem = {
  productName: string;
  description?: string;
  quantity: number;
  price: number;
  discount: number;
  discountType: "AMOUNT" | "PERCENTAGE";
  totalPrice: number;
};

export type InvoiceData = {
  // Company Information
  companyName: string;
  companyAddress?: string;
  companyPhone?: string;

  // Invoice Information
  invoiceNo: string;
  invoiceDate: string;
  dueDate?: string;
  poNo?: string;
  quotationNo?: string;

  // Customer Information
  customerName: string;
  customerAddress?: string;
  customerPhone?: string;

  // Items
  items: InvoiceItem[];

  // Totals
  subtotal: number;
  discount: number;
  discountType: "AMOUNT" | "PERCENTAGE";
  tax: number;
  taxPercentage: number;
  shippingCost?: number;
  totalAmount: number;

  // Additional Info
  notes?: string;
  bankInfo?: string; // e.g. "BCA 1855999911 a.n. CV HM Jaya Berkah"
  terms?: string; // e.g. "NET 7 DAYS"
  representative?: string;
  createdBy?: string;
};

export function generateInvoicePdf(data: InvoiceData) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const left = 40;
  let y = 50;

  // Header - Company Information
  doc.setFontSize(16).setFont("helvetica", "bold");
  doc.text(data.companyName || "CV HM JAYA BERKAH", left, y);
  y += 20;

  doc.setFontSize(10).setFont("helvetica", "normal");
  if (data.companyAddress) {
    doc.text(data.companyAddress, left, y);
    y += 14;
  }
  if (data.companyPhone) {
    doc.text(`Phone: ${data.companyPhone}`, left, y);
    y += 14;
  }

  // Invoice Information (Right side)
  const rightX = pageWidth - 200;
  let rightY = 50;
  doc.setFontSize(12).setFont("helvetica", "bold");
  doc.text(`Invoice No: ${data.invoiceNo}`, rightX, rightY);
  rightY += 16;
  doc.setFontSize(10).setFont("helvetica", "normal");
  doc.text(`Date: ${data.invoiceDate}`, rightX, rightY);
  rightY += 14;
  if (data.dueDate) {
    doc.text(`Due Date: ${data.dueDate}`, rightX, rightY);
    rightY += 14;
  }
  if (data.poNo) {
    doc.text(`PO No: ${data.poNo}`, rightX, rightY);
    rightY += 14;
  }
  if (data.quotationNo) {
    doc.text(`Quotation No: ${data.quotationNo}`, rightX, rightY);
  }

  // Title
  y += 10;
  doc.setFontSize(18).setFont("helvetica", "bold");
  doc.text("INVOICE", pageWidth / 2, y, { align: "center" });
  y += 30;

  // Customer Information (Billed To)
  doc.setFont("helvetica", "bold").setFontSize(12);
  doc.text("Billed To:", left, y);
  y += 16;
  doc.setFont("helvetica", "normal").setFontSize(10);
  doc.text(data.customerName, left, y);
  y += 14;
  if (data.customerAddress) {
    // Split long address into multiple lines
    const addressLines = doc.splitTextToSize(data.customerAddress, 250);
    doc.text(addressLines, left, y);
    y += addressLines.length * 14;
  }
  if (data.customerPhone) {
    doc.text(`Phone: ${data.customerPhone}`, left, y);
    y += 14;
  }

  // Items Table
  y += 20;
  const tableStartY = y;

  // Table headers
  doc.setFont("helvetica", "bold").setFontSize(10);
  doc.text("No", left, y);
  doc.text("Description", left + 40, y);
  doc.text("Qty", left + 280, y);
  doc.text("Price", left + 320, y);
  doc.text("Discount", left + 400, y);
  doc.text("Total", left + 480, y);

  // Header line
  doc.setLineWidth(0.5);
  doc.line(left, y + 5, pageWidth - 40, y + 5);

  y += 20;

  // Items
  doc.setFont("helvetica", "normal");
  data.items.forEach((item, index) => {
    // Check if we need a new page
    if (y > 700) {
      doc.addPage();
      y = 50;
    }

    doc.text(String(index + 1), left, y);

    // Product name and description
    const productText = item.description
      ? `${item.productName}\n${item.description}`
      : item.productName;
    const lines = doc.splitTextToSize(productText, 220);
    doc.text(lines, left + 40, y);

    doc.text(String(item.quantity), left + 280, y);
    doc.text(formatRupiah(item.price), left + 320, y);

    const discountText =
      item.discountType === "PERCENTAGE"
        ? `${item.discount}%`
        : formatRupiah(item.discount);
    doc.text(discountText, left + 400, y);
    doc.text(formatRupiah(item.totalPrice), left + 480, y);

    y += Math.max(16, lines.length * 14);
  });

  // Table footer line
  doc.setLineWidth(0.5);
  doc.line(left, y, pageWidth - 40, y);
  y += 20;

  // Totals section
  const totalsX = pageWidth - 220;
  doc.setFont("helvetica", "normal").setFontSize(10);

  doc.text("Subtotal:", totalsX, y);
  doc.text(formatRupiah(data.subtotal), totalsX + 80, y);
  y += 14;

  if (data.discount > 0) {
    const discountLabel =
      data.discountType === "PERCENTAGE"
        ? `Discount (${data.discount}%):`
        : "Discount:";
    doc.text(discountLabel, totalsX, y);
    const discountAmount =
      data.discountType === "PERCENTAGE"
        ? (data.subtotal * data.discount) / 100
        : data.discount;
    doc.text(`-${formatRupiah(discountAmount)}`, totalsX + 80, y);
    y += 14;
  }

  if (data.shippingCost && data.shippingCost > 0) {
    doc.text("Shipping:", totalsX, y);
    doc.text(formatRupiah(data.shippingCost), totalsX + 80, y);
    y += 14;
  }

  doc.text(`Tax (${data.taxPercentage}%):`, totalsX, y);
  doc.text(formatRupiah(data.tax), totalsX + 80, y);
  y += 14;

  // Total line
  doc.setLineWidth(1);
  doc.line(totalsX, y, pageWidth - 40, y);
  y += 5;

  doc.setFont("helvetica", "bold").setFontSize(12);
  doc.text("TOTAL:", totalsX, y);
  doc.text(formatRupiah(data.totalAmount), totalsX + 80, y);
  y += 30;

  // Notes
  if (data.notes) {
    doc.setFont("helvetica", "bold").setFontSize(10);
    doc.text("Notes:", left, y);
    y += 14;
    doc.setFont("helvetica", "normal");
    const noteLines = doc.splitTextToSize(data.notes, 500);
    doc.text(noteLines, left, y);
    y += noteLines.length * 14 + 10;
  }

  // Payment Terms and Bank Information
  y += 20;
  if (data.bankInfo) {
    doc.setFont("helvetica", "bold").setFontSize(10);
    doc.text("Payment Information:", left, y);
    y += 14;
    doc.setFont("helvetica", "normal");
    doc.text(`Transfer to: ${data.bankInfo}`, left, y);
    y += 14;
  }

  if (data.terms) {
    doc.setFont("helvetica", "bold");
    doc.text("Payment Terms:", left, y);
    y += 14;
    doc.setFont("helvetica", "normal");
    doc.text(data.terms, left, y);
    y += 14;
  }

  // Footer
  y += 30;
  if (data.representative) {
    doc.setFont("helvetica", "normal").setFontSize(10);
    doc.text("Authorized by:", pageWidth - 150, y);
    y += 40;
    doc.text(data.representative, pageWidth - 150, y);
  }

  if (data.createdBy) {
    doc.setFontSize(8);
    doc.text(
      `Created by: ${data.createdBy}`,
      left,
      doc.internal.pageSize.getHeight() - 30
    );
  }

  // Save PDF
  doc.save(`invoice_${data.invoiceNo || "draft"}.pdf`);
}

// Helper function to format currency
function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(amount);
}
