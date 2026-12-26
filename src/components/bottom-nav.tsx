"use client";

import { cn } from "@/lib/utils";
import { ChartArea, Home, Wallet, ChartBar } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

type NavItem = "caixa" | "relatorio" | "financas" | "caderninho";

const NAV_ITEMS: { id: NavItem; label: string; icon: typeof Home; href?: string }[] = [
  { id: "caixa", label: "Inicio", icon: Home, href: "/" },
  { id: "relatorio", label: "Relatório", icon: ChartBar, href: "/relatorio" },
  { id: "financas", label: "Finanças", icon: Wallet, href: "/financas" },
];

const itemClass = (isActive: boolean) =>
  cn(
    "flex flex-col items-center",
    isActive ? "text-indigo-600" : "text-slate-400 hover:text-slate-600",
  );

const NavItemContent = ({
  item,
  isActive,
}: { item: (typeof NAV_ITEMS)[number]; isActive: boolean }) => {
  const Icon = item.icon;
  return (
    <div
      className={cn(
        "flex flex-1 flex-row items-end gap-2",
      )}
    >
      <Icon className={`h-6 w-6 ${isActive ? "text-brand-white" : "text-gray-200 stroke-1"}`} />
      <span
        className={cn(
          "text-[11px] tracking-regular font-normal",
          isActive ? "text-brand-white font-bold text-[13px]" : "text-gray-200",
        )}
      >
        {item.label}
      </span>
    </div>
  );
};

export const BottomNav = () => {
  const pathname = usePathname();
  const active: NavItem =
    NAV_ITEMS.find((item) =>
      item.href === "/" ? pathname === "/" : item.href && pathname.startsWith(item.href),
    )?.id ?? "caixa";
  return (
    <nav className="flex w-full justify-between flex flex-row items-center pb-2" aria-label="Navegação principal">
      {NAV_ITEMS.map((item) => {
        const isActive = item.id === active;

        return item.href ? (
          <Link key={item.id} href={item.href} aria-current={isActive ? "page" : undefined}>
            <NavItemContent item={item} isActive={isActive} />
          </Link>
        ) : (
          <button key={item.id} type="button" className={itemClass(isActive)}>
            <NavItemContent item={item} isActive={isActive} />
          </button>
        );
      })}
    </nav>
  );
};
