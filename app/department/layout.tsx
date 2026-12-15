import { Suspense } from "react";
import { ProtectedWorkspace } from "@/src/components/protected-workspace";
import { LoadingState } from "@/src/components/ui";
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<LoadingState fullScreen />}>
      <ProtectedWorkspace portal="department">{children}</ProtectedWorkspace>
    </Suspense>
  );
}
