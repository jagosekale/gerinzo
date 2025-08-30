// app/(dashboard)/sales/invoice-cancellation/layout.tsx
import React from "react";

export const metadata = {
  title: "Pembatalan Invoice",
  description: "Kelola pembatalan invoice",
};

export default function InvoiceCancellationLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="invoice-cancellation-layout">
      {children}
    </div>
  );
}
