import jsPDF from "jspdf";

export type InvoiceItem = {
  description: string;
  bottlesPerCrate: number; // Bottles per crate from product
  crates: number; // Number of crates (krat)
  totalBottles: number; // crates * bottlesPerCrate
  pricePerCrate: number;
  discount?: number; // Item discount amount
  discountType?: "AMOUNT" | "PERCENTAGE"; // Item discount type
  total: number;
};

export type InvoiceData = {
  // Company Info
  companyName: string;
  companyAddress?: string;
  companyPhone?: string;

  // Invoice Info
  invoiceNo: string;
  invoiceDate: string;
  dueDate?: string;
  poNo?: string;
  quotationNo?: string;

  // Customer Info
  customerName: string;
  customerAddress?: string;

  // Items
  items: InvoiceItem[];

  // Totals
  subtotal?: number;
  discount?: number;
  discountType?: "AMOUNT" | "PERCENTAGE";
  tax?: number;
  taxPercentage?: number;
  shippingCost?: number;
  totalAmount: number;

  // Bank Info & Terms
  bankInfo: string;
  bankInfo2?: string; // Optional second bank account
  accountType1?: string; // Bank type for first account
  accountType2?: string; // Bank type for second account
  accountHolderName1?: string; // Account holder name for first account
  accountHolderName2?: string; // Account holder name for second account

  // Representative
  representative: string;
};

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(amount);
}

