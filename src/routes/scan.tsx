import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/scan")({
  validateSearch: (search: Record<string, unknown>) => ({
    studentId: typeof search["studentId"] === "string" ? search["studentId"] : undefined,
    token: typeof search["token"] === "string" ? search["token"] : undefined,
  }),
  beforeLoad: ({ search }) => {
    throw redirect({
      to: "/mentor/pair",
      search: (search.studentId && search.token)
        ? { studentId: search.studentId, token: search.token }
        : {},
    });
  },
  component: () => null,
});
