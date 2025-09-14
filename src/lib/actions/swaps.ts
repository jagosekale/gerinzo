"use server";

import db from "@/lib/db";
import { generateCodeByTable } from "@/utils/getCode";
import { revalidatePath } from "next/cache";
import { StockMovementType } from "@prisma/client";

// Interface untuk data swap
export interface SwapData {
  invoiceId: string;
  swapDate: Date;
  deadline?: string;
  notes?: string;
  createdBy?: string;
  swapDetails: SwapDetailData[];
}

export interface SwapDetailData {
  oldItemId: string;
  replacementItemId: string;
  oldItemCogs: number;
  replacementItemCogs: number;
  quantity: number;
}

// Get all swaps with related data
export async function getSwaps() {
  try {
    const swaps = await db.swaps.findMany({
      include: {
        invoice: {
          include: {
            customer: true,
            invoiceItems: {
              include: {
                products: true,
              },
            },
          },
        },
        creator: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        swapDetails: {
          include: {
            oldItem: true,
            replacementItem: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return swaps;
  } catch (error) {
    console.error("Error fetching swaps:", error);
    throw new Error("Gagal mengambil data tukar guling");
  }
}

// Get swap by ID
export async function getSwapById(id: string) {
  try {
    const swap = await db.swaps.findUnique({
      where: { id },
      include: {
        invoice: {
          include: {
            customer: true,
            invoiceItems: {
              include: {
                products: true,
              },
            },
          },
        },
        creator: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        swapDetails: {
          include: {
            oldItem: true,
            replacementItem: true,
          },
        },
      },
    });

    if (!swap) {
      throw new Error("Data tukar guling tidak ditemukan");
    }

    return swap;
  } catch (error) {
    console.error("Error fetching swap by ID:", error);
    throw new Error("Gagal mengambil data tukar guling");
  }
}

// Get available invoices for swap (only completed invoices)
export async function getAvailableInvoices(searchQuery?: string) {
  try {
    const whereClause: any = {
      status: {
        in: ["COMPLETED", "DELIVERED"],
      },
      isCanceled: false,
    };

    if (searchQuery) {
      whereClause.OR = [
        {
          code: {
            contains: searchQuery,
            mode: "insensitive",
          },
        },
        {
          customer: {
            name: {
              contains: searchQuery,
              mode: "insensitive",
            },
          },
        },
      ];
    }

    const invoices = await db.invoices.findMany({
      where: whereClause,
      include: {
        customer: true,
        invoiceItems: {
          include: {
            products: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
      take: 20, // Limit to 20 invoices for performance
    });

    return invoices;
  } catch (error) {
    console.error("Error fetching available invoices:", error);
    throw new Error("Gagal mengambil data invoice");
  }
}

// Get available products for replacement
export async function getAvailableProducts() {
  try {
    const products = await db.products.findMany({
      where: {
        isActive: true,
        currentStock: {
          gt: 0, // Only products with stock
        },
      },
      include: {
        category: true,
        tax: true,
      },
      orderBy: {
        name: "asc",
      },
    });

    return products;
  } catch (error) {
    console.error("Error fetching available products:", error);
    throw new Error("Gagal mengambil data produk");
  }
}

// Validate COGS comparison
export async function validateCOGS(
  oldItemId: string,
  replacementItemId: string
) {
  try {
    const [oldItem, replacementItem] = await Promise.all([
      db.products.findUnique({
        where: { id: oldItemId },
        select: { cost: true, name: true },
      }),
      db.products.findUnique({
        where: { id: replacementItemId },
        select: {
          cost: true,
          name: true,
          sellingPrice: true,
          tax: {
            select: {
              nominal: true,
            },
          },
        },
      }),
    ]);

    if (!oldItem || !replacementItem) {
      throw new Error("Produk tidak ditemukan");
    }

    // Calculate selling price after tax for replacement item
    const basePrice = replacementItem.sellingPrice || replacementItem.cost;
    let replacementItemPrice = basePrice;

    if (replacementItem.tax) {
      const taxPercentage = parseFloat(replacementItem.tax.nominal) || 0;
      replacementItemPrice = basePrice + (basePrice * taxPercentage) / 100;
    }

    const isValid = replacementItemPrice >= oldItem.cost;

    return {
      isValid,
      oldItemCost: oldItem.cost,
      replacementItemCost: replacementItemPrice,
      oldItemName: oldItem.name,
      replacementItemName: replacementItem.name,
      difference: replacementItemPrice - oldItem.cost,
    };
  } catch (error) {
    console.error("Error validating COGS:", error);
    throw new Error("Gagal validasi COGS");
  }
}

// Create new swap
export async function createSwap(data: SwapData) {
  try {
    // Generate code for swap
    const code = await generateCodeByTable("Swaps");

    // Validate all COGS
    for (const detail of data.swapDetails) {
      const validation = await validateCOGS(
        detail.oldItemId,
        detail.replacementItemId
      );
      if (!validation.isValid) {
        throw new Error(
          `Nilai COGS item pengganti harus sama atau lebih besar dari item lama`
        );
      }
    }

    // Start transaction
    const result = await db.$transaction(async tx => {
      // Update invoice deadline if provided
      if (data.deadline) {
        await tx.invoices.update({
          where: { id: data.invoiceId },
          data: { dueDate: new Date(data.deadline) },
        });
      }

      // Create swap record - always set to COMPLETED
      const swap = await tx.swaps.create({
        data: {
          code,
          invoiceId: data.invoiceId,
          swapDate: data.swapDate,
          status: "COMPLETED", // Always set to completed
          notes: data.notes,
          createdBy: data.createdBy,
          swapDetails: {
            create: data.swapDetails,
          },
        },
        include: {
          swapDetails: {
            include: {
              oldItem: true,
              replacementItem: true,
            },
          },
        },
      });

      // Always update the invoice items since status is always COMPLETED
      await updateInvoiceItems(tx, data.invoiceId, data.swapDetails);

      // Create stock movements for the swap
      await createSwapStockMovements(
        tx,
        swap.id,
        data.swapDetails,
        data.createdBy || ""
      );

      return swap;
    });

    revalidatePath("/sales/tukar");
    return result;
  } catch (error) {
    console.error("Error creating swap:", error);
    throw new Error("Gagal membuat transaksi tukar guling");
  }
}

// Update existing swap
export async function updateSwap(id: string, data: Partial<SwapData>) {
  try {
    const existingSwap = await db.swaps.findUnique({
      where: { id },
      include: { swapDetails: true },
    });

    if (!existingSwap) {
      throw new Error("Data tukar guling tidak ditemukan");
    }

    if (existingSwap.status === "COMPLETED") {
      throw new Error("Tidak dapat mengubah transaksi yang sudah selesai");
    }

    // Validate COGS if swapDetails are being updated
    if (data.swapDetails) {
      for (const detail of data.swapDetails) {
        const validation = await validateCOGS(
          detail.oldItemId,
          detail.replacementItemId
        );
        if (!validation.isValid) {
          throw new Error(
            `Nilai COGS item pengganti harus sama atau lebih besar dari item lama`
          );
        }
      }
    }

    const result = await db.$transaction(async tx => {
      // Update invoice deadline if provided
      if (data.deadline) {
        await tx.invoices.update({
          where: { id: existingSwap.invoiceId },
          data: { dueDate: new Date(data.deadline) },
        });
      }

      // Update swap record - always keep status as COMPLETED
      const updatedSwap = await tx.swaps.update({
        where: { id },
        data: {
          swapDate: data.swapDate,
          status: "COMPLETED", // Always keep as completed
          notes: data.notes,
          ...(data.swapDetails && {
            swapDetails: {
              deleteMany: { swapId: id },
              create: data.swapDetails,
            },
          }),
        },
        include: {
          swapDetails: {
            include: {
              oldItem: true,
              replacementItem: true,
            },
          },
        },
      });

      // Always update invoice items since we're always in COMPLETED status
      const swapDetails = data.swapDetails || existingSwap.swapDetails;
      await updateInvoiceItems(tx, existingSwap.invoiceId, swapDetails);

      // If swap details are being updated, revert old stock movements and create new ones
      if (data.swapDetails && data.createdBy) {
        // Delete existing stock movements for this swap
        await tx.stockMovements.deleteMany({
          where: { swapId: id },
        });

        // Create new stock movements
        await createSwapStockMovements(
          tx,
          id,
          data.swapDetails,
          data.createdBy
        );
      }

      return updatedSwap;
    });

    revalidatePath("/sales/tukar");
    revalidatePath(`/sales/tukar/edit/${id}`);
    return result;
  } catch (error) {
    console.error("Error updating swap:", error);
    throw new Error("Gagal mengupdate transaksi tukar guling");
  }
}

// Delete swap
export async function deleteSwap(id: string) {
  try {
    const existingSwap = await db.swaps.findUnique({
      where: { id },
    });

    if (!existingSwap) {
      throw new Error("Data tukar guling tidak ditemukan");
    }

    if (existingSwap.status === "COMPLETED") {
      throw new Error("Tidak dapat menghapus transaksi yang sudah selesai");
    }

    await db.swaps.delete({
      where: { id },
    });

    revalidatePath("/sales/tukar");
    return { success: true };
  } catch (error) {
    console.error("Error deleting swap:", error);
    throw new Error("Gagal menghapus transaksi tukar guling");
  }
}

// Helper function to update invoice items
async function updateInvoiceItems(
  tx: any,
  invoiceId: string,
  swapDetails: SwapDetailData[]
) {
  for (const detail of swapDetails) {
    // Find the invoice item with the old product
    const invoiceItem = await tx.invoiceItems.findFirst({
      where: {
        invoiceId,
        productId: detail.oldItemId,
      },
    });

    if (invoiceItem) {
      // Get replacement product details for pricing
      const replacementProduct = await tx.products.findUnique({
        where: { id: detail.replacementItemId },
        select: {
          sellingPrice: true,
          cost: true,
          tax: {
            select: {
              nominal: true,
            },
          },
        },
      });

      if (!replacementProduct) {
        throw new Error(
          `Replacement product not found: ${detail.replacementItemId}`
        );
      }

      // Calculate price for the replacement item (use selling price or cost as fallback)
      let itemPrice =
        replacementProduct.sellingPrice || replacementProduct.cost;

      // Apply tax if exists
      if (replacementProduct.tax) {
        const taxPercentage = parseFloat(replacementProduct.tax.nominal) || 0;
        itemPrice = itemPrice + (itemPrice * taxPercentage) / 100;
      }

      // Calculate total price
      const totalPrice = itemPrice * detail.quantity;

      // Update the invoice item with new product details
      await tx.invoiceItems.update({
        where: { id: invoiceItem.id },
        data: {
          productId: detail.replacementItemId,
          quantity: detail.quantity,
          price: itemPrice,
          totalPrice: totalPrice,
        },
      });
    }
  }

  // Recalculate and update invoice totals
  await recalculateInvoiceTotals(tx, invoiceId);
}

// Helper function to recalculate invoice totals after items update
async function recalculateInvoiceTotals(tx: any, invoiceId: string) {
  // Get current invoice data
  const invoice = await tx.invoices.findUnique({
    where: { id: invoiceId },
    include: {
      invoiceItems: true,
    },
  });

  if (!invoice) {
    throw new Error("Invoice not found for total recalculation");
  }

  // Calculate new subtotal from all invoice items
  const newSubtotal = invoice.invoiceItems.reduce(
    (sum: number, item: any) => sum + item.totalPrice,
    0
  );

  // Calculate discount amount
  let discountAmount = 0;
  if (invoice.discountType === "PERCENTAGE") {
    discountAmount = (newSubtotal * invoice.discount) / 100;
  } else {
    discountAmount = invoice.discount;
  }

  // Calculate tax amount
  const taxableAmount = newSubtotal - discountAmount;
  const taxAmount = (taxableAmount * invoice.taxPercentage) / 100;

  // Calculate total amount
  const totalAmount = taxableAmount + taxAmount + invoice.shippingCost;

  // Calculate remaining amount
  const remainingAmount = totalAmount - invoice.paidAmount;

  // Update invoice totals
  await tx.invoices.update({
    where: { id: invoiceId },
    data: {
      subtotal: newSubtotal,
      taxAmount: taxAmount,
      totalAmount: totalAmount,
      remainingAmount: remainingAmount,
    },
  });
}

// Helper function to create stock movements for swap
async function createSwapStockMovements(
  tx: any,
  swapId: string,
  swapDetails: SwapDetailData[],
  userId: string
) {
  for (const detail of swapDetails) {
    // Get current stock for old item (item being returned)
    const oldProduct = await tx.products.findUnique({
      where: { id: detail.oldItemId },
      select: { currentStock: true, name: true },
    });

    // Get current stock for replacement item (item being sent out)
    const replacementProduct = await tx.products.findUnique({
      where: { id: detail.replacementItemId },
      select: { currentStock: true, name: true },
    });

    if (!oldProduct || !replacementProduct) {
      throw new Error("Product not found for swap");
    }

    // 1. Create stock movement for old item return (SWAP_IN)
    const oldItemPreviousStock = oldProduct.currentStock;
    const oldItemNewStock = oldItemPreviousStock + detail.quantity;

    await tx.stockMovements.create({
      data: {
        type: "SWAP_IN" as StockMovementType,
        quantity: detail.quantity,
        previousStock: oldItemPreviousStock,
        newStock: oldItemNewStock,
        reference: `Tukar Guling #${swapId} - Barang Dikembalikan`,
        notes: `Pengembalian: ${oldProduct.name}`,
        productId: detail.oldItemId,
        userId: userId,
        swapId: swapId,
      },
    });

    // Update old item stock
    await tx.products.update({
      where: { id: detail.oldItemId },
      data: { currentStock: oldItemNewStock },
    });

    // 2. Create stock movement for replacement item (SWAP_OUT)
    const replacementPreviousStock = replacementProduct.currentStock;
    const replacementNewStock = replacementPreviousStock - detail.quantity;

    if (replacementNewStock < 0) {
      throw new Error(
        `Stok tidak mencukupi untuk item pengganti: ${replacementProduct.name}. Stok saat ini: ${replacementPreviousStock}, diminta: ${detail.quantity}`
      );
    }

    await tx.stockMovements.create({
      data: {
        type: "SWAP_OUT" as StockMovementType,
        quantity: detail.quantity,
        previousStock: replacementPreviousStock,
        newStock: replacementNewStock,
        reference: `Tukar Guling #${swapId} - Barang Pengganti`,
        notes: `Penggantian: ${replacementProduct.name}`,
        productId: detail.replacementItemId,
        userId: userId,
        swapId: swapId,
      },
    });

    // Update replacement item stock
    await tx.products.update({
      where: { id: detail.replacementItemId },
      data: { currentStock: replacementNewStock },
    });
  }
}

// Get invoice details by ID
export async function getInvoiceById(id: string) {
  try {
    const invoice = await db.invoices.findUnique({
      where: { id },
      include: {
        customer: true,
        invoiceItems: {
          include: {
            products: true,
          },
        },
      },
    });

    if (!invoice) {
      throw new Error("Invoice tidak ditemukan");
    }

    return invoice;
  } catch (error) {
    console.error("Error fetching invoice by ID:", error);
    throw new Error("Gagal mengambil data invoice");
  }
}
