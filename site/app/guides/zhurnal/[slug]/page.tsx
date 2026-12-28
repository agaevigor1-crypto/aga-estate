import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Cover, HousePicture, PlanPicture } from "../Art";
import { articles, journalPath, journalUpdated } from "../journal";

const siteUrl = "https://www.agaestate.uz";
type Props = { params: Promise<{ slug: string }> };
const find = async (params: Props["params"]) => { const { slug } = await params; return articles.find((article) => article.slug === slug); };

export const dynamicParams = false;
export const generateStaticParams = () => articles.map(({ slug }) => ({ slug }));
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const article = await find(params);
  if (!article) return {};
  const { title, description, slug } = article;
  return { title, description, alternates: { canonical: journalPath + "/" + slug }, openGraph: { type: "article", url: siteUrl + journalPath + "/" + slug, title, description } };
}

function Points({ title, items, good }: { title: string; items: string[]; good: boolean }) {
  return <div className={"rounded-xl p-4 " + (good ? "bg-emerald-50" : "bg-amber-50")}>
    <h3 className={"font-bold " + (good ? "text-emerald-900" : "text-amber-950")}>{title}</h3>
    <ul className="mt-2 list-disc space-y-1 pl-5 leading-6 text-[#3b2830]">{items.map((item) => <li key={item}>{item}</li>)}</ul>
  </div>;
}

export default async function ArticlePage({ params }: Props) {
  const article = await find(params);
  if (!article) notFound();
  const { slug, title, description, intro, art, blocks, note, links } = article;
  const url = siteUrl + journalPath + "/" + slug;
  const organization = { "@id": siteUrl + "/#organization" };
  const data = [
    { "@context": "https://schema.org", "@type": "Article", headline: title, description, mainEntityOfPage: url, datePublished: journalUpdated, dateModified: journalUpdated, inLanguage: "ru-UZ", author: organization, publisher: organization },
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [["Главная", siteUrl], ["Полезное и нужное", siteUrl + "/guides"], ["Журнал", siteUrl + journalPath], [title, url]].map(([name, item], index) => ({ "@type": "ListItem", position: index + 1, name, item })) },
  ];
  return <main lang="ru" className="min-h-screen bg-[#faf7f7] text-[#25171d]">
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
      <Link href={journalPath} className="inline-flex min-h-11 items-center font-semibold text-[#781e38] hover:underline">Журнал A.G.A. ESTATE</Link>
      <h1 className="text-3xl font-bold leading-tight sm:text-5xl">{title}</h1>
      <p className="mt-4 max-w-2xl text-lg leading-8 text-[#4b3540]">{intro}</p>
      {typeof art === "string" && art !== "plan" && <Cover art={art} className="mt-6 aspect-[2/1] w-full rounded-2xl" />}
      <nav aria-label="Содержание" className="mt-6 flex flex-wrap gap-2">
        {blocks.map(({ id, title: name }) => <a key={id} href={"#" + id} className="flex min-h-11 items-center rounded-full border border-[#dccbd2] bg-white px-4 text-sm font-semibold text-[#781e38]">{name}</a>)}
      </nav>
      {blocks.map((block) => {
        const picture = block.house ? <HousePicture house={block.house} className="w-full rounded-xl" /> : block.plan ? <PlanPicture plan={block.plan} title={block.title} /> : null;
        return <section key={block.id} aria-labelledby={block.id} className="mt-6 rounded-2xl border border-[#e8dce0] bg-white p-5 sm:p-6">
          <div className={picture ? "grid gap-5 md:grid-cols-[17rem_minmax(0,1fr)]" : ""}>
            {picture && <div>{picture}</div>}
            <div>
              <h2 id={block.id} className="scroll-mt-64 text-2xl font-bold lg:scroll-mt-36">{block.title}</h2>
              {block.aka && <p className="mt-1 text-sm leading-6 text-[#65515a]">В объявлениях: {block.aka}</p>}
              {block.facts && <dl className="mt-3 divide-y divide-[#eee5e7]">{block.facts.map(([label, value]) => <div key={label} className="grid grid-cols-[8.5rem_minmax(0,1fr)] gap-3 py-2 leading-6"><dt className="text-[#59454d]">{label}</dt><dd className="font-semibold">{value}</dd></div>)}</dl>}
              {block.text?.map((text) => <p key={text} className="mt-3 leading-7 text-[#4b3540]">{text}</p>)}
            </div>
          </div>
          {(block.pros || block.cons) && <div className={"mt-4 grid gap-3 " + (block.pros && block.cons ? "sm:grid-cols-2" : "")}>
            {block.pros && <Points title="Плюсы" items={block.pros} good />}
            {block.cons && <Points title="Минусы" items={block.cons} good={false} />}
          </div>}
          {block.check && <p className="mt-4 rounded-xl bg-[#f7eef1] p-4 leading-7"><strong className="text-[#781e38]">Проверьте: </strong>{block.check}</p>}
        </section>;
      })}
      {note && <p className="mt-6 leading-7 text-[#4b3540]">{note}</p>}
      <div className="mt-8 grid gap-3 sm:grid-cols-2">
        <Link href="/catalog" className="flex min-h-14 items-center rounded-xl bg-[#781e38] px-5 font-semibold text-white hover:bg-[#651b2d]">Смотреть квартиры</Link>
        <a href="https://t.me/+998887519999" target="_blank" rel="noopener noreferrer" className="flex min-h-14 items-center rounded-xl border border-[#781e38] bg-white px-5 font-semibold text-[#781e38]">Спросить в Telegram</a>
      </div>
      <h2 className="mt-10 text-2xl font-bold">Читайте ещё</h2>
      <ul className="mt-3 divide-y divide-[#eee5e7] rounded-2xl border border-[#e8dce0] bg-white px-4">
        {articles.filter((other) => other.slug !== slug).map((other) => <li key={other.slug}><Link href={journalPath + "/" + other.slug} className="flex items-center gap-4 py-3 font-semibold hover:text-[#781e38]"><Cover art={other.art} className="h-14 w-20 shrink-0 rounded-lg" />{other.title}</Link></li>)}
      </ul>
      {links.length > 0 && <p className="mt-6 flex flex-wrap gap-x-4 gap-y-1 text-sm">{links.map(([label, href]) => <a key={href} href={href} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#781e38] underline underline-offset-4">{label} ↗</a>)}</p>}
      <p className="mt-4 max-w-3xl text-sm leading-6 text-[#65515a]">Это практические советы, а не техническое заключение. Состояние конкретного дома проверяет инженер, документы — нотариус или юрист.</p>
    </div>
  </main>;
}
