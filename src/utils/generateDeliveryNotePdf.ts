import jsPDF from "jspdf";

export type DeliveryNoteItem = {
  productName: string;
  quantity: number;
  price: number;
  discount: number;
  discountType: "FIXED" | "PERCENTAGE";
  totalPrice: number;
};

export type DeliveryNoteData = {
  // Company Information
  companyName: string;
  companyAddress?: string;
  companyPhone?: string;

  // Delivery Note Information
  deliveryNoteNo: string;
  deliveryDate: string;
  invoiceNo?: string;
  invoiceDate?: string;

  // Customer Information
  customerName: string;
  customerAddress?: string;

  // Delivery Information
  driverName: string;
  vehicleNumber: string;
  notes?: string;

  // Items
  items: DeliveryNoteItem[];

  // Totals
  subtotal: number;
  discount: number;
  tax: number;
  taxPercentage: number;
  totalAmount: number;

  // Additional Info
  warehouseStaff?: string;
  createdBy?: string;
};

export function generateDeliveryNotePdf(data: DeliveryNoteData) {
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

  // Title
  y += 10;
  doc.setFontSize(14).setFont("helvetica", "bold");
  doc.text("SURAT JALAN", pageWidth / 2, y, { align: "center" });
  y += 30;

  // Delivery Note Information (Right side)
  const rightX = pageWidth - 200;
  let rightY = 50;
  doc.setFontSize(10).setFont("helvetica", "bold");
  doc.text(`No. Surat Jalan: ${data.deliveryNoteNo}`, rightX, rightY);
  rightY += 14;
  doc.setFont("helvetica", "normal");
  doc.text(`Tanggal: ${data.deliveryDate}`, rightX, rightY);
  rightY += 14;
  if (data.invoiceNo) {
    doc.text(`No. Invoice: ${data.invoiceNo}`, rightX, rightY);
    rightY += 14;
  }
  if (data.invoiceDate) {
    doc.text(`Tgl. Invoice: ${data.invoiceDate}`, rightX, rightY);
    rightY += 14;
  }

  // Customer Information
  doc.setFont("helvetica", "bold").setFontSize(12);
  doc.text("Kepada:", left, y);
  y += 16;
  doc.setFont("helvetica", "normal").setFontSize(10);
  doc.text(data.customerName, left, y);
  y += 14;
  if (data.customerAddress) {
    doc.text(data.customerAddress, left, y);
    y += 14;
  }

  // Delivery Information
  y += 10;
  doc.setFont("helvetica", "bold").setFontSize(12);
  doc.text("Informasi Pengiriman:", left, y);
  y += 16;
  doc.setFont("helvetica", "normal").setFontSize(10);
  doc.text(`Driver: ${data.driverName}`, left, y);
  y += 14;
  doc.text(`Kendaraan: ${data.vehicleNumber}`, left, y);
  y += 20;

  // Items Table Header
  doc.setFont("helvetica", "bold").setFontSize(10);
  const tableStartY = y;

  // Table headers
  doc.text("No", left, y);
  doc.text("Nama Produk", left + 40, y);
  doc.text("Qty", left + 280, y);
  doc.text("Harga", left + 330, y);
  doc.text("Potongan", left + 400, y);
  doc.text("Total", left + 480, y);

  // Header line
  doc.setLineWidth(0.5);
  doc.line(left, y + 5, pageWidth - 40, y + 5);

  y += 20;

  // Items
  doc.setFont("helvetica", "normal");
  data.items.forEach((item, index) => {
    doc.text(String(index + 1), left, y);
    doc.text(item.productName, left + 40, y);
    doc.text(String(item.quantity), left + 280, y);
    doc.text(formatRupiah(item.price), left + 330, y);

    const discountText =
      item.discountType === "PERCENTAGE"
        ? `${item.discount}%`
        : formatRupiah(item.discount);
    doc.text(discountText, left + 400, y);
    doc.text(formatRupiah(item.totalPrice), left + 480, y);

    y += 16;
  });

  // Table footer line
  doc.setLineWidth(0.5);
  doc.line(left, y, pageWidth - 40, y);
  y += 20;

  // Totals
  doc.setFont("helvetica", "bold");
  doc.text(`Subtotal: ${formatRupiah(data.subtotal)}`, left + 350, y);
  y += 14;
  doc.text(`Potongan: ${formatRupiah(data.discount)}`, left + 350, y);
  y += 14;
  doc.text(
    `Pajak (${data.taxPercentage}%): ${formatRupiah(data.tax)}`,
    left + 350,
    y
  );
  y += 14;
  doc.text(`Total: ${formatRupiah(data.totalAmount)}`, left + 350, y);
  y += 30;

  // Notes
  if (data.notes) {
    doc.setFont("helvetica", "bold").setFontSize(10);
    doc.text("Catatan:", left, y);
    y += 14;
    doc.setFont("helvetica", "normal");
    doc.text(data.notes, left, y);
    y += 20;
  }

  // Signatures
  y += 20;
  const signatureY = y;

  // Warehouse Staff
  doc.setFont("helvetica", "normal").setFontSize(10);
  doc.text("Petugas Gudang", left, signatureY);
  doc.text("Penerima", left + 200, signatureY);
  doc.text("Driver", left + 400, signatureY);

  y += 60;

  if (data.warehouseStaff) {
    doc.text(`(${data.warehouseStaff})`, left, y);
  } else {
    doc.text("(_________________)", left, y);
  }
  doc.text("(_________________)", left + 200, y);
  doc.text(`(${data.driverName})`, left + 400, y);

  // Footer
  if (data.createdBy) {
    y += 30;
    doc.setFontSize(8);
    doc.text(`Dibuat oleh: ${data.createdBy}`, left, y);
  }

  // Save PDF
  doc.save(`surat_jalan_${data.deliveryNoteNo || "draft"}.pdf`);
}

// Helper function to format currency
function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(amount);
}