export function generateInvoicePdf(data: InvoiceData) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Calculate NET days or payment terms
  let paymentTerms = "BAYAR LANGSUNG"; // default when no due date
  if (data.dueDate && data.dueDate !== data.invoiceDate) {
    const invoiceDate = new Date(data.invoiceDate);
    const dueDate = new Date(data.dueDate);
    const diffTime = dueDate.getTime() - invoiceDate.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    if (diffDays > 0) {
      paymentTerms = `NET ${diffDays} HARI`;
    }
  }

  // Layout positions
  const left = 40;
  let y = 50;

  // Invoice title at the top center
  doc.setFont("helvetica", "normal").setFontSize(18);
  doc.text("INVOICE", pageWidth / 2, y, { align: "center" });
  y += 30;

  // Header left (Company Info)
  doc.setFont("helvetica", "normal").setFontSize(13);
  doc.text(data.companyName, left, y);
  doc.setFont("helvetica", "normal").setFontSize(10);
  y += 14;
  if (data.companyAddress) {
    // Smart address splitting with line break before "Kab"
    const fullAddress = data.companyAddress;

    // Check if address contains "Kab" and split accordingly
    if (fullAddress.includes(" Kab")) {
      const kabIndex = fullAddress.indexOf(" Kab");
      const firstPart = fullAddress.substring(0, kabIndex).trim();
      const secondPart = fullAddress.substring(kabIndex).trim();

      doc.text(firstPart, left, y);
      y += 12;
      doc.text(secondPart, left, y);
      y += 12;
    } else {
      // Fallback to original logic if no "Kab" found
      const maxLength = 40;

      if (fullAddress.length <= maxLength) {
        doc.text(fullAddress, left, y);
        y += 12;
      } else {
        // Split by comma first, then by length
        const parts = fullAddress.split(",").map(part => part.trim());
        let currentLine = "";

        for (let i = 0; i < parts.length; i++) {
          if ((currentLine + parts[i]).length <= maxLength) {
            currentLine += (currentLine ? ", " : "") + parts[i];
          } else {
            if (currentLine) {
              doc.text(currentLine, left, y);
              y += 12;
            }
            currentLine = parts[i];
          }
        }

        if (currentLine) {
          doc.text(currentLine, left, y);
          y += 12;
        }
      }
    }
  }
  if (data.companyPhone) {
    doc.text(data.companyPhone, left, y);
    y += 12;
  }

  // Header right (Invoice Info)
  const rightX = pageWidth - 250; // Moved more to the left
  let yR = 80; // Adjusted to start below the INVOICE title
  doc.setFont("helvetica", "normal").setFontSize(10);
  doc.text("No. Invoice   ", rightX, yR);
  doc.setFont("helvetica", "normal");
  doc.text(data.invoiceNo, rightX + 80, yR);
  yR += 13;
  doc.setFont("helvetica", "normal");
  doc.text("Tanggal Order   ", rightX, yR);
  doc.setFont("helvetica", "normal");
  doc.text(data.invoiceDate, rightX + 80, yR);
  yR += 13;
  doc.setFont("helvetica", "normal");
  doc.text("Jatuh Tempo   ", rightX, yR);
  doc.setFont("helvetica", "normal");
  doc.text(paymentTerms, rightX + 80, yR);
  yR += 13;
  doc.setFont("helvetica", "normal");
  doc.text("Quo. No   ", rightX, yR);
  doc.setFont("helvetica", "normal");
  doc.text(data.quotationNo || "-", rightX + 80, yR);

  y += 20;
  // Customer Info
  doc.setFont("helvetica", "normal").setFontSize(10);
  doc.text("Ditujukan Kepada:", left, y);
  y += 12;
  doc.setFont("helvetica", "normal");
  doc.text(data.customerName, left, y);
  if (data.customerAddress) {
    y += 12;
    doc.text(data.customerAddress, left, y);
  }

  y += 25;
  // Tabel Header
  doc.setFont("helvetica", "normal").setFontSize(10); // Changed from "bold" to "normal"
  const tableX = left;
  const tableWidth = pageWidth - left - left;
  const col1X = tableX;
  const col2X = tableX + 25;
  const col3X = tableX + 160; // Ukuran kolom deskripsi yang lebih optimal
  const col4X = tableX + 200;
  const col5X = tableX + 240;
  const col6X = tableX + 320;
  const col7X = tableX + 390;
  const tableEndX = pageWidth - left;

  // Header background removed - no fill color
  // doc.setFillColor(245, 245, 245);
  // doc.rect(tableX, y - 10, tableWidth, 20, "F");

  // Header text
  doc.text("No", col1X + 5, y);
  doc.text("Deskripsi", col2X + 5, y);
  doc.text("Jumlah", col3X + 5, y);
  doc.text("Krat", col4X + 5, y);
  doc.text("Harga/krat", col5X + 5, y);
  doc.text("Potongan", col6X + 5, y);
  doc.text("Total", col7X + 5, y);

  // Header border
  y += 9;
  doc.setLineWidth(0.5);
  doc.line(tableX, y - 19, tableEndX, y - 19); // Top border
  doc.line(tableX, y, tableEndX, y); // Bottom border of header

  // Vertical lines for header
  doc.line(col1X, y - 19, col1X, y); // Left border
  doc.line(col2X, y - 19, col2X, y); // After No
  doc.line(col3X, y - 19, col3X, y); // After Deskripsi
  doc.line(col4X, y - 19, col4X, y); // After Jumlah
  doc.line(col5X, y - 19, col5X, y); // After Krat
  doc.line(col6X, y - 19, col6X, y); // After Harga/krat
  doc.line(col7X, y - 19, col7X, y); // After Potongan
  doc.line(tableEndX, y - 19, tableEndX, y); // Right border

  y += 8; // Reduced from 13 to 8 to decrease gap
  doc.setFont("helvetica", "normal");

  // Tabel Body
  const baseRowHeight = 15;
  data.items.forEach((item, i) => {
    const currentRowY = y;

    // Row content
    doc.text((i + 1).toString(), col1X + 5, y + 3); // No - dengan offset ke bawah

    // Deskripsi dengan text wrapping (maksimal 25 karakter per baris)
    const description = item.description;
    let rowHeight = baseRowHeight; // Default row height

    if (description.length > 25) {
      // Split text menjadi beberapa baris
      const words = description.split(" ");
      let line1 = "";
      let line2 = "";

      for (let j = 0; j < words.length; j++) {
        if (line1.length + words[j].length + 1 <= 25) {
          line1 += (line1 ? " " : "") + words[j];
        } else {
          line2 += (line2 ? " " : "") + words[j];
        }
      }

      doc.text(line1, col2X + 5, y + 3);
      if (line2) {
        doc.text(line2, col2X + 5, y + 15); // 3 + 12 = 15
        rowHeight = baseRowHeight + 12; // Tinggi baris bertambah jika ada baris kedua
      }
    } else {
      doc.text(description, col2X + 5, y + 3);
    }

    doc.text(item.totalBottles.toString(), col3X + 5, y + 3); // Jumlah - dengan offset ke bawah
    doc.text(item.crates.toString(), col4X + 5, y + 3); // Krat - dengan offset ke bawah
    doc.text(formatRupiah(item.pricePerCrate), col5X + 5, y + 3, {
      align: "left",
    });

    // Display item discount
    const discountText =
      item.discount && item.discount > 0
        ? item.discountType === "PERCENTAGE"
          ? `${item.discount}%`
          : formatRupiah(item.discount)
        : "-";
    doc.text(discountText, col6X + 5, y + 3, { align: "left" });

    doc.text(formatRupiah(item.total), col7X + 5, y + 3, { align: "left" });

    // Row borders dengan tinggi yang menyesuaikan
    const rowBottomY = currentRowY + rowHeight - baseRowHeight + 7;
    doc.setLineWidth(0.3);
    doc.line(col1X, currentRowY - 8, col1X, rowBottomY); // Left border
    doc.line(col2X, currentRowY - 8, col2X, rowBottomY); // After No
    doc.line(col3X, currentRowY - 8, col3X, rowBottomY); // After Deskripsi
    doc.line(col4X, currentRowY - 8, col4X, rowBottomY); // After Jumlah
    doc.line(col5X, currentRowY - 8, col5X, rowBottomY); // After Krat
    doc.line(col6X, currentRowY - 8, col6X, rowBottomY); // After Harga/krat
    doc.line(col7X, currentRowY - 8, col7X, rowBottomY); // After Potongan
    doc.line(tableEndX, currentRowY - 8, tableEndX, rowBottomY); // Right border

    // Bottom border for each row
    doc.line(tableX, rowBottomY, tableEndX, rowBottomY);

    y += rowHeight;
  });

  // Total section
  y += 7;
  doc.setLineWidth(0.5);
  doc.line(tableX, y, tableEndX, y); // Final bottom border
  y += 15;

  // Calculate or use provided values
  const subtotal =
    data.subtotal || data.items.reduce((sum, item) => sum + item.total, 0);
  const discount = data.discount || 0;
  const tax = data.tax || 0;
  const shippingCost = data.shippingCost || 0;

  // Subtotal row
  doc.setFont("helvetica", "normal");
  doc.text("Subtotal", col4X + 5, y + 3);
  doc.text(formatRupiah(subtotal), col7X + 5, y + 3, { align: "left" });

  // Subtotal row borders
  doc.setLineWidth(0.3);
  doc.line(col4X, y - 8, col4X, y + 7);
  doc.line(col7X, y - 8, col7X, y + 7);
  doc.line(tableEndX, y - 8, tableEndX, y + 7);
  doc.line(col4X, y - 8, tableEndX, y - 8);
  doc.line(col4X, y + 7, tableEndX, y + 7);
  y += 15;

  // Discount row (if exists)
  if (discount > 0) {
    const discountText =
      data.discountType === "PERCENTAGE"
        ? `Potongan (${discount}%)`
        : "Potongan";
    const discountAmount =
      data.discountType === "PERCENTAGE"
        ? (subtotal * discount) / 100
        : discount;

    doc.text(discountText, col4X + 5, y + 3);
    doc.text(`-${formatRupiah(discountAmount)}`, col7X + 5, y + 3, {
      align: "left",
    });

    // Discount row borders
    doc.setLineWidth(0.3);
    doc.line(col4X, y - 8, col4X, y + 7);
    doc.line(col7X, y - 8, col7X, y + 7);
    doc.line(tableEndX, y - 8, tableEndX, y + 7);
    doc.line(col4X, y + 7, tableEndX, y + 7);
    y += 15;
  }

  // Tax row (if exists)
  if (tax > 0) {
    const taxText = data.taxPercentage
      ? `Pajak (${data.taxPercentage}%)`
      : "Pajak";

    doc.text(taxText, col4X + 5, y + 3);
    doc.text(formatRupiah(tax), col7X + 5, y + 3, { align: "left" });

    // Tax row borders
    doc.setLineWidth(0.3);
    doc.line(col4X, y - 8, col4X, y + 7);
    doc.line(col7X, y - 8, col7X, y + 7);
    doc.line(tableEndX, y - 8, tableEndX, y + 7);
    doc.line(col4X, y + 7, tableEndX, y + 7);
    y += 15;
  }

  // Shipping cost row (if exists)
  if (shippingCost >= 0) {
    doc.text("Biaya Kirim", col4X + 5, y + 3);
    doc.text(formatRupiah(shippingCost), col7X + 5, y + 3, { align: "left" });

    // Shipping row borders
    doc.setLineWidth(0.3);
    doc.line(col4X, y - 8, col4X, y + 7);
    doc.line(col7X, y - 8, col7X, y + 7);
    doc.line(tableEndX, y - 8, tableEndX, y + 7);
    doc.line(col4X, y + 7, tableEndX, y + 7);
    y += 15;
  }

  // Final total row
  doc.setFont("helvetica", "normal");
  doc.text("TOTAL", col4X + 5, y + 3);
  doc.text(formatRupiah(data.totalAmount), col7X + 5, y + 3, { align: "left" });

  // Add PPN notice in the same row as TOTAL
  y += 12;
  doc.setFont("helvetica", "normal").setFontSize(8);
  doc.text("*Sudah termasuk pajak PPN", col4X + 5, y);

  // Final total row borders (thicker) - extend to include the PPN notice
  const totalRowHeight = 19; // Increased height to accommodate PPN text
  doc.setLineWidth(0.5);
  doc.line(col4X, y - 20, col4X, y + 7);
  doc.line(col7X, y - 20, col7X, y + 7);
  doc.line(tableEndX, y - 20, tableEndX, y + 7);
  doc.line(col4X, y - 20, tableEndX, y - 20);
  doc.line(col4X, y + 7, tableEndX, y + 7);

  y += 15;
  doc.setFont("helvetica", "normal").setFontSize(10);
  doc.text("Transfer ke:", left, y);
  y += 13;

  // Format first bank account with account holder name and type
  const bankInfo1 = data.accountHolderName1
    ? `${data.accountType1 || "BCA"} - ${data.bankInfo} a/n ${
        data.accountHolderName1
      }`
    : data.bankInfo;
  doc.text(bankInfo1, left + 20, y);
  y += 13;

  // Display second bank account if available
  if (data.bankInfo2) {
    const bankInfo2 = data.accountHolderName2
      ? `${data.accountType2 || ""} - ${data.bankInfo2} a/n ${
          data.accountHolderName2
        }`
      : data.bankInfo2;
    doc.text(bankInfo2, left + 20, y);
    y += 13;
  }

  // TTD & Penutup
  y += 45;
  doc.setFont("helvetica", "normal");
  doc.text("Admin " + data.companyName, pageWidth - 180, y);
  y += 45; // Increased space for signature
  doc.setFont("helvetica", "normal");
  doc.text("", pageWidth - 180, y);

  doc.save(`invoice_${data.invoiceNo}.pdf`);
}
