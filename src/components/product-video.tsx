import { ExternalLink, PlayCircle } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { isHttpUrl } from "@/lib/safe-url";
import { toEmbedUrl } from "@/lib/video-embed";

export function ProductVideo({ url, title }: { url: string | null | undefined; title: string }) {
  if (!url) return null;
  const embed = toEmbedUrl(url);

  return (
    <Card>
      <CardContent className="p-4 sm:p-5">
        <h2 className="mb-3 flex items-center gap-2 text-base font-semibold">
          <PlayCircle className="h-4 w-4 text-primary" aria-hidden />
          Vídeo do produto
        </h2>
        {embed ? (
          <div className="aspect-video w-full overflow-hidden rounded-lg bg-muted">
            <iframe
              src={embed.url}
              title={`Vídeo de ${title}`}
              loading="lazy"
              className="h-full w-full border-0"
              allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />
          </div>
        ) : isHttpUrl(url) ? (
          /*
            Provedor não reconhecido: nada de iframe, mas o link externo é
            legítimo. O `isHttpUrl` é a segunda barreira — sem ele, um
            `video_url` com esquema `javascript:` gravado por um vendedor
            viraria XSS armazenado no clique de qualquer comprador, porque o
            `.url()` do Zod aceitava esse valor na gravação.
          */
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
          >
            Assistir ao vídeo <ExternalLink className="h-3.5 w-3.5" aria-hidden />
          </a>
        ) : (
          <p className="text-sm text-muted-foreground">Vídeo indisponível.</p>
        )}
      </CardContent>
    </Card>
  );
}
