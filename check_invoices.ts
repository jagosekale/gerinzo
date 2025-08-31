import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function checkInvoices() {
  try {
    console.log('🔍 Checking all invoices in the database...\n');
    
    // Get all invoices
    const allInvoices = await prisma.invoices.findMany({
      orderBy: {
        invoiceDate: 'asc'
      },
      select: {
        id: true,
        code: true,
        invoiceDate: true,
        totalAmount: true,
        paymentStatus: true,
        status: true,
        createdAt: true
      }
    });

    console.log(`📊 Total invoices found: ${allInvoices.length}\n`);

    if (allInvoices.length === 0) {
      console.log('❌ No invoices found in the database!');
      return;
    }

    // Group by month
    const invoicesByMonth: { [key: string]: any[] } = {};
    
    allInvoices.forEach(invoice => {
      const date = new Date(invoice.invoiceDate);
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      
      if (!invoicesByMonth[monthKey]) {
        invoicesByMonth[monthKey] = [];
      }
      
      invoicesByMonth[monthKey].push(invoice);
    });

    // Display by month
    Object.keys(invoicesByMonth).sort().forEach(monthKey => {
      const [year, month] = monthKey.split('-');
      const monthName = new Date(parseInt(year), parseInt(month) - 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
      
      console.log(`\n📅 ${monthName}:`);
      console.log(`   Total invoices: ${invoicesByMonth[monthKey].length}`);
      
      invoicesByMonth[monthKey].forEach(invoice => {
        const date = invoice.invoiceDate.toISOString().split('T')[0];
        console.log(`   - ${invoice.code} | ${date} | ${invoice.totalAmount.toLocaleString()} | ${invoice.paymentStatus} | ${invoice.status}`);
      });
      
      // Calculate revenue for this month (PAID or COMPLETED)
      const monthRevenue = invoicesByMonth[monthKey]
        .filter(inv => inv.paymentStatus === 'PAID' || inv.status === 'COMPLETED')
        .reduce((sum, inv) => sum + inv.totalAmount, 0);
      
      console.log(`   💰 Revenue (PAID/COMPLETED): ${monthRevenue.toLocaleString()}`);
    });

    // Check specifically for August 2025
    console.log('\n🔍 Checking August 2025 specifically...');
    const augustStart = new Date('2025-08-01');
    const augustEnd = new Date('2025-08-31T23:59:59');
    
    const augustInvoices = await prisma.invoices.findMany({
      where: {
        invoiceDate: {
          gte: augustStart,
          lte: augustEnd
        }
      },
      select: {
        id: true,
        code: true,
        invoiceDate: true,
        totalAmount: true,
        paymentStatus: true,
        status: true
      }
    });

    console.log(`📊 August 2025 invoices: ${augustInvoices.length}`);
    
    if (augustInvoices.length > 0) {
      augustInvoices.forEach(invoice => {
        const date = invoice.invoiceDate.toISOString().split('T')[0];
        console.log(`   - ${invoice.code} | ${date} | ${invoice.totalAmount.toLocaleString()} | ${invoice.paymentStatus} | ${invoice.status}`);
      });
    } else {
      console.log('   ❌ No invoices found for August 2025');
      console.log('   💡 This explains why August shows Rp 0 in the revenue analytics!');
    }

    // Check recent invoices
    console.log('\n🔍 Checking most recent invoices...');
    const recentInvoices = await prisma.invoices.findMany({
      orderBy: {
        createdAt: 'desc'
      },
      take: 5,
      select: {
        id: true,
        code: true,
        invoiceDate: true,
        totalAmount: true,
        paymentStatus: true,
        status: true,
        createdAt: true
      }
    });

    console.log(`📊 Most recent ${recentInvoices.length} invoices:`);
    recentInvoices.forEach(invoice => {
      const invoiceDate = invoice.invoiceDate.toISOString().split('T')[0];
      const createdDate = invoice.createdAt.toISOString().split('T')[0];
      console.log(`   - ${invoice.code} | Invoice Date: ${invoiceDate} | Created: ${createdDate} | ${invoice.totalAmount.toLocaleString()} | ${invoice.paymentStatus} | ${invoice.status}`);
    });

  } catch (error) {
    console.error('Error checking invoices:', error);
  } finally {
    await prisma.$disconnect();
  }
}

checkInvoices();
