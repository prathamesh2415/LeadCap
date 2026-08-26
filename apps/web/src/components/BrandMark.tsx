"use client";

import Image from "next/image";
import Link from "next/link";
import { BRAND } from "@/lib/saas/constants";
import clsx from "clsx";

export function BrandMark({
  href = "/",
  size = "md",
  showWord = true,
  className,
}: {
  href?: string;
  size?: "sm" | "md" | "lg";
  showWord?: boolean;
  className?: string;
}) {
  const px = size === "sm" ? 28 : size === "lg" ? 44 : 36;
  return (
    <Link href={href} className={clsx("inline-flex items-center gap-2.5", className)}>
      <Image
        src={BRAND.iconPath}
        alt={`${BRAND.name} logo`}
        width={px}
        height={px}
        className="rounded-lg"
        priority
      />
      {showWord && (
        <span className="font-display text-xl text-slate-ink sm:text-2xl">
          {BRAND.name}
          <span className="text-brand">.</span>
        </span>
      )}
    </Link>
  );
}
