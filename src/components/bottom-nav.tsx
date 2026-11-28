"use client";

import { cn } from "@/lib/utils";
import { BarChart3, Home, PiggyBank } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

type NavItem = "caixa" | "relatorio" | "financas" | "caderninho";

const NAV_ITEMS: { id: NavItem; label: string; icon: typeof Home; href?: string }[] = [
  { id: "caixa", label: "Hoje", icon: Home, href: "/" },
  { id: "relatorio", label: "Relatório", icon: BarChart3, href: "/relatorio" },
  { id: "financas", label: "Finanças", icon: PiggyBank, href: "/financas" },
];

const itemClass = (isActive: boolean) =>
  cn(
    "flex flex-1 flex-col items-center gap-1 py-1",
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
        "flex flex-1 flex-col items-center gap-1 py-1",
        isActive ? "rounded-md bg-brand-blue/50" : "text-white/50",
      )}
    >
      <Icon className={`h-6 w-6 stroke-2 ${isActive ? "text-white" : ""}`} />
      <span
        className={cn(
          "text-[10px] tracking-regular",
          isActive ? "font-bold text-white px-2" : "font-bold",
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
      item.href === "/"
        ? pathname === "/"
        : item.href && pathname.startsWith(item.href),
    )?.id ?? "caixa";
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-20 mx-auto flex w-full max-w-md items-center justify-around border-t border-white px-3 bg-brand-blue"
      aria-label="Navegação principal"
    >
      {NAV_ITEMS.map((item) => {
        const isActive = item.id === active;

        return item.href ? (
          <Link
            key={item.id}
            href={item.href}
            aria-current={isActive ? "page" : undefined}
            className={itemClass(isActive)}
          >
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
