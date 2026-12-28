import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PassportPartnerDetails } from "@/components/passport/passport-partner-card";
import styles from "@/components/passport/passport-partner.module.css";
import { getPublishedPassportData } from "@/lib/passport-public-data";
import { partnerDetailHref, selectPublishedPartner, passportPartnerReturnHref } from "@/lib/passport-partner-presentation";
import { sectionMetadata } from "@/lib/seo-metadata";
import { formatPublicTextFields } from "@/lib/typography/russian";

export const dynamic = "force-dynamic";
export const revalidate = 0;
type Props = { params: Promise<{ id: string }> };
async function publishedPartner(id: string) {
  if (!partnerDetailHref(id)) return null;
  const data = await getPublishedPassportData();
  return data ? selectPublishedPartner(data.partners, id) : null;
}
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const partner = await publishedPartner(id);
  if (!partner) return { robots: { index: false, follow: false } };
  return sectionMetadata(partnerDetailHref(id)!, {
    title: partner.name + " | Паспорт путешественника",
    description: partner.description || "Партнёр паспорта путешественника в Иркутске",
    robots: { index: true, follow: true },
  });
}
export default async function PartnerPage({ params }: Props) {
  const { id } = await params;
  const data = await getPublishedPassportData();
  const partner = data ? selectPublishedPartner(data.partners,id) : null;
  if (!partner || !data) notFound();
  return <div className="pt-24 sh-template" data-sh-template="passport">
    <section className={styles.detailPage}>
      <a className="sh-button sh-button--secondary self-start justify-self-start" href={passportPartnerReturnHref(data.partners,id)}>К партнёрам паспорта</a>
      <PassportPartnerDetails partner={formatPublicTextFields(partner)} detail />
    </section>
  </div>;
}
