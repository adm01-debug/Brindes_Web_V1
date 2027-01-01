import type { UseFormReturn } from "react-hook-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ProdutoFormValues } from "@/lib/product-form";

type Props = { form: UseFormReturn<ProdutoFormValues> };

/** Card "Especificações": SKU, material, dimensões, cores e personalização. (E158) */
export function ProductSpecsCard({ form }: Props) {
  const { register } = form;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Especificações</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="sku">SKU (referência do fornecedor)</Label>
          <Input id="sku" placeholder="Ex: PR-1234" {...register("sku")} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="material">Material</Label>
          <Input id="material" placeholder="Ex: Plástico ABS" {...register("material")} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="dimensions">Dimensões</Label>
          <Input id="dimensions" placeholder="Ex: 10 x 5 x 2 cm" {...register("dimensions")} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="colors">Cores (separadas por vírgula)</Label>
          <Input id="colors" placeholder="Ex: Azul, Vermelho, Preto" {...register("colors")} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="customization_options">Opções de personalização</Label>
          <Textarea
            id="customization_options"
            rows={3}
            placeholder="Ex: Logo em silk-screen, gravação a laser..."
            {...register("customization_options")}
          />
        </div>
      </CardContent>
    </Card>
  );
}
