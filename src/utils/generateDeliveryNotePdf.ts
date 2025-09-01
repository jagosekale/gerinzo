import jsPDF from "jspdf";

export type DeliveryNoteItem = {
  productCode: string;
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

  // Define column positions and widths for better spacing
  const colPositions = {
    no: left,
    code: left + 30,
    name: left + 130, // Moved right to give more space for code
    qty: left + 370,
    unit: left + 420
  };

  // Table headers with better spacing and centering
  const headers = ["No", "Kode", "Nama Produk", "Qty", "Unit"];
  const headerPositions = [colPositions.no, colPositions.code, colPositions.name, colPositions.qty, colPositions.unit];
  const columnWidths = [25, 95, 235, 45, 45]; // Increased code column width from 65 to 95
  
  headers.forEach((header, index) => {
    if (index === 2) { // Nama Produk - left aligned
      doc.text(header, headerPositions[index], y);
    } else { // Others - centered
      const headerWidth = doc.getTextWidth(header);
      doc.text(header, headerPositions[index] + (columnWidths[index] - headerWidth) / 2, y);
    }
  });

  // Header line
  doc.setLineWidth(0.5);
  doc.line(left, y + 5, pageWidth - 40, y + 5);

  y += 20;

  // Items with better text wrapping and positioning
  doc.setFont("helvetica", "normal");
  data.items.forEach((item, index) => {
    // Number (centered)
    const noText = String(index + 1);
    const noWidth = doc.getTextWidth(noText);
    doc.text(noText, colPositions.no + (25 - noWidth) / 2, y);
    
    // Product Code (centered with wider column)
    const codeWidth = doc.getTextWidth(item.productCode);
    doc.text(item.productCode, colPositions.code + (95 - codeWidth) / 2, y);
    
    // Product Name - handle long text
    const productName = item.productName;
    if (productName.length > 35) {
      // Split long product names into multiple lines
      const words = productName.split(' ');
      let line1 = '';
      let line2 = '';
      
      for (let i = 0; i < words.length; i++) {
        if (line1.length + words[i].length < 35) {
          line1 += (line1 ? ' ' : '') + words[i];
        } else {
          line2 += (line2 ? ' ' : '') + words[i];
        }
      }
      
      doc.text(line1, colPositions.name, y);
      if (line2) {
        doc.text(line2, colPositions.name, y + 12);
      }
    } else {
      doc.text(productName, colPositions.name, y);
    }
    
    // Quantity (centered)
    const qtyText = String(item.quantity);
    const qtyWidth = doc.getTextWidth(qtyText);
    doc.text(qtyText, colPositions.qty + (45 - qtyWidth) / 2, y);
    
    // Unit (centered)
    const unitWidth = doc.getTextWidth("PCS");
    doc.text("PCS", colPositions.unit + (45 - unitWidth) / 2, y);

    y += 18; // Increased spacing between rows
  });

  // Table footer line
  doc.setLineWidth(0.5);
  doc.line(left, y, pageWidth - 40, y);
  
  // Add vertical lines for table structure
  const tableHeight = y - (tableStartY + 5);
  
  // Vertical lines
  doc.line(left, tableStartY + 5, left, y); // Left border
  doc.line(colPositions.code - 5, tableStartY + 5, colPositions.code - 5, y); // After No
  doc.line(colPositions.name - 5, tableStartY + 5, colPositions.name - 5, y); // After Code
  doc.line(colPositions.qty - 5, tableStartY + 5, colPositions.qty - 5, y); // After Name
  doc.line(colPositions.unit - 5, tableStartY + 5, colPositions.unit - 5, y); // After Qty
  doc.line(pageWidth - 40, tableStartY + 5, pageWidth - 40, y); // Right border
  
  y += 20;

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
