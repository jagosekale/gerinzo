// app/(dashboard)/sales/invoice-cancellation/page.tsx
"use client";
import { ManagementHeader, ManagementContent } from "@/components/ui";
import { useSharedData } from "@/contexts/StaticData";
import React, { useState, useEffect } from "react";
import { formatDate } from "@/utils/formatDate";
import { formatRupiah } from "@/utils/formatRupiah";
import { getCancelableInvoices } from "@/lib/actions/invoices";
import Link from "next/link";
import { toast } from "sonner";

interface CancelableInvoice {
  id: string;
  code: string;
  invoiceDate: Date;
  dueDate: Date | null;
  status: string;
  paymentStatus: string;
  totalAmount: number;
  paidAmount: number;
  remainingAmount: number;
  customer: {
    id: string;
    name: string;
    email: string | null;
  } | null;
  creator: {
    id: string;
    name: string;
  } | null;
  payments: Array<{
    id: string;
    amount: number;
    status: string;
    paymentDate: Date;
  }>;
}

const columns = [
  { header: "Kode Invoice", accessor: "code" },
  {
    header: "Customer",
    accessor: "customer",
    render: (value: any) => value?.name || "Tidak ada Customer",
  },
  {
    header: "Tanggal Invoice",
    accessor: "invoiceDate",
    render: (value: Date) => formatDate(value),
  },
  {
    header: "Jatuh Tempo",
    accessor: "dueDate",
    render: (value: Date | null) => (value ? formatDate(value) : "-"),
  },
  {
    header: "Total",
    accessor: "totalAmount",
    cell: (info: { getValue: () => number }) => formatRupiah(info.getValue()),
  },
  {
    header: "Terbayar",
    accessor: "paidAmount",
    cell: (info: { getValue: () => number }) => formatRupiah(info.getValue()),
  },
  {
    header: "Sisa",
    accessor: "remainingAmount",
    cell: (info: { getValue: () => number }) => formatRupiah(info.getValue()),
  },
  {
    header: "Status Invoice",
    accessor: "status",
    cell: (info: { getValue: () => string }) => {
      const value = info.getValue();
      const statusColors = {
        DRAFT: "text-gray-600 bg-gray-50 dark:bg-gray-900/20",
        PENDING: "text-yellow-600 bg-yellow-50 dark:bg-yellow-900/20",
        SENT: "text-blue-600 bg-blue-50 dark:bg-blue-900/20",
        PAID: "text-green-600 bg-green-50 dark:bg-green-900/20",
        COMPLETED: "text-purple-600 bg-purple-50 dark:bg-purple-900/20",
        CANCELED: "text-red-600 bg-red-50 dark:bg-red-900/20",
      };

      const statusLabels = {
        DRAFT: "Draft",
        PENDING: "Pending",
        SENT: "Terkirim",
        PAID: "Terbayar",
        COMPLETED: "Selesai",
        CANCELED: "Dibatalkan",
      };

      return (
        <span
          className={`px-2 py-1 rounded-full text-xs font-medium ${
            statusColors[value as keyof typeof statusColors] ||
            "text-gray-500 bg-gray-50"
          }`}
        >
          {statusLabels[value as keyof typeof statusLabels] || value}
        </span>
      );
    },
  },
  {
    header: "Status Pembayaran",
    accessor: "paymentStatus",
    cell: (info: { getValue: () => string }) => {
      const value = info.getValue();
      const statusColors = {
        UNPAID: "text-red-600 bg-red-50 dark:bg-red-900/20",
        PARTIALLY_PAID: "text-yellow-600 bg-yellow-50 dark:bg-yellow-900/20",
        PAID: "text-green-600 bg-green-50 dark:bg-green-900/20",
      };

      const statusLabels = {
        UNPAID: "Belum Bayar",
        PARTIALLY_PAID: "Bayar Sebagian",
        PAID: "Lunas",
      };

      return (
        <span
          className={`px-2 py-1 rounded-full text-xs font-medium ${
            statusColors[value as keyof typeof statusColors] ||
            "text-gray-500 bg-gray-50"
          }`}
        >
          {statusLabels[value as keyof typeof statusLabels] || value}
        </span>
      );
    },
  },
];

export default function InvoiceCancellationPage() {
  const data = useSharedData();
  const [invoices, setInvoices] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Update shared data untuk navigation
  React.useEffect(() => {
    data.setModule("sales");
    data.setSubModule("invoice-cancellation");
    data.setTitle("Pembatalan Invoice");
    data.setBreadcrumbs([
      { title: "Sales", href: "/sales" },
      { title: "Pembatalan Invoice", href: "/sales/invoice-cancellation" },
    ]);
  }, [data]);

  // Load invoices
  useEffect(() => {
    const loadInvoices = async () => {
      try {
        setIsLoading(true);
        const invoiceData = await getCancelableInvoices();
        setInvoices(invoiceData);
        data.setData(invoiceData);
      } catch (error) {
        console.error("Error loading invoices:", error);
        toast.error("Gagal memuat data invoice");
      } finally {
        setIsLoading(false);
      }
    };

    loadInvoices();
  }, [data]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-96">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gray-900 dark:border-white mx-auto"></div>
          <p className="mt-4 text-gray-600 dark:text-gray-400">
            Memuat data...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-gray-950 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
      <ManagementHeader
        headerTittle="Pembatalan Invoice"
        mainPageName="/sales/invoice-cancellation"
        allowedRoles={data.allowedRole}
        isAddHidden={true}
      />

      <ManagementContent
        sampleData={invoices}
        columns={columns}
        excludedAccessors={["notes", "customerId"]}
        dateAccessor="invoiceDate"
        emptyMessage="Tidak ada invoice yang dapat dibatalkan"
        linkPath="/sales/invoice-cancellation"
      />
    </div>
  );
}
