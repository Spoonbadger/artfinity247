import { redirect } from "next/navigation";

// Old dashboard route. The artist Studio replaced it.
export default async function Page(props: { params: Promise<{ slug: string }> }) {
  const params = await props.params;
  redirect(`/studio/art/${encodeURIComponent(params.slug)}`);
}
