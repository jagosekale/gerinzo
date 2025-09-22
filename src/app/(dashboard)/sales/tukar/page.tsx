// app/sales/tukar/page.tsx
"use client"; // This component MUST be a Client Component

import { ManagementHeader, ManagementContent } from "@/components/ui";
import { useSharedData } from "@/contexts/StaticData";
import React from "react"; // Essential for JSX
import { formatDate } from "@/utils/formatDate";
import { Button } from "@/components/ui";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { useRouter } from "next/navigation";

const columns = [
  {
    header: "Kode Tukar Guling",
    accessor: "code",
    render: (value: string) => value || "-",
  },
  {
    header: "Tanggal",
    accessor: "swapDate",
    render: (value: Date) => formatDate(value),
  },
  {
    header: "Invoice",
    accessor: "invoice",
    cell: (info: { getValue: () => any }) => {
      const invoice = info.getValue();
      return invoice?.code || "-";
    },
  },
  {
    header: "Customer",
    accessor: "invoice",
    cell: (info: { getValue: () => any }) => {
      const invoice = info.getValue();
      return invoice?.customer?.name || "-";
    },
  },
  {
    header: "Deadline",
    accessor: "invoice",
    cell: (info: { getValue: () => any }) => {
      const invoice = info.getValue();
      return invoice?.dueDate
        ? formatDate(new Date(invoice.dueDate))
        : "Bayar Langsung";
    },
  },
  {
    header: "Item Ditukar",
    accessor: "swapDetails",
    cell: (info: { getValue: () => any[] }) => {
      const details = info.getValue();
      if (!details || details.length === 0) return "0";
      return details.length.toString();
    },
  },
  {
    header: "Selisih",
    accessor: "difference",
    cell: (info: { getValue: () => number }) => {
      const difference = info.getValue() || 0;
      const isPositive = difference >= 0;
      const color = isPositive ? "text-green-600" : "text-red-600";
      const symbol = isPositive ? "+" : "";
      return (
        <span className={color}>
          {symbol}Rp {Math.abs(difference).toLocaleString()}
        </span>
      );
    },
  },
  // {
  //   header: "Total Nilai COGS",
  //   accessor: "swapDetails",
  //   cell: (info: { getValue: () => any[] }) => {
  //     const details = info.getValue();
  //     if (!details || details.length === 0) return "Rp 0";
  //     const totalValue = details.reduce(
  //       (sum, detail) => sum + detail.replacementItemCogs * detail.quantity,
  //       0
  //     );
  //     return `Rp ${totalValue.toLocaleString()}`;
  //   },
  // },
];

const excludedAccessors = ["swapDate", "invoice", "swapDetails", "difference"];

export default function TukarGulingPage() {
  const data = useSharedData();
  const { user } = useCurrentUser();
  const router = useRouter();

  // Check if user has permission to add new swap
  const allowedRoles = ["OWNER", "ADMIN"];
  const canAddSwap = user && allowedRoles.includes(user.role || "");

  return (
    <div className="bg-white dark:bg-gray-950 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
      <div className="flex items-center justify-between px-4 py-3 md:px-6 md:py-3 border-b border-gray-200 dark:border-gray-700">
        <h3 className="text-xl md:text-3xl font-semibold text-gray-900 dark:text-white">
          Daftar Tukar Guling
        </h3>
        <div className="flex space-x-2">
          <Button
            size="medium"
            variant="primary"
            className="text-xs md:text-sm bg-blue-500"
            onClick={() => router.push("/sales/tukar")}
          >
            Daftar
          </Button>
          {canAddSwap && (
            <Button
              size="medium"
              variant="secondary"
              className="text-xs md:text-sm"
              onClick={() => router.push("/sales/tukar/create")}
            >
              Tambah Tukar Guling
            </Button>
          )}
        </div>
      </div>

      <ManagementContent
        sampleData={data.data || []}
        columns={columns}
        excludedAccessors={excludedAccessors}
        dateAccessor="swapDate"
        emptyMessage="Belum ada data tukar guling"
        linkPath="/sales/tukar"
      />
    </div>
  );
}
