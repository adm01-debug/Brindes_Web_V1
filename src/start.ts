import { createStart, createMiddleware } from "@tanstack/react-start";

import { errorResponse } from "./lib/error-page";
import { attachSupabaseAuth } from "@/integrations/supabase/auth-attacher";

const errorMiddleware = createMiddleware().server(async ({ next }) => {
  try {
    return await next();
  } catch (error) {
    if (error != null && typeof error === "object" && "statusCode" in error) {
      throw error;
    }
    console.error(error);
    // 503 + Retry-After quando a falha é dependência externa fora do ar;
    // 500 só para defeito nosso. Ver src/lib/error-page.ts.
    return errorResponse(error);
  }
});

export const startInstance = createStart(() => ({
  functionMiddleware: [attachSupabaseAuth],
  requestMiddleware: [errorMiddleware],
}));
