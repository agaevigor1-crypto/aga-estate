import Link from "next/link";
import { landingPath, landings } from "../lib/landing";

const pill = "inline-flex min-h-11 items-center rounded-full border border-[#d9c3ca] bg-white px-4 text-sm font-semibold text-[#781e38] hover:border-[#781e38]";

/** Ссылки на страницы под частые запросы: чтобы их находили и люди, и поисковики. */
export default function LandingLinks({ current, className = "" }: { current?: string; className?: string }) {
  return (
    <ul className={"flex flex-wrap gap-2 " + className}>
      {/* Новостройки по решению владельца ведут в общий каталог, отдельной страницы нет. */}
      <li><Link href="/catalog?category=newbuild" className={pill}>Новостройки</Link></li>
      {landings.filter(({ slug }) => slug !== current).map(({ slug, short }) => (
        <li key={slug}>
          <Link href={`${landingPath}/${slug}`} className={pill}>{short}</Link>
        </li>
      ))}
    </ul>
  );
}
