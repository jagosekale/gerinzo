// app/management/kustomer/edit/[id]/page.tsx
"use client";
import { ManagementHeader } from "@/components/ui";
import React, { useState, useEffect } from "react";
import {
  Input,
  FormField,
  InputTextArea,
  ManagementForm,
} from "@/components/ui";
import {
  updateCustomer,
  getCustomerById,
  deleteCustomer,
} from "@/lib/actions/customers";
import { useRouter, useParams } from "next/navigation";
import { useSharedData } from "@/contexts/StaticData";
import { toast } from "sonner";
import { useCurrentUser } from "@/hooks/useCurrentUser";

interface CustomerFormData {
  code: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  latitude: string;
  longitude: string;
  creditLimit: string;
  isActive: boolean;
}

interface CustomerFormErrors {
  code?: string;
  name?: string;
  email?: string;
  phone?: string;
  address?: string;
  city?: string;
  latitude?: string;
  longitude?: string;
  creditLimit?: string;
}

export default function EditCustomerPage() {
  const data = useSharedData();
  const router = useRouter();
  const params = useParams();
  const { user } = useCurrentUser();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [errorLoadingData, setErrorLoadingData] = useState<string | null>(null);

  const [formData, setFormData] = useState<CustomerFormData>({
    code: "",
    name: "",
    email: "",
    phone: "",
    address: "",
    city: "",
    latitude: "",
    longitude: "",
    creditLimit: "0",
    isActive: true,
  });

  const [formErrors, setFormErrors] = useState<CustomerFormErrors>({});

  // Check if user has permission
  const hasPermission =
    user && user.role && data?.allowedRole?.includes(user.role);

  useEffect(() => {
    const fetchCustomerData = async () => {
      if (!params.id || typeof params.id !== "string") {
        setErrorLoadingData("Invalid customer ID");
        setIsLoadingData(false);
        return;
      }

      try {
        setIsLoadingData(true);
        setErrorLoadingData(null);

        const customer = await getCustomerById(params.id);

        if (!customer) {
          setErrorLoadingData("Customer tidak ditemukan");
          return;
        }

        setFormData({
          code: customer.code,
          name: customer.name,
          email: customer.email || "",
          phone: customer.phone || "",
          address: customer.address,
          city: customer.city,
          latitude: customer.latitude?.toString() || "",
          longitude: customer.longitude?.toString() || "",
          creditLimit: customer.creditLimit.toString(),
          isActive: customer.isActive,
        });
      } catch (error) {
        console.error("Error fetching customer:", error);
        setErrorLoadingData(
          error instanceof Error
            ? error.message
            : "Failed to fetch customer data"
        );
      } finally {
        setIsLoadingData(false);
      }
    };

    fetchCustomerData();
  }, [params.id]);

  if (!hasPermission) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-red-500">
          Anda tidak memiliki akses ke halaman ini.
        </p>
      </div>
    );
  }

  if (isLoadingData) {
    return (
      <div className="flex items-center justify-center h-64">
        <p>Loading...</p>
      </div>
    );
  }

  if (errorLoadingData) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-red-500">Error: {errorLoadingData}</p>
      </div>
    );
  }

  const validateForm = (): boolean => {
    const errors: CustomerFormErrors = {};

    if (!formData.code.trim()) {
      errors.code = "Kode customer harus diisi";
    }

    if (!formData.name.trim()) {
      errors.name = "Nama customer harus diisi";
    }

    if (!formData.address.trim()) {
      errors.address = "Alamat harus diisi";
    }

    if (!formData.city.trim()) {
      errors.city = "Kota harus diisi";
    }

    if (formData.email && !/\S+@\S+\.\S+/.test(formData.email)) {
      errors.email = "Format email tidak valid";
    }

    if (formData.latitude && isNaN(Number(formData.latitude))) {
      errors.latitude = "Latitude harus berupa angka";
    }

    if (formData.longitude && isNaN(Number(formData.longitude))) {
      errors.longitude = "Longitude harus berupa angka";
    }

    if (
      isNaN(Number(formData.creditLimit)) ||
      Number(formData.creditLimit) < 0
    ) {
      errors.creditLimit = "Limit kredit harus berupa angka positif";
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      toast.error("Mohon periksa kembali data yang diisi");
      return;
    }

    if (!params.id || typeof params.id !== "string") {
      toast.error("Invalid customer ID");
      return;
    }

    setIsSubmitting(true);

    try {
      const customerData = {
        code: formData.code,
        name: formData.name,
        email: formData.email || undefined,
        phone: formData.phone || undefined,
        address: formData.address,
        city: formData.city,
        latitude: formData.latitude ? Number(formData.latitude) : undefined,
        longitude: formData.longitude ? Number(formData.longitude) : undefined,
        creditLimit: Number(formData.creditLimit),
        isActive: formData.isActive,
      };

      const result = await updateCustomer(params.id, customerData);

      if (result.success) {
        toast.success("Customer berhasil diperbarui");
        router.push("/management/kustomer");
      } else {
        toast.error(result.error || "Gagal memperbarui customer");
      }
    } catch (error) {
      console.error("Error updating customer:", error);
      toast.error("Terjadi kesalahan saat memperbarui customer");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm("Apakah Anda yakin ingin menghapus customer ini?")) {
      return;
    }

    if (!params.id || typeof params.id !== "string") {
      toast.error("Invalid customer ID");
      return;
    }

    setIsDeleting(true);

    try {
      const result = await deleteCustomer(params.id);

      if (result.success) {
        toast.success("Customer berhasil dihapus");
        router.push("/management/kustomer");
      } else {
        toast.error(result.error || "Gagal menghapus customer");
      }
    } catch (error) {
      console.error("Error deleting customer:", error);
      toast.error("Terjadi kesalahan saat menghapus customer");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleInputChange = (
    field: keyof CustomerFormData,
    value: string | boolean
  ) => {
    setFormData(prev => ({
      ...prev,
      [field]: value,
    }));

    // Clear error when user starts typing
    if (formErrors[field as keyof CustomerFormErrors]) {
      setFormErrors(prev => ({
        ...prev,
        [field]: undefined,
      }));
    }
  };

  return (
    <div>
      <ManagementHeader
        allowedRoles={["OWNER", "ADMIN"]}
        mainPageName="/management/kustomer"
        headerTittle="Edit Kustomer"
      />

      <ManagementForm
        subModuleName="kustomer"
        moduleName="management"
        isSubmitting={isSubmitting}
        handleFormSubmit={handleFormSubmit}
        handleDelete={handleDelete}
        hideDeleteButton={false}
        disableSubmit={isSubmitting || isDeleting}
      >
        {/* Kode Customer */}
        <FormField
          label="Kode Customer"
          required
          errorMessage={formErrors.code}
        >
          <Input
            type="text"
            name="code"
            value={formData.code}
            onChange={e => handleInputChange("code", e.target.value)}
            placeholder="Kode customer"
            disabled={isSubmitting}
            className={formErrors.code ? "border-red-500" : ""}
          />
        </FormField>

        {/* Nama Customer */}
        <FormField
          label="Nama Customer"
          required
          errorMessage={formErrors.name}
        >
          <Input
            type="text"
            name="name"
            value={formData.name}
            onChange={e => handleInputChange("name", e.target.value)}
            placeholder="Nama customer"
            disabled={isSubmitting}
            className={formErrors.name ? "border-red-500" : ""}
          />
        </FormField>

        {/* Email */}
        <FormField label="Email" errorMessage={formErrors.email}>
          <Input
            type="email"
            name="email"
            value={formData.email}
            onChange={e => handleInputChange("email", e.target.value)}
            placeholder="email@example.com"
            disabled={isSubmitting}
            className={formErrors.email ? "border-red-500" : ""}
          />
        </FormField>

        {/* Telepon */}
        <FormField label="Telepon" errorMessage={formErrors.phone}>
          <Input
            type="tel"
            name="phone"
            value={formData.phone}
            onChange={e => handleInputChange("phone", e.target.value)}
            placeholder="08xxxxxxxxxx"
            disabled={isSubmitting}
            className={formErrors.phone ? "border-red-500" : ""}
          />
        </FormField>

        {/* Alamat */}
        <FormField label="Alamat" required errorMessage={formErrors.address}>
          <InputTextArea
            name="address"
            value={formData.address}
            onChange={e => handleInputChange("address", e.target.value)}
            placeholder="Alamat lengkap customer"
            disabled={isSubmitting}
            className={formErrors.address ? "border-red-500" : ""}
            rows={3}
          />
        </FormField>

        {/* Kota */}
        <FormField label="Kota" required errorMessage={formErrors.city}>
          <Input
            type="text"
            name="city"
            value={formData.city}
            onChange={e => handleInputChange("city", e.target.value)}
            placeholder="Nama kota"
            disabled={isSubmitting}
            className={formErrors.city ? "border-red-500" : ""}
          />
        </FormField>

        {/* Koordinat */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField label="Latitude" errorMessage={formErrors.latitude}>
            <Input
              type="number"
              name="latitude"
              step="any"
              value={formData.latitude}
              onChange={e => handleInputChange("latitude", e.target.value)}
              placeholder="-6.2088"
              disabled={isSubmitting}
              className={formErrors.latitude ? "border-red-500" : ""}
            />
          </FormField>

          <FormField label="Longitude" errorMessage={formErrors.longitude}>
            <Input
              type="number"
              name="longitude"
              step="any"
              value={formData.longitude}
              onChange={e => handleInputChange("longitude", e.target.value)}
              placeholder="106.8456"
              disabled={isSubmitting}
              className={formErrors.longitude ? "border-red-500" : ""}
            />
          </FormField>
        </div>

        {/* Limit Kredit */}
        <FormField
          label="Limit Kredit"
          required
          errorMessage={formErrors.creditLimit}
        >
          <Input
            type="number"
            name="creditLimit"
            min="0"
            value={formData.creditLimit}
            onChange={e => handleInputChange("creditLimit", e.target.value)}
            placeholder="0"
            disabled={isSubmitting}
            className={formErrors.creditLimit ? "border-red-500" : ""}
          />
        </FormField>

        {/* Status Aktif */}
        <FormField label="Status">
          <div className="flex items-center space-x-2">
            <input
              type="checkbox"
              id="isActive"
              checked={formData.isActive}
              onChange={e => handleInputChange("isActive", e.target.checked)}
              disabled={isSubmitting}
              className="h-4 w-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
            />
            <label htmlFor="isActive" className="text-sm text-gray-700">
              Customer Aktif
            </label>
          </div>
        </FormField>
      </ManagementForm>
    </div>
  );
}
