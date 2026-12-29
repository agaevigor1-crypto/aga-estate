import Link from "next/link";
import { landingPath, landings } from "../lib/landing";

/** Ссылки на страницы под частые запросы: чтобы их находили и люди, и поисковики. */
export default function LandingLinks({ current, className = "" }: { current?: string; className?: string }) {
  return (
    <ul className={"flex flex-wrap gap-2 " + className}>
      {landings.filter(({ slug }) => slug !== current).map(({ slug, short }) => (
        <li key={slug}>
          <Link href={`${landingPath}/${slug}`} className="inline-flex min-h-11 items-center rounded-full border border-[#d9c3ca] bg-white px-4 text-sm font-semibold text-[#781e38] hover:border-[#781e38]">{short}</Link>
        </li>
      ))}
    </ul>
  );
}
