import type { UseFormReturn } from "react-hook-form";
import { Controller } from "react-hook-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { precioLeitura } from "@/components/product-form/price-reading";
import { FieldError } from "@/components/product-form/field-error";
import type { ProdutoFormValues } from "@/lib/product-form";

type Props = {
  form: UseFormReturn<ProdutoFormValues>;
  priceOnRequest: boolean;
  precoDigitado: string | undefined;
  promoDigitado: string | undefined;
};

/** Campos de preço, promoção, pedido mínimo e prazo (E158). */
export function ProductPriceCard({ form, priceOnRequest, precoDigitado, promoDigitado }: Props) {
  const {
    register,
    control,
    formState: { errors },
  } = form;
  const precoLido = precioLeitura(precoDigitado);
  const promoLido = precioLeitura(promoDigitado);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Preço e pedido</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center gap-3">
          <Controller
            control={control}
            name="price_on_request"
            render={({ field }) => (
              <Switch
                id="price_on_request"
                checked={field.value}
                onCheckedChange={field.onChange}
              />
            )}
          />
          <Label htmlFor="price_on_request" className="cursor-pointer">
            Preço sob consulta
          </Label>
        </div>
        {!priceOnRequest && (
          <div className="space-y-1.5">
            <Label htmlFor="price">Preço (R$)</Label>
            <Input
              id="price"
              type="text"
              inputMode="decimal"
              placeholder="Ex: 15.90"
              {...register("price")}
              aria-invalid={!!errors.price}
              aria-describedby={errors.price ? "price-error price-lido" : "price-lido"}
            />
            <FieldError id="price" message={errors.price?.message} />
            <p id="price-lido" className="text-xs text-muted-foreground" aria-live="polite">
              {precoDigitado?.trim()
                ? precoLido
                  ? `Vai salvar ${precoLido}.`
                  : "Não entendi este valor. Use, por exemplo, 1.500,50."
                : null}
            </p>
          </div>
        )}
        {!priceOnRequest && (
          <div className="space-y-1.5">
            <Label htmlFor="promo_price">Preço promocional (R$)</Label>
            <Input
              id="promo_price"
              type="text"
              inputMode="decimal"
              placeholder="Ex: 12.90"
              {...register("promo_price")}
              aria-invalid={!!errors.promo_price}
              aria-describedby={
                errors.promo_price ? "promo_price-error promo_price-lido" : "promo_price-lido"
              }
            />
            <FieldError id="promo_price" message={errors.promo_price?.message} />
            <p id="promo_price-lido" className="text-xs text-muted-foreground" aria-live="polite">
              {promoDigitado?.trim()
                ? promoLido
                  ? `Vai salvar ${promoLido}.`
                  : "Não entendi este valor. Use, por exemplo, 1.500,50."
                : null}
            </p>
            <p className="text-xs text-muted-foreground">
              Se preenchido, o produto aparece em <strong>/ofertas</strong> com o desconto calculado
              automaticamente.
            </p>
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="min_order_quantity">Pedido mínimo</Label>
            <Input
              id="min_order_quantity"
              type="number"
              min={1}
              {...register("min_order_quantity")}
              aria-invalid={!!errors.min_order_quantity}
              aria-describedby={errors.min_order_quantity ? "min_order_quantity-error" : undefined}
            />
            <FieldError id="min_order_quantity" message={errors.min_order_quantity?.message} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="production_time_days">Prazo de produção (dias)</Label>
            <Input
              id="production_time_days"
              type="number"
              min={1}
              {...register("production_time_days")}
              aria-invalid={!!errors.production_time_days}
              aria-describedby={
                errors.production_time_days ? "production_time_days-error" : undefined
              }
            />
            <FieldError id="production_time_days" message={errors.production_time_days?.message} />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
