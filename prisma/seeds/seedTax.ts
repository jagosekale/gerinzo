import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../generated/prisma/client";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const defaultPrisma = new PrismaClient({ adapter });

export async function seedTaxes(prismaClient?: PrismaClient) {
  const db = prismaClient || defaultPrisma;

  const taxes = [
    {
      nominal: "0",
      notes: "Bebas Pajak",
      isActive: false,
    },
    {
      nominal: "11",
      notes: "PPN 11%",
      isActive: true, // Set PPN 11% sebagai aktif
    },
    {
      nominal: "12",
      notes: "PPN 12%",
      isActive: false,
    },
  ];

  try {
    // Delete existing taxes if any
    await db.taxs.deleteMany({});

    // Create new taxes
    for (const tax of taxes) {
      await db.taxs.create({
        data: tax,
      });
    }

  } catch (error) {
    console.error("❌ Error seeding taxes:", error);
    throw error;
  }
}
