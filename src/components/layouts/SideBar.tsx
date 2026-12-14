"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Image from "next/image";
import { useCurrentUser, filterMenuByRole } from "@/hooks/useCurrentUser";
import {
  LayoutDashboard,
  ShoppingCart,
  BarChart3,
  FileEdit,
  MapPin,
  ShoppingBag,
  History,
  FileText,
  FileX,
  Truck,
  FileCheck2,
  ArrowLeftRight,
  Warehouse,
  Factory,
  Boxes,
  ClipboardCheck,
  PackageSearch,
  Store,
  ClipboardList,
  Receipt,
  Clock,
  CreditCard,
  BadgeDollarSign,
  TrendingUp,
  TrendingDown,
  HandCoins,
  FileSpreadsheet,
  SlidersHorizontal,
  Tag,
  Users,
  Percent,
  Building2,
  UserCog,
  Target,
  MapPinned,
  ChevronRight,
  ChevronLeft,
  type LucideIcon,
} from "lucide-react";

interface MenuItem {
  id: string;
  label: string;
  icon: LucideIcon | React.ComponentType<{ className?: string }> | React.ReactNode | string;
  href: string;
  children: MenuItem[];
  roles?: string[]; // Added roles property
}

interface SideBarProps {
  isCollapsed: boolean;
  onToggle: () => void;
  isMobile?: boolean;
}

interface MenuItemComponentProps {
  item: MenuItem;
  level?: number;
  shouldShowExpanded: boolean;
  isActive: boolean;
  onItemClick: () => void;
}

