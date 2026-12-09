import { createFileRoute } from "@tanstack/react-router";
import { respostaDoSecurityTxt } from "@/lib/security-txt";

export const Route = createFileRoute("/security.txt")({
  server: { handlers: { GET: () => respostaDoSecurityTxt() } },
});
