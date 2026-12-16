import Link from "next/link";
import { YANDEX_MAPS_TERMS_URL } from "@/lib/map-config";
import { YANDEX_IKS_COUNTER_URL, YANDEX_WEBMASTER_INFO_URL } from "@/lib/site-links";
import { CityTextureDivider } from "@/components/visual/city-texture-divider";
import type { SiteSettingsData, SiteContacts } from "@/lib/site-settings";
import { contactsForDisplay } from "@/lib/contact-display";
import type { NavItem } from "@/types/navigation";
import { groupMoreNavigationItems } from "@/lib/navigation-presentation";

interface FooterProps {
  settings?: SiteSettingsData;
  contact?: SiteContacts;
  primaryLinks: NavItem[];
  moreLinks: NavItem[];
}

export function Footer({
  settings,
  contact: contactProp,
  primaryLinks,
  moreLinks,
}: FooterProps) {
  const projectName = settings?.projectName || "Полезно про Иркутск";
  const tagline = settings?.footerTagline || "Авторский навигатор по Иркутску";
  const footerText =
    settings?.footerText ||
    "Маршруты, экскурсии и материалы о городе - без туристических штампов.";
  const contact = contactProp ?? contactsForDisplay(settings?.contact ?? {});
  const telegram = contact.telegram;
  const max = contact.max;
  const instagram = settings?.contact.instagram;
  const email = contact.email;
  const disclaimer =
    settings?.socialDisclaimerText ||
    "* Instagram принадлежит компании Meta, признанной экстремистской организацией и запрещённой в РФ.";
  const { groups: moreGroups, baikal } = groupMoreNavigationItems(moreLinks);

  return (
    <footer className="sh-site-footer relative city-texture-pattern" role="contentinfo">
      <div className="sh-site-footer__inner mx-auto max-w-7xl px-6 lg:px-8 py-16 lg:py-20">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-10 xl:gap-8">
          <div className="lg:col-span-2 flex flex-col gap-6">
            <div>
              <Link href="/" className="inline-flex flex-col gap-1 mb-4">
                <span className="text-2xl font-normal tracking-tight text-primary-foreground">
                  {projectName}
                </span>
                <span className="text-sm text-primary-foreground/75 font-light">
                  {tagline}
                </span>
              </Link>
              <p className="text-sm text-primary-foreground/80 leading-relaxed max-w-sm">
                {footerText}
              </p>
              <div className="flex items-center gap-4 mt-6 flex-wrap">
                {telegram && (
                  <a
                    href={telegram}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs uppercase tracking-widest text-primary-foreground/80 hover:text-primary-foreground transition-colors duration-200"
                  >
                    Telegram
                  </a>
                )}
                {max && (
                  <a
                    href={max}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs uppercase tracking-widest text-primary-foreground/80 hover:text-primary-foreground transition-colors duration-200"
                  >
                    MAX
                  </a>
                )}
                {email && (
                  <a
                    href={`mailto:${email}`}
                    className="text-xs uppercase tracking-widest text-primary-foreground/80 hover:text-primary-foreground transition-colors duration-200"
                  >
                    Email
                  </a>
                )}
                {instagram && (
                  <a
                    href={instagram}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs uppercase tracking-widest text-primary-foreground/80 hover:text-primary-foreground transition-colors duration-200"
                  >
                    Instagram*
                  </a>
                )}
                {settings?.contact.vk && (
                  <a
                    href={settings.contact.vk}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs uppercase tracking-widest text-primary-foreground/80 hover:text-primary-foreground transition-colors duration-200"
                  >
                    ВКонтакте
                  </a>
                )}
              </div>

              {instagram && (
                <p className="text-xs leading-relaxed text-primary-foreground/80 mt-4 max-w-md">
                  {disclaimer}
                </p>
              )}
            </div>
          </div>

          <div className="xl:col-span-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <section>
            <h2 className="text-xs uppercase tracking-[.15em] text-primary-foreground/80 mb-4">
              Основные разделы
            </h2>
            <ul className="grid gap-1">
              {primaryLinks.map((link) => (
                <li key={link.id}>
                  <Link
                    href={link.href}
                    className="text-sm text-primary-foreground/85 hover:text-primary-foreground transition-colors duration-200"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
            </section>
            {moreGroups.map((group) => (
              <section key={group.id}>
                <h2 className="text-xs uppercase tracking-[.15em] text-primary-foreground/80 mb-4">
                  {group.label}
                </h2>
                <ul className="grid gap-1">
                  {group.items.map((link) => (
                <li key={link.id}>
                  {link.external ? (
                    <a
                      href={link.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm text-primary-foreground/85 hover:text-primary-foreground transition-colors duration-200"
                    >
                      {link.label}
                    </a>
                  ) : (
                    <Link
                      href={link.href}
                      className="text-sm text-primary-foreground/85 hover:text-primary-foreground transition-colors duration-200"
                    >
                      {link.label}
                    </Link>
                  )}
                </li>
              ))}
                </ul>
              </section>
            ))}
            {baikal ? (
              <section className="rounded-[1rem_.4rem_1rem_.4rem] border border-white/20 bg-white/10 px-4 py-3">
                <h2 className="text-xs uppercase tracking-[.15em] text-primary-foreground/80 mb-2">Байкал</h2>
                {baikal.external ? (
                  <a href={baikal.href} target="_blank" rel="noopener noreferrer" className="text-sm font-medium">{baikal.label}</a>
                ) : <Link href={baikal.href} className="text-sm font-medium">{baikal.label}</Link>}
              </section>
            ) : null}
            <section>
              <h2 className="text-xs uppercase tracking-[.15em] text-primary-foreground/80 mb-4">Контакты</h2>
              <Link href="/contact" className="text-sm">Связаться с Алёной</Link>
            </section>
          </div>
        </div>

        <CityTextureDivider className="mt-16 mb-8 opacity-30" />

        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <p className="text-xs text-primary-foreground/40">
              © {new Date().getFullYear()} {projectName}. Все права защищены.
            </p>
            <a
              href={YANDEX_WEBMASTER_INFO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block shrink-0 opacity-80 hover:opacity-100 transition-opacity duration-200"
              aria-label="Индекс качества сайта (ИКС) в Яндекс Вебмастере"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={YANDEX_IKS_COUNTER_URL}
                width={88}
                height={31}
                alt="ИКС - индекс качества сайта в Яндексе"
                className="rounded-lg"
              />
            </a>
          </div>
          <div className="flex items-center gap-6 flex-wrap">
            <Link
              href={settings?.leadSettings.privacyPolicyUrl || "/privacy"}
              className="text-xs text-primary-foreground/65 hover:text-primary-foreground transition-colors duration-200"
            >
              Политика данных
            </Link>
            <a
              href={YANDEX_MAPS_TERMS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-primary-foreground/65 hover:text-primary-foreground transition-colors duration-200"
            >
              Яндекс Карты API
            </a>
            {email && (
              <a
                href={`mailto:${email}`}
                className="text-xs text-primary-foreground/65 hover:text-primary-foreground transition-colors duration-200"
              >
                {email}
              </a>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
}
