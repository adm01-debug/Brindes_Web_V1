import { SITE_URL } from "@/lib/site-url";
import type { BreadcrumbItem } from "@/components/breadcrumbs";

/** Gera o JSON-LD BreadcrumbList para uso em `head().scripts`. */
export function breadcrumbJsonLd(items: BreadcrumbItem[]) {
  const all = [{ label: "Início", href: "/" }, ...items];
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: all.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.label,
      ...(it.href ? { item: `${SITE_URL}${it.href}` } : {}),
    })),
  };
}
