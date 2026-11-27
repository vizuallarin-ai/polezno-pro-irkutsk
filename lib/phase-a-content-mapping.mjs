/** Stable approved owner pack to Payload document mapping shared by seed/import flows. */
export function mapExcursionToPayload(excursion, pack) {
  return {
    ownerContentId: excursion.ownerContentId,
    sourceReference: excursion.provenance?.source ?? pack.source ?? undefined,
    title: excursion.title ?? "",
    slug: excursion.slug ?? "",
    status: "draft",
    format: excursion.format ?? "walking",
    shortDescription: excursion.shortDescription ?? "",
    fullDescription: excursion.fullDescription,
    duration: excursion.durationMinutes,
    durationText: excursion.durationText,
    groupSize: excursion.groupSize,
    meetingPoint: excursion.meetingPoint,
    transport: excursion.transport,
    priceOnRequest: excursion.priceOnRequest ?? false,
    price: excursion.price?.amount,
    pricingDetails: excursion.pricingDetails,
    pricingOptions: excursion.pricingOptions,
    bookingCta: "Записаться на экскурсию",
    ownerTermsConfirmed: excursion.ownerConfirmed === true && pack.ownerConfirmedAt != null,
    includes: excursion.included?.map((item) => ({ item })),
    excludes: excursion.notIncluded?.map((item) => ({ item })),
    isFeatured: false,
    showInRoutesPage: true,
  };
}

export function mapBusinessServiceToPayload(direction) {
  return {
    businessServiceId: direction.id,
    slug: direction.slug,
    number: direction.number,
    taskType: direction.taskType,
    status: "draft",
    title: direction.title,
    subtitle: direction.subtitle,
    description: direction.description,
    conditions: direction.conditions,
    tagsText: direction.tags.join("\n"),
    examplesText: direction.examples.join("\n"),
  };
}
