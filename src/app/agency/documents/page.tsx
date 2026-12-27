import { Suspense } from "react";
import { agencyLinks, Frame } from "@/components/area";
import { DocumentList } from "@/components/documents";
import { en } from "@/content/en";
import { requireAgency } from "@/lib/agency/membership";

async function Content() {
  const { agency, isOwner, suspended } = await requireAgency();
  return (
    <Frame title={en.documents.title} links={agencyLinks}>
      <p>{en.documents.replaceNote}</p>
      <DocumentList agencyId={agency.id} canUpload={isOwner && !suspended} />
    </Frame>
  );
}

export default function DocumentsPage() {
  return (
    <Suspense>
      <Content />
    </Suspense>
  );
}
