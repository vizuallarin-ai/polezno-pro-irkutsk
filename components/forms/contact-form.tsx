"use client";

import { LeadForm, type LeadFormProps } from "@/components/forms/lead-form";

type ContactFormProps = Pick<
  LeadFormProps,
  | "consentText"
  | "consentVersion"
  | "privacyPolicyUrl"
  | "eventSlug"
  | "serviceType"
  | "sourceSlug"
  | "sourceTitle"
  | "sourceBlock"
  | "defaultRequestType"
  | "defaultMessage"
  | "routeContext"
  | "excursionSlug"
  | "excursionTitle"
  | "materialContext"
  | "productContext"
  | "arPostcardContext"
  | "photoContext"
  | "showDate"
  | "showPeopleCount"
  | "showFormat"
  | "submitLabel"
  | "fallbackContact"
>;

export function ContactForm({
  consentText,
  consentVersion,
  privacyPolicyUrl,
  eventSlug,
  serviceType,
  sourceSlug,
  sourceTitle,
  sourceBlock = "contact-page",
  defaultRequestType = "general_contact",
  defaultMessage,
  routeContext,
  excursionSlug,
  excursionTitle,
  materialContext,
  productContext,
  arPostcardContext,
  photoContext,
  showDate = false,
  showPeopleCount = false,
  showFormat = false,
  submitLabel = "Подобрать мне прогулку",
  fallbackContact,
}: ContactFormProps) {
  return (
    <LeadForm
      id="contact-lead-form"
      variant="contact"
      sourceType="contact"
      eventSlug={eventSlug}
      serviceType={serviceType}
      sourceSlug={sourceSlug}
      sourceTitle={sourceTitle}
      sourceBlock={sourceBlock}
      defaultRequestType={defaultRequestType}
      defaultMessage={defaultMessage}
      routeContext={routeContext}
      excursionSlug={excursionSlug}
      excursionTitle={excursionTitle}
      materialContext={materialContext}
      productContext={productContext}
      arPostcardContext={arPostcardContext}
      photoContext={photoContext}
      showDate={showDate}
      showPeopleCount={showPeopleCount}
      showFormat={showFormat}
      submitLabel={submitLabel}
      consentText={consentText}
      consentVersion={consentVersion}
      privacyPolicyUrl={privacyPolicyUrl}
      requireConsent
      fallbackContact={fallbackContact}
    />
  );
}
