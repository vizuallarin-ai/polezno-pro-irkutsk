import { ManagedText } from "@/components/cms/managed-text";
import Link from "next/link";
import { SiteFormLink } from "@/components/contact/messenger-links";
import { SocialIconLink } from "@/components/contact/social-icon-link";
import { socialContactLinks } from "@/lib/social-contact";
import { YANDEX_MAPS_TERMS_URL } from "@/lib/map-config";
import { YANDEX_IKS_COUNTER_URL, YANDEX_WEBMASTER_INFO_URL } from "@/lib/site-links";
import type { SiteSettingsData, SiteContacts } from "@/lib/site-settings";
import { contactsForDisplay, primaryContactLinks } from "@/lib/contact-display";
import type { NavItem } from "@/types/navigation";
import styles from "./footer.module.css";
import { YandexMetrikaHead } from "@/components/analytics/yandex-metrika";

interface FooterProps {
  settings?: SiteSettingsData;
  contact?: SiteContacts;
  primaryLinks: NavItem[];
  moreLinks: NavItem[];
}

export function Footer({ settings, contact: contactProp, primaryLinks, moreLinks }: FooterProps) {
  const name = settings?.projectName || "Полезно про Иркутск";
  const tagline = settings?.footerTagline || "Авторский навигатор по Иркутску";
  const intro = settings?.footerText || "Маршруты, экскурсии и материалы о городе.";
  const contact = contactsForDisplay(contactProp ?? settings?.contact ?? {});
  const phone = primaryContactLinks(contact).find((link) => link.event === "phone_click");
  const { direct, channels } = socialContactLinks(contact, true);
  const links = [...primaryLinks, ...moreLinks];
  const projectLinks = ["about", "guides", "press", "business", "contact"].flatMap((id) => {
    const link = links.find((item) => item.id === id);
    return link ? [link] : [];
  });
  const disclaimer = settings?.socialDisclaimerText ||
    "* Instagram принадлежит компании Meta, признанной экстремистской организацией и запрещённой в РФ.";

  return (
    <footer className={`sh-site-footer ${styles.footer}`} aria-label="Подвал сайта">
      <div className={styles.inner}>
        <div className={styles.main}>
          <div className={styles.identity}>
            <Link href="/" className={styles.name}>{name}</Link>
            <p className={styles.tagline}>{tagline}</p>
            {intro !== tagline && <p className={styles.intro}>{intro}</p>}
            {projectLinks.length > 0 && <nav aria-label="О портале" className={styles.links}>
              {projectLinks.map((link) => <Link key={link.id} href={link.href}>{link.label}</Link>)}
            </nav>}
          </div>
          <section aria-labelledby="footer-contact-title" className={styles.contact}>
            <h2 id="footer-contact-title"><ManagedText field="shared_footer_01" /></h2>
            <div className={styles.links}>
              {phone && <a href={phone.href} className={styles.phone}>{phone.label}</a>}
              <SiteFormLink />
              {direct.map(({ brand, href }) => <SocialIconLink key={brand} brand={brand} href={href} tone="dark" />)}
              {contact.email && <a href={`mailto:${contact.email}`}>{contact.email}</a>}
            </div>
          </section>
          {(channels.length > 0 || contact.vk) && <section aria-labelledby="footer-channels-title" className={styles.channels}>
            <h2 id="footer-channels-title"><ManagedText field="shared_footer_02" /></h2>
            <div className={styles.links}>
              {channels.map(({ brand, href }) => <SocialIconLink key={brand} brand={brand} href={href} tone="dark" />)}
              {contact.vk && <a href={contact.vk} target="_blank" rel="noopener noreferrer">ВКонтакте</a>}
            </div>
            {contact.instagram && <p className={styles.disclaimer}>{disclaimer}</p>}
          </section>}
        </div>
        <div className={styles.legal}>
          <p>© {new Date().getFullYear()} {name}. Все права защищены.</p>
          <div className={styles.legalLinks}>
            <Link href={settings?.leadSettings.privacyPolicyUrl || "/privacy"}>Политика данных</Link>
            <YandexMetrikaHead />
            <a href={YANDEX_MAPS_TERMS_URL} target="_blank" rel="noopener noreferrer">Яндекс Карты API</a>
            <a href={YANDEX_WEBMASTER_INFO_URL} target="_blank" rel="noopener noreferrer"
              aria-label="ИКС Яндекса: индекс качества сайта в Яндекс Вебмастере">
              <span className={styles.counter} aria-hidden="true">
                ИКС Яндекса
                <span className={styles.counterImage} style={{ backgroundImage: `url("${YANDEX_IKS_COUNTER_URL}")` }} />
              </span>
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
