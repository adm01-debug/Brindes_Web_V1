import type { UseFormReturn } from "react-hook-form";
import { Controller } from "react-hook-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FieldError } from "@/components/product-form/field-error";
import type { ProdutoFormValues } from "@/lib/product-form";

type Categoria = { id: string; name: string; parent_id: string | null };

type Props = {
  form: UseFormReturn<ProdutoFormValues>;
  categories?: Categoria[];
};

/** Card "Informações do produto": nome, categoria e descrições. (E158) */
export function ProductInfoCard({ form, categories }: Props) {
  const {
    register,
    control,
    formState: { errors },
  } = form;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Informações do produto</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="name">Nome</Label>
          <Input
            id="name"
            maxLength={200}
            {...register("name")}
            aria-invalid={!!errors.name}
            aria-describedby={errors.name ? "name-error" : undefined}
          />
          <FieldError id="name" message={errors.name?.message} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="category_id">Categoria</Label>
          <Controller
            control={control}
            name="category_id"
            render={({ field }) => (
              <Select
                value={field.value ?? undefined}
                onValueChange={(v) => field.onChange(v || null)}
              >
                <SelectTrigger id="category_id">
                  <SelectValue placeholder="Selecione..." />
                </SelectTrigger>
                <SelectContent>
                  {categories?.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="short_description">Descrição curta (uma linha)</Label>
          <Textarea
            id="short_description"
            rows={2}
            maxLength={300}
            {...register("short_description")}
            aria-invalid={!!errors.short_description}
            aria-describedby={errors.short_description ? "short_description-error" : undefined}
          />
          <FieldError id="short_description" message={errors.short_description?.message} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="description">Descrição completa</Label>
          <Textarea
            id="description"
            rows={6}
            {...register("description")}
            aria-invalid={!!errors.description}
            aria-describedby={errors.description ? "description-error" : undefined}
          />
          <FieldError id="description" message={errors.description?.message} />
        </div>
      </CardContent>
    </Card>
  );
}
