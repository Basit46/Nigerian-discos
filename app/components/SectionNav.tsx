"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const SECTIONS = [
  {
    href: "/",
    label: "DISCOs",
    active: (path: string) => !path.startsWith("/gencos"),
  },
  {
    href: "/gencos",
    label: "GENCOs",
    active: (path: string) => path.startsWith("/gencos"),
  },
];

const SectionNav = () => {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Sections"
      className="grid grid-cols-2 border border-black text-[12px]"
    >
      {SECTIONS.map(({ href, label, active }) => {
        const isActive = active(pathname);
        return (
          <Link
            key={href}
            href={href}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "py-2 text-center tracking-wider transition-colors",
              isActive ? "bg-black text-white" : "hover:bg-gray-100",
            )}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
};

export default SectionNav;
