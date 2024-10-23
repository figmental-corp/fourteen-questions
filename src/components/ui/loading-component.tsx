import { Loader2 } from "lucide-react";

export function LoadingComponent() {
  return (
    <div className="flex items-center justify-center">
      <Loader2 className="h-24 w-24 animate-spin" />
    </div>
  );
}
