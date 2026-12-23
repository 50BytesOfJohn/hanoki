import { createFileRoute } from "@tanstack/react-router";

import { UseCasePage, useCaseHead } from "#/components/use-case-page";
import { writing } from "#/lib/use-cases";

export const Route = createFileRoute("/writing")({
  head: () => useCaseHead(writing),
  component: () => <UseCasePage page={writing} />,
});
