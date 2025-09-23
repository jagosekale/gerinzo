"use server";

import db from "@/lib/db";
import { revalidatePath } from "next/cache";

export async function createFieldVisit({
  salesId,
  customerId,
  storeId, // Deprecated - kept for compatibility but ignored
  storeName,
  storeAddress,
  storePhone,
  storeCity,
  visitPurpose,
  notes,
  latitude,
  longitude,
  photos,
}: {
  salesId: string;
  customerId?: string;
  storeId?: string; // Deprecated - kept for compatibility
  storeName?: string;
  storeAddress?: string;
  storePhone?: string;
  storeCity?: string;
  visitPurpose: string;
  notes?: string;
  latitude: number;
  longitude: number;
  photos?: string[];
}) {
  try {
    // Validate required fields
    if (
      !salesId ||
      (!customerId && !storeName) ||
      !visitPurpose ||
      !latitude ||
      !longitude
    ) {
      return {
        success: false,
        error: "Missing required fields",
      };
    }

    // Additional validation for new customers
    if (!customerId && storeName) {
      if (!storeAddress || !storePhone || !storeCity) {
        return {
          success: false,
          error: "Nama, alamat, nomor telepon, dan kota wajib diisi untuk toko baru",
        };
      }
    }

    let finalCustomerId: string = customerId || "";

    // If storeName is provided instead of customerId, create new customer
    if (!customerId && storeName) {
      // Create new customer (treated as "toko")
      const newCustomer = await db.customers.create({
        data: {
          name: storeName,
          address: storeAddress?.trim() || `Alamat belum diverifikasi (${new Date().toLocaleDateString()})`,
          phone: storePhone?.trim() || null,
          city: storeCity?.trim() || "Kota belum diverifikasi", // Use provided city
          code: `CUST-${Date.now()}`, // Generate temporary code
          latitude: latitude,
          longitude: longitude,
        },
      });
      finalCustomerId = newCustomer.id;
    }

    // Create field visit
    const fieldVisit = await db.fieldVisit.create({
      data: {
        salesId: salesId,
        customerId: finalCustomerId,
        storeId: null, // No longer using stores table
        visitPurpose: visitPurpose,
        notes: notes || null,
        latitude: latitude,
        longitude: longitude,
        photos: photos || [],
        checkInTime: new Date(),
        visitDate: new Date(),
      },
      include: {
        sales: true,
        customer: true,
      },
    });

    revalidatePath("/field-visits");
    revalidatePath("/sales-field");

    return {
      success: true,
      data: fieldVisit,
      message:
        !customerId && storeName
          ? "Check-in berhasil disimpan! Toko baru telah ditambahkan ke database."
          : "Check-in berhasil disimpan ke database!",
    };
  } catch (error) {
    console.error("Error creating field visit:", error);
    return {
      success: false,
      error: "Internal server error",
    };
  }
}

export async function getFieldVisits({
  salesId,
}: {
  salesId?: string;
} = {}) {
  try {
    const fieldVisits = await db.fieldVisit.findMany({
      where: salesId ? { salesId } : {},
      include: {
        sales: true,
        customer: {
          select: {
            id: true,
            name: true,
            address: true,
            city: true,
          }
        }, // Include customer with city info
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return {
      success: true,
      data: fieldVisits,
    };
  } catch (error) {
    console.error("Error fetching field visits:", error);
    return {
      success: false,
      error: "Internal server error",
      data: [],
    };
  }
}

export async function getAllFieldVisits() {
  try {
    const fieldVisits = await db.fieldVisit.findMany({
      include: {
        sales: {
          select: {
            name: true,
            email: true,
          },
        },
        customer: {
          select: {
            id: true,
            name: true,
            address: true,
            city: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return {
      success: true,
      data: fieldVisits,
    };
  } catch (error) {
    console.error("Error fetching all field visits:", error);
    return {
      success: false,
      error: "Internal server error",
      data: [],
    };
  }
}

export async function deleteFieldVisit(visitId: string) {
  try {
    // Get visit first to get photos for deletion
    const visit = await db.fieldVisit.findUnique({
      where: { id: visitId },
      select: { photos: true },
    });

    if (!visit) {
      return {
        success: false,
        error: "Visit not found",
      };
    }

    // Delete the visit from database
    await db.fieldVisit.delete({
      where: { id: visitId },
    });

    // Delete photos from filesystem if they exist
    if (visit.photos && visit.photos.length > 0) {
      const fs = require("fs").promises;
      const path = require("path");

      for (const photoUrl of visit.photos) {
        try {
          // Extract filename from URL (assuming photos are stored in /uploads/)
          const filename = photoUrl.split("/").pop();
          if (filename) {
            const filePath = path.join(
              process.cwd(),
              "public",
              "uploads",
              filename
            );
            await fs.unlink(filePath);
          }
        } catch (fileError) {
          console.warn(`Failed to delete photo file: ${photoUrl}`, fileError);
          // Continue with deletion even if file removal fails
        }
      }
    }

    revalidatePath("/management/field-visits");
    revalidatePath("/sales-field");

    return {
      success: true,
      message: "Visit and photos deleted successfully",
    };
  } catch (error) {
    console.error("Error deleting field visit:", error);
    return {
      success: false,
      error: "Failed to delete visit",
    };
  }
}

export async function deleteAllFieldVisits() {
  try {
    // Get all visits to get photos for deletion
    const visits = await db.fieldVisit.findMany({
      select: { photos: true },
    });

    // Delete all visits from database
    await db.fieldVisit.deleteMany({});

    // Delete all photos from filesystem
    const fs = require("fs").promises;
    const path = require("path");

    for (const visit of visits) {
      if (visit.photos && visit.photos.length > 0) {
        for (const photoUrl of visit.photos) {
          try {
            const filename = photoUrl.split("/").pop();
            if (filename) {
              const filePath = path.join(
                process.cwd(),
                "public",
                "uploads",
                filename
              );
              await fs.unlink(filePath);
            }
          } catch (fileError) {
            console.warn(`Failed to delete photo file: ${photoUrl}`, fileError);
          }
        }
      }
    }

    revalidatePath("/management/field-visits");
    revalidatePath("/sales-field");

    return {
      success: true,
      message: "All visits and photos deleted successfully",
    };
  } catch (error) {
    console.error("Error deleting all field visits:", error);
    return {
      success: false,
      error: "Failed to delete all visits",
    };
  }
}
