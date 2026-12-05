import { Suspense } from "react";
import LegacyRoute from "../legacyRoute";

type CatchAllPageProps = {
  params: Promise<{ segments?: string[] }>;
};

export default async function CatchAllPage({ params }: CatchAllPageProps) {
  const { segments = [] } = await params;

  return (
    <Suspense fallback={<div className="routeLoading" role="status">Loading page...</div>}>
      <LegacyRoute segments={segments} />
    </Suspense>
  );
}
