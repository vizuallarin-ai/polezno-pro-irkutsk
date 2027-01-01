import { headingByDefault } from "@/lib/public-headings";
import { ManagedText } from "@/components/cms/managed-text";
import { formatRussianText } from "@/lib/typography/russian";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { getSiteSettings } from "@/lib/site-settings";
import { LeadForm } from "@/components/forms/lead-form";
import { MessengerLinks } from "@/components/contact/messenger-links";
import {
  CTA_VARIANT_COPY,
  type CtaVariant,
  type RequestType,
} from "@/lib/leads-constants";

export interface ContactCtaSectionProps {
  variant?: CtaVariant | "route_detail" | "photo_detail" | "explore" | "maker";
  title?: string;
  description?: string;
  primaryCtaLabel?: string;
  sourceType?: string;
  sourceSlug?: string;
  sourceTitle?: string;
  sourceId?: string;
  sourceBlock?: string;
  compact?: boolean;
  showMessengers?: boolean;
  showForm?: boolean;
  messengersOnly?: boolean;
  defaultRequestType?: RequestType;
  defaultMessage?: string;
  routeContext?: { id?: string; slug?: string; title?: string };
  productContext?: {
    id?: string;
    slug?: string;
    title?: string;
    makerId?: string;
  };
  materialContext?: { id?: string; slug?: string; title?: string };
  photoContext?: { id?: string; title?: string };
  arPostcardContext?: { id?: string; slug?: string; title?: string };
  className?: string;
  formId?: string;
}

export async function ContactCtaSection({
  variant = "default",
  title,
  description,
  primaryCtaLabel,
  sourceType,
  sourceSlug,
  sourceTitle,
  sourceId,
  sourceBlock = "cta_section",
  compact = false,
  showMessengers = true,
  showForm = true,
  messengersOnly = false,
  defaultRequestType,
  defaultMessage,
  routeContext,
  productContext,
  materialContext,
  photoContext,
  arPostcardContext,
  className,
  formId,
}: ContactCtaSectionProps) {
  const settings = await getSiteSettings();
  const copyKey = variant in CTA_VARIANT_COPY ? variant : "default";
  const copy = CTA_VARIANT_COPY[copyKey as keyof typeof CTA_VARIANT_COPY];
  const resolvedTitle = title || copy.title;
  const resolvedDescription = description || copy.description;
  const resolvedRequestType = defaultRequestType || copy.defaultRequestType;
  const resolvedSourceType = sourceType || variant;
  const useCompact = true;
  const showLeadForm = showForm && !messengersOnly;

  return (
    <section
      className={cn(
        "sh-contact-cta border-t border-border/70 surface-quiet section-pad",
        className
      )}
      data-contact-options={showMessengers || undefined}
      aria-labelledby={`cta-${resolvedSourceType}`}
    >
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        <div
          className={cn(
            "grid min-w-0 grid-cols-1 gap-12 lg:gap-20",
            showLeadForm ? "lg:grid-cols-2 lg:items-start" : "max-w-2xl"
          )}
        >
          <div className="min-w-0 [overflow-wrap:anywhere]">
            <p className="type-eyebrow text-muted-foreground mb-5">
              {variant === "business"
                ? "Для бизнеса"
                : variant === "route" || variant === "route_detail"
                  ? "Пройти с Алёной"
                  : variant === "ar_postcard" ? "AR-открытки"
                  : variant === "souvenir" ? "Сувениры"
                  : "Подобрать мне прогулку"}
            </p>
            <h2
              id={`cta-${resolvedSourceType}`}
              className="type-section-title text-foreground mb-5 max-w-[14ch]"
            >
              <ManagedText field={headingByDefault("cta", "heading", resolvedTitle)} fallback={resolvedTitle} />
            </h2>
            <p className="type-lead text-muted-foreground mb-8 max-w-md text-pretty">
              <ManagedText field={headingByDefault("cta", "subtitle", resolvedDescription)} fallback={resolvedDescription} />
            </p>

            {showMessengers && (
              <div className="flex flex-col gap-3">
                <p className="type-eyebrow text-muted-foreground">
                  <ManagedText field="contact_contactctasect_01" />
                </p>
                <MessengerLinks
                  formHref={formId ? `#${formId}` : showLeadForm ? `#lead-${resolvedSourceType}` : variant === "business" ? "#business-form" : undefined}
                  contact={settings.contact}
                  sourceType={resolvedSourceType}
                  sourceBlock={sourceBlock}
                  layout={useCompact ? "row" : "column"}
                />
              </div>
            )}

            {variant === "photo" && (
              <Link
                href="/explore/photos/submit"
                className="sh-button sh-button--secondary mt-6 max-w-full"
              >
                {primaryCtaLabel || copy.primaryCtaLabel}
              </Link>
            )}
          </div>

          {showLeadForm && (
            <div className="sh-contact-card min-w-0 max-w-full bg-card/80 py-6 px-[min(1.5rem,24px)] sm:py-8 sm:px-[min(2rem,32px)] lg:py-10 lg:px-[min(2.5rem,40px)]">
              <LeadForm
                className="min-w-0 max-w-full [overflow-wrap:anywhere] [&_input]:min-w-0 [&_select]:min-w-0 [&_textarea]:min-w-0 [&_a]:min-w-0 [&_a]:max-w-full [&_a]:whitespace-normal [&_a]:[overflow-wrap:anywhere] [&_.sh-form-disclosure>button]:min-w-0 [&_.sh-form-disclosure>button]:whitespace-normal [&_.sh-form-disclosure>button]:[overflow-wrap:anywhere] [&_.sh-form-disclosure>button]:px-[min(1rem,16px)] [&_.sh-form-disclosure>button>svg]:shrink-0 [&_[role=checkbox]~div]:min-w-0 [&_label.leading-none]:leading-normal"
                id={formId || "lead-" + resolvedSourceType}
                variant="compact"
                sourceType={resolvedSourceType}
                sourceSlug={sourceSlug}
                sourceTitle={
                  sourceTitle ||
                  routeContext?.title ||
                  productContext?.title ||
                  arPostcardContext?.title || resolvedTitle
                }
                sourceId={sourceId}
                sourceBlock={sourceBlock}
                defaultRequestType={resolvedRequestType}
                defaultMessage={defaultMessage}
                routeContext={routeContext}
                productContext={productContext}
                materialContext={materialContext}
                photoContext={photoContext}
                arPostcardContext={arPostcardContext}
                showDate={variant === "route" || variant === "route_detail"}
                showPeopleCount={
                  variant === "route" || variant === "route_detail"
                }
                submitLabel={primaryCtaLabel || copy.primaryCtaLabel}
                consentText={settings.leadSettings.consentText}
                consentVersion={settings.leadSettings.consentVersion}
                privacyPolicyUrl={settings.leadSettings.privacyPolicyUrl}
                requireConsent
                fallbackContact={settings.contact}
              />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
