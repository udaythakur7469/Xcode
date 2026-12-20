import { redirect } from "next/navigation";

type SearchParams = Record<string, string | string[] | undefined>;

const ProblemDetailRedirectPage = async ({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) => {
  const params = new URLSearchParams();

  for (const [key, value] of Object.entries(await searchParams)) {
    if (typeof value === "string") {
      params.set(key, value);
    } else if (Array.isArray(value)) {
      value.forEach((item) => params.append(key, item));
    }
  }

  const query = params.toString();
  redirect(`/problems/problem-detail${query ? `?${query}` : ""}`);
};

export default ProblemDetailRedirectPage;
