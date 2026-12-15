import Link from "next/link";
import MortgageProgramAdmin from "./MortgageProgramAdmin";

export const metadata = { title: "Ипотечные программы · Админка" };

export default function MortgageAdminPage() {
  return <><div className="bg-[#28171e] px-5 py-3 text-white"><Link href="/admin">← Кабинет администратора · A.G.A. Estate</Link></div><MortgageProgramAdmin /></>;
}
