import { Link } from "@tanstack/react-router";
import { ChevronRight, Home } from "lucide-react";
import { Fragment } from "react";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface BreadcrumbsProps {
  items: BreadcrumbItem[];
  className?: string;
}

export function Breadcrumbs({ items, className }: BreadcrumbsProps) {
  // `/comparar` passa a home na lista e o componente a prepende de novo; sem
  // normalizar, a trilha (e o JSON-LD) repetiriam "Início" em duas posições.
  const trilha = items[0]?.label === "Início" && items[0]?.href === "/" ? items.slice(1) : items;
  const all: BreadcrumbItem[] = [{ label: "Início", href: "/" }, ...trilha];

  return (
    <nav aria-label="Navegação estrutural" className={className}>
      <ol className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
        {all.map((item, i) => {
          const isLast = i === all.length - 1;
          return (
            <Fragment key={`${item.label}-${i}`}>
              <li className="flex items-center gap-1.5">
                {i === 0 && <Home className="h-3.5 w-3.5" aria-hidden />}
                {isLast || !item.href ? (
                  <span
                    aria-current={isLast ? "page" : undefined}
                    className={isLast ? "font-medium text-foreground" : ""}
                  >
                    {item.label}
                  </span>
                ) : (
                  <Link to={item.href} className="transition-colors hover:text-foreground">
                    {item.label}
                  </Link>
                )}
              </li>
              {!isLast && <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden />}
            </Fragment>
          );
        })}
      </ol>
    </nav>
  );
}
