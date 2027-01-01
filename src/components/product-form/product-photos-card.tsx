import { toast } from "sonner";
import { Upload, X } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ALLOWED_IMAGE_MIME, MAX_UPLOAD_BYTES } from "@/lib/portal";
import type { ProductImageState } from "@/hooks/use-product-draft";

/** Limite de fotos por produto, para a grade não virar um catálogo inteiro. */
export const MAX_IMAGES = 10;

type Props = {
  companyId: string;
  images: ProductImageState[];
  onAdd: (novas: ProductImageState[]) => void;
  onRemove: (idx: number) => void;
};

/**
 * Grade de fotos do produto (E158). Recebe estado e callbacks por props; a
 * validação de limite, formato e tamanho na escolha do arquivo é a mesma de
 * antes e roda aqui, antes de qualquer upload.
 */
export function ProductPhotosCard({ companyId, images, onAdd, onRemove }: Props) {
  const handleAddImages = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";

    // Validação NA ESCOLHA do arquivo. Antes o tamanho e o formato só eram
    // checados dentro do `uploadFile`, durante o salvamento — e o produto já
    // tinha sido criado nesse ponto. O vendedor via "Arquivo excede o limite",
    // não sabia que o produto havia sido salvo, e cadastrava de novo.
    const visiveis = images.filter((i) => !i.removed);
    const aceitos: File[] = [];
    for (const file of files) {
      if (visiveis.length + aceitos.length >= MAX_IMAGES) {
        toast.error(`Máximo de ${MAX_IMAGES} fotos por produto.`);
        break;
      }
      if (!ALLOWED_IMAGE_MIME.includes(file.type as (typeof ALLOWED_IMAGE_MIME)[number])) {
        toast.error(`"${file.name}": formato não suportado. Use JPG, PNG, WebP, AVIF ou GIF.`);
        continue;
      }
      if (file.size > MAX_UPLOAD_BYTES) {
        const mb = (MAX_UPLOAD_BYTES / 1024 / 1024).toFixed(0);
        toast.error(`"${file.name}": acima de ${mb} MB.`);
        continue;
      }
      aceitos.push(file);
    }
    if (aceitos.length === 0) return;

    const startOrder = visiveis.length;
    const newOnes: ProductImageState[] = aceitos.map((file, i) => ({
      path: `${companyId}/${crypto.randomUUID()}.${file.name.split(".").pop() ?? "jpg"}`,
      previewUrl: URL.createObjectURL(file),
      sort_order: startOrder + i,
      isNew: true,
      file,
    }));
    onAdd(newOnes);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Fotos do produto</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5">
          {images.map((img, i) =>
            img.removed ? null : (
              <div
                key={i}
                className="group relative aspect-square overflow-hidden rounded-lg border bg-muted"
              >
                {img.previewUrl && (
                  <img
                    loading="lazy"
                    decoding="async"
                    src={img.previewUrl}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                )}
                {i === 0 && (
                  <span className="absolute left-1 top-1 rounded bg-primary px-1.5 py-0.5 text-[10px] font-semibold text-primary-foreground">
                    Capa
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => onRemove(i)}
                  className="absolute right-1 top-1 rounded-full bg-background/90 p-1 opacity-0 shadow transition-opacity group-hover:opacity-100"
                  aria-label="Remover"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ),
          )}
          <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed text-muted-foreground hover:border-primary hover:text-primary">
            <input
              type="file"
              accept="image/*"
              multiple
              className="sr-only"
              onChange={handleAddImages}
            />
            <Upload className="h-5 w-5" />
            <span className="text-xs">Adicionar</span>
          </label>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">A primeira imagem é usada como capa.</p>
      </CardContent>
    </Card>
  );
}
