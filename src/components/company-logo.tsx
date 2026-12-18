import { Building2 } from "lucide-react";

import { mediaUrl } from "@/lib/portal";
import { cn } from "@/lib/utils";

/**
 * Logotipo da empresa, com recuo para o ícone genérico quando não há arquivo.
 *
 * Existe para resolver uma lacuna real: `companies.logo_url` era gravado pelo
 * painel de perfil e selecionado por três telas (listagem de empresas, página
 * do produto, página da empresa), mas só uma delas — e só no bloco de
 * "empresas relacionadas" — chegava a desenhar a imagem. As outras mostravam
 * um `<Building2>` fixo, então o logotipo que o lojista subia simplesmente não
 * aparecia no catálogo.
 *
 * `width` tem de estar na allow-list do proxy de mídia (`src/routes/i.$.ts`):
 * fora dela o parâmetro é ignorado e o original é servido inteiro.
 */
export function CompanyLogo({
  path,
  width = 160,
  className,
  boxClassName,
}: {
  path: string | null | undefined;
  width?: 160 | 240 | 320;
  className?: string;
  boxClassName?: string;
}) {
  const src = mediaUrl("company-assets", path, width);

  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted",
        boxClassName ?? "h-12 w-12",
      )}
    >
      {src ? (
        <img
          loading="lazy"
          decoding="async"
          src={src}
          // Decorativo: o nome da empresa está sempre ao lado, como texto. Um
          // alt repetindo o nome faria o leitor de tela anunciar duas vezes.
          alt=""
          className={cn("h-full w-full object-cover", className)}
        />
      ) : (
        <Building2 className={cn("h-5 w-5 text-muted-foreground", className)} aria-hidden="true" />
      )}
    </div>
  );
}
