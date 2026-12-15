import { Suspense } from "react";
import { LoadingState } from "@/src/components/ui";
import { notFound, permanentRedirect } from "next/navigation";
import { PortalView } from "@/src/components/portal-view";
import { departmentSections } from "@/src/lib/resources";
export const instant = false;
export function generateStaticParams() {
  return departmentSections.map((section) => ({ section }));
}
async function Section({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (section === "analytics") permanentRedirect("/department/dashboard");
  if (!departmentSections.includes(section)) notFound();
  return <PortalView portal="department" section={section} />;
}
export default function Page({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  return (
    <Suspense fallback={<LoadingState />}>
      <Section params={params} />
    </Suspense>
  );
}
