import { Notice } from "@/components/ui";

export function Flash({ msg, err }: { msg?: string; err?: string }) {
  if (!msg && !err) return null;
  return (
    <div className="mb-4">
      <Notice tone={err ? "red" : "green"}>{err ?? msg}</Notice>
    </div>
  );
}
