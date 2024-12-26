import { Loader2 } from "lucide-react";

export function LoadingComponent({
  isLoading = true,
  children,
}: {
  isLoading: boolean;
  children: React.ReactNode;
}) {
  return isLoading ? (
    <div className="flex items-center justify-center">
      <Loader2 className="h-24 w-24 animate-spin" />
    </div>
  ) : (
    <>{children}</>
  );
}
