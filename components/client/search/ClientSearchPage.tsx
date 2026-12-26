"use client";

import { Suspense } from "react";
import { useIsPhone } from "@/components/talent-phone/kit";
import { SearchResultsPage } from "@/components/shared/search/SearchResultsPage";
import { useClientSearchProvider } from "@/components/client/search/clientSearchProvider";
import { PcSearch } from "../phone/PcSearch";

/** "See all results" page for the Client app (same engine and provider as the top-bar search). */
/** The results page never shows actions, so sign-out is not needed here. */
const NOOP = () => {};

/** /client/search: the PC_Search phone page on phones, the "See all results" page otherwise. */
export function ClientSearchPage() {
  const phone = useIsPhone();
  if (phone === null) return null;
  return phone ? <PcSearch /> : <DesktopSearch />;
}

function DesktopSearch() {
  const provider = useClientSearchProvider(NOOP);
  return (
    <Suspense fallback={null}>
      <SearchResultsPage provider={provider} />
    </Suspense>
  );
}
