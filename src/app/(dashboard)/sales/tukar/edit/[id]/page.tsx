// app/sales/tukar/edit/[id]/page.tsx
"use client";
import { ManagementHeader } from "@/components/ui";
import React, { useState, useEffect } from "react";
import {
  Input,
  FormField,
  InputTextArea,
  ManagementForm,
  InputDate,
  Select,
} from "@/components/ui";
import {
  updateSwap,
  deleteSwap,
  getSwapById,
  getAvailableProducts,
  getInvoiceById,
  SwapData,
  SwapDetailData,
} from "@/lib/actions/swaps";
import { useRouter, useParams } from "next/navigation";
import { useSharedData } from "@/contexts/StaticData";
import { toast } from "sonner";
import { formatRupiah } from "@/utils/formatRupiah";
import { formatDate } from "@/utils/formatDate";
import {
  Trash2,
  Plus,
  CheckCircle,
  AlertCircle,
  Eye,
  Calculator,
} from "lucide-react";
import { useCurrentUser } from "@/hooks/useCurrentUser";

interface SwapFormData {
  swapDate: string;
  invoiceId: string;
  notes: string;
  deadline: string;
  oldItems: OldItemFormData[];
  replacementItems: ReplacementItemFormData[];
}

interface OldItemFormData {
  oldItemId: string;
  quantity: number;
  costPerItem: number;
}

interface ReplacementItemFormData {
  replacementItemId: string;
  quantity: number;
  pricePerItem: number;
}

interface SwapFormErrors {
  swapDate?: string;
  notes?: string;
  oldItems?: {
    [key: number]: {
      oldItemId?: string;
      quantity?: string;
    };
  };
  replacementItems?: {
    [key: number]: {
      replacementItemId?: string;
      quantity?: string;
    };
  };
  validation?: string;
}

interface Product {
  id: string;
  name: string;
  code: string;
  cost: number;
  sellingPrice: number | null;
  currentStock: number;
  category: {
    name: string;
  };
  tax: {
    id: string;
    nominal: string;
  } | null;
}

interface Invoice {
  id: string;
  code: string;
  dueDate?: Date | null;
  customer: {
    name: string;
  } | null;
  invoiceItems: Array<{
    id: string;
    quantity: number;
    price: number;
    products: {
      id: string;
      name: string;
      code: string;
      cost: number;
    };
  }>;
}

interface SwapDetail {
  id: string;
  oldItemId: string;
  replacementItemId: string;
  oldItemCogs: number;
  replacementItemCogs: number;
  quantity: number;
  oldItem: {
    id: string;
    name: string;
    code: string;
    cost: number;
  };
  replacementItem: {
    id: string;
    name: string;
    code: string;
    cost: number;
  };
}

