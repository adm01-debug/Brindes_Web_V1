import type { UseFormReturn } from "react-hook-form";
import { Controller } from "react-hook-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { FieldError } from "@/components/product-form/field-error";
import type { ProdutoFormValues } from "@/lib/product-form";

type Props = { form: UseFormReturn<ProdutoFormValues> };

/** Vitrines (ponta de estoque, inusitado), vídeo e o interruptor de ativo (E158). */
export function ProductClassificationCard({ form }: Props) {
  const {
    register,
    control,
    formState: { errors },
  } = form;

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Vitrines e mídia</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-3">
            <Controller
              control={control}
              name="is_clearance"
              render={({ field }) => (
                <Switch id="is_clearance" checked={field.value} onCheckedChange={field.onChange} />
              )}
            />
            <Label htmlFor="is_clearance" className="cursor-pointer">
              Ponta de estoque <span className="text-muted-foreground">(exibe em /ofertas)</span>
            </Label>
          </div>
          <div className="flex items-center gap-3">
            <Controller
              control={control}
              name="is_unusual"
              render={({ field }) => (
                <Switch id="is_unusual" checked={field.value} onCheckedChange={field.onChange} />
              )}
            />
            <Label htmlFor="is_unusual" className="cursor-pointer">
              Brinde inusitado <span className="text-muted-foreground">(exibe em /inusitados)</span>
            </Label>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="video_url">Vídeo do produto (URL)</Label>
            <Input
              id="video_url"
              type="url"
              placeholder="https://www.youtube.com/watch?v=..."
              {...register("video_url")}
              aria-invalid={!!errors.video_url}
              aria-describedby={errors.video_url ? "video_url-error" : undefined}
            />
            <FieldError id="video_url" message={errors.video_url?.message} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="flex items-center gap-3 p-5">
          <Controller
            control={control}
            name="is_active"
            render={({ field }) => (
              <Switch id="is_active" checked={field.value} onCheckedChange={field.onChange} />
            )}
          />
          <Label htmlFor="is_active" className="cursor-pointer">
            Produto ativo (visível no portal)
          </Label>
        </CardContent>
      </Card>
    </>
  );
}
