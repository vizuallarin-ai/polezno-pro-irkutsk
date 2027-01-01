/** Document-local UI deferral only: no inferred choice, storage, timer or tracking. */
export type ConsentChoice = "pending" | "yes" | "no" | "unavailable";

const deferredDocuments = new WeakSet<Document>();

export function deferAutomaticConsentPrompt(document: Document): void {
  deferredDocuments.add(document);
}

export function isAutomaticConsentPromptDeferred(document: Document): boolean {
  return deferredDocuments.has(document);
}

export function shouldDeferForCoveredForm(
  choice: ConsentChoice | null,
  formCovered: boolean,
): boolean {
  return formCovered && (choice === null || choice === "pending");
}

export function shouldDeferOnConsentInteraction(
  choice: ConsentChoice | null,
  dockPresent: boolean,
  trusted: boolean,
): boolean {
  return trusted && !dockPresent && (choice === null || choice === "pending");
}

export function shouldShowConsentDock({
  enabled,
  choice,
  manualOpen,
  dismissed,
  formCovered,
  autoDeferred,
}: {
  enabled: boolean;
  choice: ConsentChoice | null;
  manualOpen: boolean;
  dismissed: boolean;
  formCovered: boolean;
  autoDeferred: boolean;
}): boolean {
  return enabled && (manualOpen || (
    choice === "pending" && !dismissed && !formCovered && !autoDeferred
  ));
}
