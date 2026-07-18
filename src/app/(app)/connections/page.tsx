import { redirect } from "next/navigation";

export default async function ConnectionsPage({
  searchParams,
}: {
  searchParams: Promise<{ schwab?: string }>;
}) {
  const params = await searchParams;
  redirect(
    params.schwab
      ? `/accounts?schwab=${encodeURIComponent(params.schwab)}`
      : "/accounts",
  );
}
