import { Tag } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Ícone de categoria da vitrine.
 *
 * `categories.icon` é "emoji ou texto" — é assim que o formulário do admin
 * descreve o campo (`painel.admin.categorias.tsx`), e é o que o vendedor
 * preenche. Até aqui as duas páginas públicas renderizavam um `<Tag>` fixo e
 * ignoravam o valor gravado: o dado existia, era editável e não aparecia em
 * lugar nenhum.
 *
 * Texto comprido (mais de 4 code units, o que já cobre emoji composto) sai
 * menor e truncado, para não estourar o círculo que o recebe.
 */
export function CategoryIcon({
  icon,
  size = "md",
}: {
  icon: string | null | undefined;
  size?: "md" | "lg";
}) {
  const glyph = (icon ?? "").trim();
  const fallback = size === "lg" ? "h-6 w-6" : "h-5 w-5";

  if (!glyph) return <Tag aria-hidden="true" className={fallback} />;

  const grande = glyph.length <= 4;
  return (
    <span
      aria-hidden="true"
      className={cn(
        "select-none leading-none",
        size === "lg" && "max-w-full",
        grande ? (size === "lg" ? "text-xl" : "text-lg") : "truncate text-[11px] font-semibold",
      )}
    >
      {glyph}
    </span>
  );
}
