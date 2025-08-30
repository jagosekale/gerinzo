"use client";
import React, { useMemo, useState, useEffect } from "react";
import {
  CombinedSearchInput,
  DataRangePicker,
  DataTable,
} from "@/components/ui";
import { formatDate } from "@/utils/formatDate";

// Interface Column tidak perlu diubah
interface Column {
  header: string;
  accessor: string;
  // Menambahkan properti 'cell' agar dikenali
  cell?: (info: { getValue: () => any }) => React.ReactNode;
  render?: (value: any, row: any) => React.ReactNode;
}

interface ManagementContentProps<T extends Record<string, any>> {
  sampleData: T[];
  columns: Column[];
  excludedAccessors: string[];
  dateAccessor?: keyof T; // Use a key of T for date filtering (optional)
  emptyMessage?: string | "Tidak ada data ditemukan";
  linkPath: string; // Dynamic link path for editing the row
  onFilteredDataChange?: (filteredData: T[]) => void; // New prop to expose filtered data
  disableRowLinks?: boolean; // New prop to disable row linking
  statusMapping?: Record<string, string>; // Status mapping untuk search functionality
}

const ManagementContent = <T extends Record<string, any>>({
  sampleData,
  columns,
  excludedAccessors,
  dateAccessor = "createdAt", // Default date accessor
  emptyMessage = "No data found",
  linkPath,
  onFilteredDataChange, // New prop
  disableRowLinks = false, // New prop with default value
  statusMapping, // Status mapping prop
}: ManagementContentProps<T>) => {
  const initialDateRange = useMemo(() => {
    return {
      startDate: new Date(2025, 0, 1), // Start date: January 1, 2025
      endDate: new Date(), // Current date
    };
  }, []);

  // const enhancedColumns = useMemo(() => {
  //   return columns.map(column => {
  //     // 1. Jika kolom punya properti 'cell' (seperti kolom harga)
  //     // Ganti blok if yang lama dengan ini
  //     if (column.cell && typeof column.cell === "function") {
  //       // 1. Simpan fungsi 'cell' yang sudah divalidasi ke dalam konstanta baru
  //       const cellFn = column.cell;

  //       return {
  //         ...column,
  //         render: (value: any) => {
  //           // 2. Panggil konstanta tersebut. Sekarang TypeScript yakin ini adalah fungsi.
  //           return cellFn({ getValue: () => value });
  //         },
  //       };
  //     }
  //     return column;
  //   });
  // }, [columns, dateAccessor]);

  const enhancedColumns = useMemo(() => {
    return columns.map(column => {
      // Jika Anda tetap ingin mengkonversi 'cell' ke 'render' secara universal
      if (column.cell && typeof column.cell === "function") {
        const cellFn = column.cell;
        return {
          ...column,
          render: (value: any, row: any) => cellFn({ getValue: () => value }), // Pastikan 'row' juga diteruskan jika cellFn memerlukan
        };
      }
      return column; // Kembalikan kolom apa adanya, karena 'render' sudah ada di definisi kolom
    });
  }, [columns]);

  const [startDate, setStartDate] = useState(initialDateRange.startDate);
  const [endDate, setEndDate] = useState(initialDateRange.endDate);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchOption, setSearchOption] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const path = linkPath.toLowerCase();

  const handleDateChange = (dates: { startDate: Date; endDate: Date }) => {
    setStartDate(dates.startDate);

    // Adding one day to the selected endDate
    const adjustedEndDate = new Date(dates.endDate);
    adjustedEndDate.setDate(adjustedEndDate.getDate() + 1);

    setEndDate(adjustedEndDate);
  };

  const handleSearch = (query: string, option: string) => {
    setSearchQuery(query);
    setSearchOption(option);
  };

  const handlePageSizeChange = (newPageSize: number) => {
    setPageSize(newPageSize);
    setCurrentPage(1); // Reset to the first page on page size change
  };

  const filteredData = useMemo(() => {
    return sampleData.filter(item => {
      // Date filtering (only if dateAccessor exists in the data)
      let isWithinDateRange = true;
      if (dateAccessor && item[dateAccessor]) {
        const itemDate = new Date(item[dateAccessor]);
        isWithinDateRange = itemDate >= startDate && itemDate <= endDate;
      }

      // Search filtering with status mapping support
      const searchMatch =
        !searchQuery ||
        (searchOption === "all"
          ? Object.entries(item).some(([key, value]) => {
              const stringValue = String(value).toLowerCase();
              const lowerSearchQuery = searchQuery.toLowerCase();

              // Direct match
              if (stringValue.includes(lowerSearchQuery)) {
                return true;
              }

              // Status mapping search (if statusMapping is provided)
              if (statusMapping && key === "status") {
                for (const [indonesian, english] of Object.entries(
                  statusMapping
                )) {
                  // If user searches Indonesian and data contains English
                  if (
                    indonesian.toLowerCase().includes(lowerSearchQuery) &&
                    stringValue.includes(english.toLowerCase())
                  ) {
                    console.log(
                      "DEBUG - Status mapping match found:",
                      indonesian,
                      "->",
                      english
                    );
                    return true;
                  }
                  // If user searches English and data contains English
                  if (
                    english.toLowerCase().includes(lowerSearchQuery) &&
                    stringValue.includes(english.toLowerCase())
                  ) {
                    return true;
                  }
                }
              }

              return false;
            })
          : (() => {
              const fieldValue = item[searchOption]?.toString().toLowerCase();
              const lowerSearchQuery = searchQuery.toLowerCase();

              // Direct match
              if (fieldValue?.includes(lowerSearchQuery)) {
                return true;
              }

              // Status mapping search for specific field
              if (statusMapping && searchOption === "status" && fieldValue) {
                for (const [indonesian, english] of Object.entries(
                  statusMapping
                )) {
                  if (
                    indonesian.toLowerCase().includes(lowerSearchQuery) &&
                    fieldValue.includes(english.toLowerCase())
                  ) {
                    console.log(
                      "DEBUG - Specific field status mapping match:",
                      indonesian,
                      "->",
                      english
                    );
                    return true;
                  }
                  if (
                    english.toLowerCase().includes(lowerSearchQuery) &&
                    fieldValue.includes(english.toLowerCase())
                  ) {
                    return true;
                  }
                }
              }

              return false;
            })());

      return isWithinDateRange && searchMatch;
    });
  }, [
    sampleData,
    searchQuery,
    searchOption,
    startDate,
    endDate,
    dateAccessor,
    statusMapping,
  ]);

  // Use useEffect to call the callback after render
  useEffect(() => {
    if (onFilteredDataChange) {
      onFilteredDataChange(filteredData);
    }
  }, [filteredData, onFilteredDataChange]);

  const paginatedData = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;
    return filteredData.slice(startIndex, startIndex + pageSize);
  }, [filteredData, currentPage, pageSize]);

  const columnFilterFunction = (accessor: string) => {
    return !excludedAccessors.includes(accessor);
  };

  const defaultLinkPath = (row: T) => {
    return `${path}/edit/${row.id}`;
  };

  return (
    <div className="p-3 md:p-4">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-4">
        <div className="w-full md:w-auto">
          <DataRangePicker
            startDate={startDate}
            endDate={endDate}
            onDatesChange={handleDateChange}
          />
        </div>
        <CombinedSearchInput
          columns={enhancedColumns}
          value={searchQuery}
          onChange={handleSearch}
          placeholder="Cari..."
          filterColumnAccessor={columnFilterFunction}
        />
      </div>
      <DataTable
        currentPage={currentPage}
        columns={enhancedColumns}
        data={paginatedData}
        emptyMessage={emptyMessage}
        enableFiltering={false}
        pageSize={pageSize}
        linkPath={disableRowLinks ? undefined : defaultLinkPath}
        onPageChange={setCurrentPage}
        onPageSizeChange={handlePageSizeChange}
        totalPages={Math.ceil(filteredData.length / pageSize)}
        totalItems={filteredData.length}
        statusMapping={statusMapping}
      />
    </div>
  );
};

export default ManagementContent;
