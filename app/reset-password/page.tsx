import { Suspense } from "react";
import { Login } from "@/src/components/login";
export default function Page() {
  return (
    <Suspense fallback={null}>
      <Login reset />
    </Suspense>
  );
}