const MenuItemComponent: React.FC<MenuItemComponentProps> = ({
  item,
  level = 0,
  shouldShowExpanded,
  isActive,
  onItemClick,
}) => {
  const [isSubMenuOpen, setIsSubMenuOpen] = useState(false);
  const pathname = usePathname(); // Move hook to top level
  const hasChildren = item.children && item.children.length > 0;
  const paddingLeft = level > 0 ? `${8 + level * 16}px` : "12px";
  const submenuRef = useRef<HTMLUListElement>(null); // Tambahkan useRef
  const [submenuHeight, setSubmenuHeight] = useState<number | undefined>(0); // State untuk tinggi

  // Gunakan useEffect untuk membuka sub-menu jika ada sub-item yang aktif
  useEffect(() => {
    if (
      hasChildren &&
      item.children.some(child => pathname.startsWith(child.href))
    ) {
      setIsSubMenuOpen(true);
    }
  }, [pathname, hasChildren, item.children]);

  useEffect(() => {
    // Jika sub-menu terbuka, atur tinggi ke tinggi asli, jika tidak, atur ke 0
    if (isSubMenuOpen) {
      setSubmenuHeight(submenuRef.current?.scrollHeight || 0);
    } else {
      setSubmenuHeight(0);
    }
  }, [isSubMenuOpen]);

  const toggleSubMenu = () => {
    if (hasChildren) {
      setIsSubMenuOpen(!isSubMenuOpen);
    }
  };

  const renderIcon = () => {
    const Icon = item.icon;
    if (!Icon) return null;
    if (typeof Icon === "function" || (typeof Icon === "object" && Icon !== null && "$$typeof" in (Icon as any))) {
      const IconComp = Icon as React.ComponentType<{ className?: string }>;
      return <IconComp className="w-5 h-5 flex-shrink-0 transition-colors" />;
    }
    return <span className="text-lg flex-shrink-0">{Icon as React.ReactNode}</span>;
  };

  return (
    <>
      <li>
        {hasChildren ? (
          <button
            onClick={toggleSubMenu}
            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg transition-all text-sm font-medium ${
              isActive
                ? "bg-blue-50 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400"
                : "text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800/60"
            }`}
            style={{ paddingLeft }}
          >
            <div className="flex items-center gap-3 min-w-0">
              {renderIcon()}
              {shouldShowExpanded && (
                <span className="truncate">
                  {item.label}
                </span>
              )}
            </div>
            {shouldShowExpanded && hasChildren && (
              <ChevronRight
                className={`w-4 h-4 flex-shrink-0 text-gray-400 dark:text-gray-500 transition-transform duration-200 ${
                  isSubMenuOpen ? "rotate-90 text-blue-600 dark:text-blue-400" : ""
                }`}
              />
            )}
          </button>
        ) : (
          <Link
            href={item.href}
            className={`flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all text-sm font-medium ${
              isActive
                ? "bg-blue-50 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 font-semibold"
                : "text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800/60"
            }`}
            title={!shouldShowExpanded ? item.label : undefined}
            onClick={onItemClick}
            style={{ paddingLeft }}
          >
            {renderIcon()}
            {shouldShowExpanded && (
              <span className="truncate">
                {item.label}
              </span>
            )}
          </Link>
        )}
      </li>

      {/* Render children if expanded */}
      {hasChildren && isSubMenuOpen && shouldShowExpanded && (
        <ul className="space-y-1 mt-1">
          {item.children?.map(child => {
            const isChildActive =
              pathname === child.href || pathname.startsWith(child.href + "/");
            return (
              <MenuItemComponent
                key={child.id}
                item={child}
                level={level + 1}
                shouldShowExpanded={shouldShowExpanded}
                isActive={isChildActive}
                onItemClick={onItemClick}
              />
            );
          })}
        </ul>
      )}
    </>
  );
};

export default function SideBar({
  isCollapsed,
  onToggle,
  isMobile = false,
}: SideBarProps) {
  const pathname = usePathname();
  const [isHovered, setIsHovered] = useState(false);
  const [hoverTimeout, setHoverTimeout] = useState<NodeJS.Timeout | null>(null);
  const { user, loading } = useCurrentUser();

  // Static menu data with roles added
  const allMenuItems = useMemo(() => {
    return [
      {
        id: "dashboard",
        label: "Dashboard",
        icon: LayoutDashboard,
        href: "/",
        children: [],
        roles: ["OWNER", "KEUANGAN"], // Only OWNER and KEUANGAN can access financial dashboard
      },
      {
        id: "sales",
        label: "Penjualan",
        icon: ShoppingCart,
        href: "#",
        roles: ["SALES", "ADMIN", "OWNER", "HELPER"], // Added roles
        children: [
          {
            id: "sales-dashboard",
            label: "Sales Dashboard",
            icon: BarChart3,
            href: "/sales",
            children: [],
            roles: ["SALES"],
          },
          {
            id: "sales-field",
            label: "Sales Field (SF)",
            icon: FileEdit,
            href: "/sales/fields",
            children: [],
            roles: ["SALES"],
          },
          {
            id: "field-visits",
            label: "Field Visits",
            icon: MapPin,
            href: "/sales/field-visits",
            children: [],
            roles: ["SALES"],
          },
          {
            id: "orders",
            label: "Orders",
            icon: ShoppingBag,
            href: "/sales/orders",
            children: [],
            roles: ["SALES"],
          },
          {
            id: "order-history",
            label: "Order History",
            icon: History,
            href: "/sales/order-history",
            children: [],
            roles: ["SALES"],
          },
          {
            id: "Invoice",
            label: "Invoice",
            icon: FileText,
            href: "/sales/invoice",
            children: [],
            roles: ["OWNER", "ADMIN"],
          },
          {
            id: "invoice-cancellation",
            label: "Pembatalan Pesanan",
            icon: FileX,
            href: "/sales/invoice-cancellation",
            children: [],
            roles: ["OWNER", "ADMIN"],
          },
          {
            id: "pengiriman",
            label: "Pengiriman",
            icon: Truck,
            href: "/sales/pengiriman",
            children: [],
            roles: ["OWNER", "HELPER"],
          },
          {
            id: "surat-jalan",
            label: "Surat Jalan",
            icon: FileCheck2,
            href: "/sales/surat-jalan",
            children: [],
            roles: ["OWNER", "ADMIN"],
          },
          {
            id: "tukar-guling",
            label: "Tukar Guling",
            icon: ArrowLeftRight,
            href: "/sales/tukar",
            children: [],
            roles: ["OWNER", "ADMIN"],
          },
        ],
      },
      {
        id: "inventory",
        label: "Gudang",
        icon: Warehouse,
        href: "#",
        roles: ["WAREHOUSE", "OWNER"], // Added roles
        children: [
          {
            id: "Produksi",
            label: "Produksi",
            icon: Factory,
            href: "/inventory/produksi",
            children: [],
            roles: ["WAREHOUSE", "OWNER"],
          },
          {
            id: "manajemen-stok",
            label: "Stok Manajemen",
            icon: Boxes,
            href: "/inventory/manajemen-stok",
            children: [],
            roles: ["WAREHOUSE", "OWNER"],
          },
          {
            id: "stok-opname",
            label: "Stok Opname",
            icon: ClipboardCheck,
            href: "/inventory/stok-opname",
            children: [],
            roles: ["WAREHOUSE", "OWNER"],
          },
          {
            id: "produk",
            label: "Produk",
            icon: PackageSearch,
            href: "/inventory/produk",
            children: [],
            roles: ["WAREHOUSE", "OWNER"],
          },
        ],
      },
      {
        id: "purchasing",
        label: "Pembelian",
        icon: Store,
        href: "#",
        roles: ["ADMIN", "OWNER"], // Added roles
        children: [
          {
            id: "daftar-po",
            label: "Pesanan Pembelian",
            icon: ClipboardList,
            href: "/purchasing/daftar-po",
            children: [],
            roles: ["OWNER", "ADMIN"],
          },
          {
            id: "pengeluaran",
            label: "Pengeluaran",
            icon: Receipt,
            href: "/purchasing/pengeluaran",
            children: [],
            roles: ["OWNER", "ADMIN"],
          },
          {
            id: "transaction-history",
            label: "Riwayat Transaksi",
            icon: Clock,
            href: "/purchasing/transaction-history",
            children: [],
            roles: ["OWNER", "ADMIN"],
          },
          {
            id: "pembayaran",
            label: "Pembayaran",
            icon: CreditCard,
            href: "/purchasing/pembayaran",
            children: [],
            roles: ["OWNER", "ADMIN"],
          },
        ],
      },
      {
        id: "finance",
        label: "Keuangan",
        icon: BadgeDollarSign,
        href: "#",
        roles: ["OWNER", "KEUANGAN"], // Added roles
        children: [
          {
            id: "revenue",
            label: "Pendapatan",
            icon: TrendingUp,
            href: "/management/finance/revenue-analytics",
            children: [],
            roles: ["OWNER", "KEUANGAN"],
          },
          {
            id: "expenses",
            label: "Pengeluaran",
            icon: TrendingDown,
            href: "/management/finance/expenses",
            children: [],
            roles: ["OWNER", "KEUANGAN"],
          },
          {
            id: "piutang",
            label: "Piutang",
            icon: HandCoins,
            href: "/management/finance/piutang",
            children: [],
            roles: ["OWNER", "KEUANGAN"],
          },
          {
            id: "detailed-transactions",
            label: "Transaksi Detail",
            icon: FileSpreadsheet,
            href: "/management/finance/detailed",
            children: [],
            roles: ["OWNER", "KEUANGAN"],
          },
        ],
      },
      {
        id: "management",
        label: "Manajemen App",
        icon: SlidersHorizontal,
        href: "#",
        roles: ["ADMIN", "OWNER"],
        children: [
          {
            id: "kategori",
            label: "Kategori",
            icon: Tag,
            href: "/management/kategori",
            children: [],
            roles: ["OWNER"],
          },
          {
            id: "kustomer",
            label: "Kostumer",
            icon: Users,
            href: "/management/kustomer",
            children: [],
            roles: ["OWNER", "ADMIN"],
          },
          {
            id: "pajak",
            label: "Pajak",
            icon: Percent,
            href: "/management/pajak",
            children: [],
            roles: ["OWNER"],
          },
          {
            id: "profil",
            label: "Profil",
            icon: Building2,
            href: "/management/profil",
            children: [],
            roles: ["OWNER"],
          },
          {
            id: "users",
            label: "Users",
            icon: UserCog,
            href: "/management/users",
            children: [],
            roles: ["OWNER"],
          },
          {
            id: "sales-target",
            label: "Sales Target",
            icon: Target,
            href: "/management/sales-target",
            children: [],
            roles: ["OWNER"],
          },
          {
            id: "field-visits",
            label: "Field Visit Logs",
            icon: MapPinned,
            href: "/management/field-visits",
            children: [],
            roles: ["OWNER"],
          },
        ],
      },
    ];
  }, []);

  // Filter menu items based on user role
  const menuItems = useMemo(() => {
    if (loading || !user?.role) return [];
    return filterMenuByRole(allMenuItems, user.role);
  }, [allMenuItems, user?.role, loading]);

  // Determine if sidebar should show expanded content
  const shouldShowExpanded = isMobile
    ? !isCollapsed
    : !isCollapsed || isHovered;

  const handleMouseEnter = () => {
    if (!isMobile) {
      if (hoverTimeout) {
        clearTimeout(hoverTimeout);
        setHoverTimeout(null);
      }
      setIsHovered(true);
    }
  };

  const handleMouseLeave = () => {
    if (!isMobile) {
      const timeout = setTimeout(() => {
        setIsHovered(false);
      }, 200);
      setHoverTimeout(timeout);
    }
  };

  const handleItemClick = () => {
    // Close sidebar on mobile after navigation
    if (isMobile) {
      onToggle();
    }
  };

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (hoverTimeout) {
        clearTimeout(hoverTimeout);
      }
    };
  }, [hoverTimeout]);

  return (
    <div
      className={`
        sidebar-transition bg-white dark:bg-gray-900 shadow-md flex flex-col justify-between overflow-x-clip
        ${
          isMobile
            ? `mobile-sidebar w-[30vw] min-w-[240px] h-screen ${
                !isCollapsed ? "open" : ""
              }`
            : `transition-all duration-300 ${
                shouldShowExpanded ? "w-64" : "w-20"
              } h-screen border-r border-gray-200 dark:border-gray-700 relative`
        }
      `}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      style={{
        // When collapsed and hovered on desktop, make it appear above content
        ...(!isMobile &&
          isCollapsed &&
          isHovered && {
            position: "fixed",
            left: "0",
            top: "0",
            bottom: "0",
            zIndex: 50,
            boxShadow: "4px 0 20px rgba(0, 0, 0, 0.15)",
          }),
      }}
    >
      {/* Navbar Area in Sidebar */}
      <div className="h-18 p-4 border-b border-gray-100 dark:border-gray-800/80 flex items-center bg-white dark:bg-gray-900 shrink-0">
        {shouldShowExpanded ? (
          <div className="flex items-center">
            <div className="w-10 h-10 rounded-full overflow-hidden bg-white dark:bg-gray-800 shadow-sm border border-gray-200 dark:border-gray-600 mr-3">
              <Image
                src="/logocv.svg"
                alt="Indana ERP Logo"
                width={40}
                height={40}
                className="w-full h-full object-cover"
              />
            </div>

            <h1 className="text-xl font-bold text-gray-800 dark:text-white">
              Indana ERP
            </h1>
          </div>
        ) : (
          <div className="flex justify-center w-full">
            <div className="w-8 h-8 rounded-full overflow-hidden bg-white dark:bg-gray-800 shadow-sm border border-gray-200 dark:border-gray-600">
              <Image
                src="/logocv.svg"
                alt="Indana ERP Logo"
                width={32}
                height={32}
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        )}
      </div>

      {/* Floating Toggle Button - Only on Desktop */}
      {!isMobile && (
        <button
          onClick={onToggle}
          className="cursor-pointer absolute -right-3.5 top-9 z-[60] w-7 h-7 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full shadow-md hover:shadow-lg transition-all duration-200 flex items-center justify-center hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300"
          style={{
            transform: "translateY(-50%)",
          }}
          title={isCollapsed ? "Buka Sidebar" : "Tutup Sidebar"}
        >
          {isCollapsed ? (
            <ChevronRight className="w-4 h-4" />
          ) : (
            <ChevronLeft className="w-4 h-4" />
          )}
        </button>
      )}

      {/* Menu Items */}
      <nav className="mt-3 flex-1 overflow-y-auto overflow-x-hidden no-scrollbar px-3 space-y-1">
        {menuItems.length > 0 ? (
          <ul className="space-y-1.5">
            {menuItems.map((item: MenuItem) => {
              const isActive =
                pathname === item.href ||
                (item.href !== "#" && pathname.startsWith(item.href + "/")) ||
                (item.children &&
                  item.children.some(
                    (child: MenuItem) =>
                      child.href === pathname ||
                      pathname.startsWith(child.href + "/")
                  )) ||
                false;

              return (
                <MenuItemComponent
                  key={item.id}
                  item={item}
                  shouldShowExpanded={shouldShowExpanded}
                  isActive={isActive}
                  onItemClick={handleItemClick}
                />
              );
            })}
          </ul>
        ) : (
          <div className="flex justify-center items-center h-full">
            <div className="px-3 py-6 text-center">
              <p className="text-sm text-gray-500 dark:text-gray-400">
                {shouldShowExpanded ? "No accessible modules" : "🚫"}
              </p>
            </div>
          </div>
        )}
      </nav>

      {/* Footer */}
      {shouldShowExpanded ? (
        <div className="mt-auto p-3 shrink-0">
          <div className="bg-gray-50 dark:bg-gray-800/80 rounded-xl p-3 border border-gray-100 dark:border-gray-800 shadow-xs">
            <p className="text-xs text-gray-500 dark:text-gray-400 text-center font-medium">
              © 2025 Indana ERP
            </p>
          </div>
        </div>
      ) : (
        <div className="mt-auto p-3 text-center shrink-0">
          <span className="text-[10px] text-gray-400 dark:text-gray-500 font-medium">© ERP</span>
        </div>
      )}
    </div>
  );
}