export default function EditSwapPage() {
  const params = useParams();
  const id = params?.id as string;
  const data = useSharedData();
  const router = useRouter();
  const { user } = useCurrentUser();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [availableProducts, setAvailableProducts] = useState<Product[]>([]);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [originalSwapDetails, setOriginalSwapDetails] = useState<SwapDetail[]>(
    []
  );
  const [isViewMode, setIsViewMode] = useState(false);

  const [formData, setFormData] = useState<SwapFormData>({
    swapDate: "",
    invoiceId: "",
    notes: "",
    deadline: "",
    oldItems: [],
    replacementItems: [],
  });

  const [formErrors, setFormErrors] = useState<SwapFormErrors>({});

  // Get selling price (no tax calculation)
  const getSellingPrice = (product: Product): number => {
    return product.sellingPrice || product.cost;
  };

  // Calculate totals
  const calculateTotals = () => {
    const totalOldValue = formData.oldItems.reduce(
      (sum, item) => sum + item.costPerItem * item.quantity,
      0
    );

    const totalReplacementValue = formData.replacementItems.reduce(
      (sum, item) => sum + item.pricePerItem * item.quantity,
      0
    );

    const difference = totalReplacementValue - totalOldValue;
    const isValid = totalReplacementValue >= totalOldValue;

    return {
      totalOldValue,
      totalReplacementValue,
      difference,
      isValid,
    };
  };

  // Load initial data
  useEffect(() => {
    const loadData = async () => {
      try {
        const [swapData, products] = await Promise.all([
          getSwapById(id),
          getAvailableProducts(),
        ]);

        if (swapData) {
          // Convert swap details to new format
          const oldItems: OldItemFormData[] = [];
          const replacementItems: ReplacementItemFormData[] = [];

          // Group by old items and replacement items
          const oldItemsMap = new Map();
          const replacementItemsMap = new Map();

          swapData.swapDetails.forEach((detail: SwapDetail) => {
            // Old items
            const oldKey = detail.oldItemId;
            if (oldItemsMap.has(oldKey)) {
              oldItemsMap.get(oldKey).quantity += detail.quantity;
            } else {
              oldItemsMap.set(oldKey, {
                oldItemId: detail.oldItemId,
                quantity: detail.quantity,
                costPerItem: detail.oldItemCogs,
              });
            }

            // Replacement items
            const replacementKey = detail.replacementItemId;
            if (replacementItemsMap.has(replacementKey)) {
              replacementItemsMap.get(replacementKey).quantity +=
                detail.quantity;
            } else {
              replacementItemsMap.set(replacementKey, {
                replacementItemId: detail.replacementItemId,
                quantity: detail.quantity,
                pricePerItem: detail.replacementItemCogs,
              });
            }
          });

          setFormData({
            swapDate: new Date(swapData.swapDate).toISOString().split("T")[0],
            invoiceId: swapData.invoiceId,
            notes: swapData.notes || "",
            deadline: "", // Will be set from invoice data
            oldItems: Array.from(oldItemsMap.values()),
            replacementItems: Array.from(replacementItemsMap.values()),
          });

          setOriginalSwapDetails(swapData.swapDetails);
          setIsViewMode(swapData.status === "COMPLETED");

          // Load invoice details
          try {
            const invoice = await getInvoiceById(swapData.invoiceId);
            setSelectedInvoice(invoice);

            // Set deadline from invoice dueDate
            if (invoice.dueDate) {
              const deadlineDate = new Date(invoice.dueDate)
                .toISOString()
                .split("T")[0];
              setFormData(prev => ({ ...prev, deadline: deadlineDate }));
            }
          } catch (error) {
            console.error("Error loading invoice:", error);
          }
        }

        setAvailableProducts(products);
      } catch (error) {
        console.error("Error loading data:", error);
        toast.error("Gagal memuat data tukar guling");
        router.push(`/${data.module}/${data.subModule.toLowerCase()}`);
      } finally {
        setIsLoadingData(false);
      }
    };

    if (id) {
      loadData();
    }
  }, [id, router, data]);

  // Handle input changes
  const handleInputChange = (field: keyof SwapFormData, value: any) => {
    if (isViewMode) return;

    setFormData({ ...formData, [field]: value });

    if (formErrors[field as keyof SwapFormErrors]) {
      setFormErrors(prevErrors => ({ ...prevErrors, [field]: undefined }));
    }
  };

  // Add old item
  const addOldItem = () => {
    if (isViewMode) return;

    setFormData(prev => ({
      ...prev,
      oldItems: [
        ...prev.oldItems,
        { oldItemId: "", quantity: 1, costPerItem: 0 },
      ],
    }));
  };

  // Remove old item
  const removeOldItem = (index: number) => {
    if (isViewMode) return;

    setFormData(prev => ({
      ...prev,
      oldItems: prev.oldItems.filter((_, i) => i !== index),
    }));
  };

  // Handle old item changes
  const handleOldItemChange = (
    index: number,
    field: keyof OldItemFormData,
    value: any
  ) => {
    if (isViewMode) return;

    const newItems = [...formData.oldItems];
    newItems[index] = { ...newItems[index], [field]: value };

    // Update cost when item is selected
    if (field === "oldItemId" && value) {
      const selectedItem = selectedInvoice?.invoiceItems.find(
        item => item.products.id === value
      );
      if (selectedItem) {
        newItems[index].costPerItem = selectedItem.products.cost;
      }
    }

    setFormData(prev => ({ ...prev, oldItems: newItems }));
  };

  // Add replacement item
  const addReplacementItem = () => {
    if (isViewMode) return;

    setFormData(prev => ({
      ...prev,
      replacementItems: [
        ...prev.replacementItems,
        { replacementItemId: "", quantity: 1, pricePerItem: 0 },
      ],
    }));
  };

  // Remove replacement item
  const removeReplacementItem = (index: number) => {
    if (isViewMode) return;

    setFormData(prev => ({
      ...prev,
      replacementItems: prev.replacementItems.filter((_, i) => i !== index),
    }));
  };

  // Handle replacement item changes
  const handleReplacementItemChange = (
    index: number,
    field: keyof ReplacementItemFormData,
    value: any
  ) => {
    if (isViewMode) return;

    const newItems = [...formData.replacementItems];
    newItems[index] = { ...newItems[index], [field]: value };

    // Update price when item is selected
    if (field === "replacementItemId" && value) {
      const selectedProduct = availableProducts.find(
        product => product.id === value
      );
      if (selectedProduct) {
        const sellingPrice = getSellingPrice(selectedProduct);
        newItems[index].pricePerItem = sellingPrice;
      }
    }

    setFormData(prev => ({ ...prev, replacementItems: newItems }));
  };

  // Get already selected old item IDs (excluding current index)
  const getSelectedOldItemIds = (excludeIndex?: number): string[] => {
    return formData.oldItems
      .map((item, index) => (index !== excludeIndex ? item.oldItemId : null))
      .filter(id => id && id !== "") as string[];
  };

  // Get already selected replacement item IDs (excluding current index)
  const getSelectedReplacementItemIds = (excludeIndex?: number): string[] => {
    return formData.replacementItems
      .map((item, index) =>
        index !== excludeIndex ? item.replacementItemId : null
      )
      .filter(id => id && id !== "") as string[];
  };

  // Validate form
  const validateForm = (): boolean => {
    if (isViewMode) return true;

    const errors: SwapFormErrors = {};

    if (!formData.swapDate) {
      errors.swapDate = "Tanggal tukar guling harus diisi";
    }

    if (formData.oldItems.length === 0) {
      errors.validation = "Minimal harus ada 1 item lama";
    }

    if (formData.replacementItems.length === 0) {
      errors.validation = "Minimal harus ada 1 item pengganti";
    }

    // Validate quantities are greater than 0
    const hasInvalidOldQuantity = formData.oldItems.some(
      item => !item.oldItemId || item.quantity <= 0
    );
    const hasInvalidReplacementQuantity = formData.replacementItems.some(
      item => !item.replacementItemId || item.quantity <= 0
    );

    if (hasInvalidOldQuantity) {
      errors.validation =
        "Semua item lama harus dipilih dan quantity harus lebih dari 0";
    } else if (hasInvalidReplacementQuantity) {
      errors.validation =
        "Semua item pengganti harus dipilih dan quantity harus lebih dari 0";
    }

    const totals = calculateTotals();
    if (!totals.isValid) {
      errors.validation =
        "Total nilai item pengganti harus sama atau lebih besar dari item lama";
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (isViewMode || !validateForm()) {
      if (!isViewMode) {
        toast.error("Mohon perbaiki kesalahan pada form");
      }
      return;
    }

    setIsSubmitting(true);

    try {
      // Convert to swap details format
      const swapDetails: SwapDetailData[] = [];

      // Create pairs of old and replacement items
      const maxLength = Math.max(
        formData.oldItems.length,
        formData.replacementItems.length
      );

      for (let i = 0; i < maxLength; i++) {
        const oldItem = formData.oldItems[i];
        const replacementItem = formData.replacementItems[i];

        if (oldItem && replacementItem) {
          swapDetails.push({
            oldItemId: oldItem.oldItemId,
            replacementItemId: replacementItem.replacementItemId,
            oldItemCogs: oldItem.costPerItem,
            replacementItemCogs: replacementItem.pricePerItem,
            quantity: Math.min(oldItem.quantity, replacementItem.quantity),
          });
        }
      }

      const swapData: SwapData = {
        invoiceId: formData.invoiceId,
        swapDate: new Date(formData.swapDate),
        notes: formData.notes || "",
        createdBy: user?.id || "",
        swapDetails,
      };

      await updateSwap(id, swapData);
      toast.success("Tukar guling berhasil diperbarui.");
      router.push(`/${data.module}/${data.subModule.toLowerCase()}`);
    } catch (error: any) {
      console.error("Terjadi kesalahan saat memperbarui tukar guling:", error);
      const errorMessage =
        error.message || "Terjadi kesalahan yang tidak terduga.";
      toast.error(errorMessage);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle delete
  const handleDelete = async () => {
    if (isViewMode) return;

    if (!confirm("Apakah Anda yakin ingin menghapus tukar guling ini?")) {
      return;
    }

    setIsDeleting(true);

    try {
      await deleteSwap(id);
      toast.success("Tukar guling berhasil dihapus.");
      router.push(`/${data.module}/${data.subModule.toLowerCase()}`);
    } catch (error: any) {
      console.error("Terjadi kesalahan saat menghapus tukar guling:", error);
      const errorMessage =
        error.message || "Terjadi kesalahan yang tidak terduga.";
      toast.error(errorMessage);
    } finally {
      setIsDeleting(false);
    }
  };

  if (isLoadingData) {
    return (
      <div className="flex justify-center items-center p-8 bg-white dark:bg-gray-950 rounded-lg shadow-sm">
        <div className="text-gray-500 dark:text-gray-400">Memuat data...</div>
      </div>
    );
  }

  const totals = calculateTotals();

  return (
    <div className="bg-white dark:bg-gray-950 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 dark:text-gray-300">
      <ManagementHeader
        headerTittle={isViewMode ? "Detail Tukar Guling" : "Edit Tukar Guling"}
        mainPageName={`/${data.module}/${data.subModule.toLowerCase()}`}
        allowedRoles={data.allowedRole}
      />

      <ManagementForm
        subModuleName={data.subModule.toLowerCase()}
        moduleName={data.module}
        isSubmitting={isSubmitting}
        handleFormSubmit={handleSubmit}
        handleDelete={!isViewMode ? handleDelete : undefined}
      >
        {/* Basic Information */}
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white border-b border-gray-200 dark:border-gray-700 pb-2">
              Informasi Tukar Guling
            </h3>
            {isViewMode && (
              <div className="flex items-center gap-2 px-3 py-1 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-700 rounded-lg">
                <Eye className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <span className="text-sm text-blue-600 dark:text-blue-400 font-medium">
                  Mode Tampilan
                </span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <FormField label="Invoice" required>
              <div className="px-3 py-2 bg-gray-50 dark:bg-gray-700 rounded-lg text-sm">
                {selectedInvoice
                  ? `${selectedInvoice.code} - ${
                      selectedInvoice.customer?.name || "No customer"
                    }`
                  : "Loading..."}
              </div>
            </FormField>

            <FormField
              label="Tanggal Tukar Guling"
              errorMessage={formErrors.swapDate}
              required
            >
              {isViewMode ? (
                <div className="px-3 py-2 bg-gray-50 dark:bg-gray-700 rounded-lg text-sm">
                  {formatDate(new Date(formData.swapDate))}
                </div>
              ) : (
                <InputDate
                  value={formData.swapDate ? new Date(formData.swapDate) : null}
                  onChange={date => {
                    const dateString = date
                      ? date.toISOString().split("T")[0]
                      : "";
                    handleInputChange("swapDate", dateString);
                  }}
                  placeholder="Pilih tanggal"
                />
              )}
            </FormField>

            <FormField label="Deadline Invoice">
              {isViewMode ? (
                <div className="px-3 py-2 bg-gray-50 dark:bg-gray-700 rounded-lg text-sm">
                  {formData.deadline
                    ? formatDate(new Date(formData.deadline))
                    : "Bayar Langsung"}
                </div>
              ) : (
                <InputDate
                  value={formData.deadline ? new Date(formData.deadline) : null}
                  onChange={value =>
                    handleInputChange(
                      "deadline",
                      value ? value.toISOString().split("T")[0] : ""
                    )
                  }
                  showNullAsText="Bayar Langsung"
                  allowClearToNull={true}
                  isOptional={true}
                  showClearButton={true}
                  placeholder="Pilih deadline"
                />
              )}
            </FormField>
          </div>

          <FormField label="Catatan">
            {isViewMode ? (
              <div className="px-3 py-2 bg-gray-50 dark:bg-gray-700 rounded-lg text-sm min-h-[80px]">
                {formData.notes || "Tidak ada catatan"}
              </div>
            ) : (
              <InputTextArea
                name="notes"
                value={formData.notes}
                onChange={e => handleInputChange("notes", e.target.value)}
                placeholder="Catatan tambahan (opsional)"
                rows={3}
              />
            )}
          </FormField>
        </div>

        {/* Items Selection */}
        {selectedInvoice && (
          <div className="space-y-8">
            {/* Old Items Section */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white border-b border-gray-200 dark:border-gray-700 pb-2">
                  Item yang Ditukar (dari Invoice)
                </h3>
                {!isViewMode && (
                  <button
                    type="button"
                    onClick={addOldItem}
                    className="flex items-center gap-2 px-3 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 text-sm"
                  >
                    <Plus className="h-4 w-4" />
                    Tambah Item
                  </button>
                )}
              </div>

              {formData.oldItems.length === 0 ? (
                <div className="text-center py-8 text-gray-500 dark:text-gray-400 border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg">
                  Belum ada item yang dipilih
                </div>
              ) : (
                <div className="space-y-3">
                  {formData.oldItems.map((item, index) => {
                    const selectedItem = selectedInvoice.invoiceItems.find(
                      invoiceItem => invoiceItem.products.id === item.oldItemId
                    );

                    return (
                      <div
                        key={index}
                        className="grid grid-cols-1 md:grid-cols-5 gap-4 p-4 border border-gray-200 dark:border-gray-600 rounded-lg"
                      >
                        <div className="md:col-span-2">
                          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                            Item
                          </label>
                          {isViewMode ? (
                            <div className="px-3 py-2 bg-gray-50 dark:bg-gray-700 rounded-lg text-sm">
                              {selectedItem?.products.name ||
                                "Item tidak ditemukan"}
                            </div>
                          ) : (
                            <select
                              value={item.oldItemId}
                              onChange={e =>
                                handleOldItemChange(
                                  index,
                                  "oldItemId",
                                  e.target.value
                                )
                              }
                              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700"
                            >
                              <option value="">-- Pilih Item --</option>
                              {selectedInvoice.invoiceItems
                                .filter(invoiceItem => {
                                  const selectedIds =
                                    getSelectedOldItemIds(index);
                                  return !selectedIds.includes(
                                    invoiceItem.products.id
                                  );
                                })
                                .map(invoiceItem => (
                                  <option
                                    key={invoiceItem.id}
                                    value={invoiceItem.products.id}
                                  >
                                    {invoiceItem.products.name} (Stock:{" "}
                                    {invoiceItem.quantity})
                                  </option>
                                ))}
                            </select>
                          )}
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                            Quantity
                          </label>
                          {isViewMode ? (
                            <div className="px-3 py-2 bg-gray-50 dark:bg-gray-700 rounded-lg text-sm">
                              {item.quantity}
                            </div>
                          ) : (
                            <Input
                              name="qty"
                              type="number"
                              min="0"
                              max={selectedItem?.quantity || 999}
                              value={item.quantity.toString()}
                              onChange={e =>
                                handleOldItemChange(
                                  index,
                                  "quantity",
                                  parseInt(e.target.value) || 0
                                )
                              }
                              className="w-full"
                            />
                          )}
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                            Total HPP
                          </label>
                          <div className="px-3 py-2 bg-gray-50 dark:bg-gray-700 rounded-lg text-sm">
                            {formatRupiah(item.costPerItem * item.quantity)}
                          </div>
                        </div>

                        <div className="flex items-end">
                          {!isViewMode && (
                            <button
                              type="button"
                              onClick={() => removeOldItem(index)}
                              className="p-2 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Replacement Items Section */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white border-b border-gray-200 dark:border-gray-700 pb-2">
                  Item Pengganti
                </h3>
                {!isViewMode && (
                  <button
                    type="button"
                    onClick={addReplacementItem}
                    className="flex items-center gap-2 px-3 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 text-sm"
                  >
                    <Plus className="h-4 w-4" />
                    Tambah Item
                  </button>
                )}
              </div>

              {formData.replacementItems.length === 0 ? (
                <div className="text-center py-8 text-gray-500 dark:text-gray-400 border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg">
                  Belum ada item pengganti yang dipilih
                </div>
              ) : (
                <div className="space-y-3">
                  {formData.replacementItems.map((item, index) => {
                    const selectedProduct = availableProducts.find(
                      product => product.id === item.replacementItemId
                    );

                    return (
                      <div
                        key={index}
                        className="grid grid-cols-1 md:grid-cols-5 gap-4 p-4 border border-gray-200 dark:border-gray-600 rounded-lg"
                      >
                        <div className="md:col-span-2">
                          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                            Item
                          </label>
                          {isViewMode ? (
                            <div className="px-3 py-2 bg-gray-50 dark:bg-gray-700 rounded-lg text-sm">
                              {selectedProduct?.name || "Item tidak ditemukan"}
                            </div>
                          ) : (
                            <select
                              value={item.replacementItemId}
                              onChange={e =>
                                handleReplacementItemChange(
                                  index,
                                  "replacementItemId",
                                  e.target.value
                                )
                              }
                              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700"
                            >
                              <option value="">-- Pilih Item --</option>
                              {availableProducts
                                .filter(product => {
                                  const hasStock = product.currentStock > 0;
                                  const selectedIds =
                                    getSelectedReplacementItemIds(index);
                                  const notAlreadySelected =
                                    !selectedIds.includes(product.id);
                                  return hasStock && notAlreadySelected;
                                })
                                .map(product => (
                                  <option key={product.id} value={product.id}>
                                    {product.name} (Stock:{" "}
                                    {product.currentStock})
                                  </option>
                                ))}
                            </select>
                          )}
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                            Quantity
                          </label>
                          {isViewMode ? (
                            <div className="px-3 py-2 bg-gray-50 dark:bg-gray-700 rounded-lg text-sm">
                              {item.quantity}
                            </div>
                          ) : (
                            <Input
                              name="stok"
                              type="number"
                              min="0"
                              max={selectedProduct?.currentStock || 999}
                              value={item.quantity.toString()}
                              onChange={e =>
                                handleReplacementItemChange(
                                  index,
                                  "quantity",
                                  parseInt(e.target.value) || 0
                                )
                              }
                              className="w-full"
                            />
                          )}
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                            Total Harga Jual
                          </label>
                          <div className="px-3 py-2 bg-gray-50 dark:bg-gray-700 rounded-lg text-sm">
                            {formatRupiah(item.pricePerItem * item.quantity)}
                          </div>
                        </div>

                        <div className="flex items-end">
                          {!isViewMode && (
                            <button
                              type="button"
                              onClick={() => removeReplacementItem(index)}
                              className="p-2 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Calculation Summary */}
            {(formData.oldItems.length > 0 ||
              formData.replacementItems.length > 0) && (
              <div className="p-6 bg-gray-50 dark:bg-gray-800 rounded-lg">
                <div className="flex items-center gap-2 mb-4">
                  <Calculator className="h-5 w-5 text-blue-500" />
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                    Ringkasan Kalkulasi
                  </h3>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="text-center">
                    <div className="text-sm text-gray-600 dark:text-gray-400 mb-1">
                      Total Nilai Item Lama
                    </div>
                    <div className="text-xl font-bold text-red-600">
                      {formatRupiah(totals.totalOldValue)}
                    </div>
                  </div>

                  <div className="text-center">
                    <div className="text-sm text-gray-600 dark:text-gray-400 mb-1">
                      Total Nilai Item Pengganti
                    </div>
                    <div className="text-xl font-bold text-green-600">
                      {formatRupiah(totals.totalReplacementValue)}
                    </div>
                  </div>

                  <div className="text-center">
                    <div className="text-sm text-gray-600 dark:text-gray-400 mb-1">
                      Selisih
                    </div>
                    <div
                      className={`text-xl font-bold ${
                        totals.difference >= 0
                          ? "text-green-600"
                          : "text-red-600"
                      }`}
                    >
                      {totals.difference >= 0 ? "+" : ""}
                      {formatRupiah(totals.difference)}
                    </div>
                  </div>
                </div>

                <div className="mt-4 text-center">
                  {totals.isValid ? (
                    <div className="flex items-center justify-center gap-2 text-green-600">
                      <CheckCircle className="h-5 w-5" />
                      <span className="font-medium">
                        Tukar guling valid - dapat diproses
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-center justify-center gap-2 text-red-600">
                      <AlertCircle className="h-5 w-5" />
                      <span className="font-medium">
                        Nilai item pengganti harus lebih besar atau sama
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Validation Error */}
            {formErrors.validation && (
              <div className="p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-700 rounded-lg">
                <div className="flex items-center gap-2 text-red-600 dark:text-red-400">
                  <AlertCircle className="h-5 w-5" />
                  <span className="font-medium">{formErrors.validation}</span>
                </div>
              </div>
            )}
          </div>
        )}
      </ManagementForm>
    </div>
  );
}
