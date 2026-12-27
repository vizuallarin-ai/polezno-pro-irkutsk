"use client";

import { useId, useRef } from "react";
import { X } from "lucide-react";
import { PublicInfoIcon } from "./public-info-icon";
import { getPhotoLicenseHref } from "@/lib/photo-license";
import { usesReviewedOwnerInfoOnly, type ReviewedOwnerPhotoBinding } from "@/lib/reviewed-owner-photo-info";

type PhotoCreditProps = {
  author?: string | null;
  sourceLabel?: string | null;
  sourceUrl?: string | null;
  license?: string | null;
  licenseUrl?: string | null;
  photoTitle?: string | null;
  modification?: string | null;
  className?: string;
  reviewedOwnerPhoto?: ReviewedOwnerPhotoBinding;
  /** Link wrappers already lead to the full photo/article record. */
  linked?: boolean;
};

function webLink(value?: string | null): string | undefined {
  try {
    const url = new URL(value || "");
    return ["https:", "http:"].includes(url.protocol) ? url.href : undefined;
  } catch { return undefined; }
}

export function PhotoCredit({ author, sourceLabel, sourceUrl, license, licenseUrl, photoTitle, modification, className = "", linked = false, reviewedOwnerPhoto }: PhotoCreditProps) {
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const name = author?.trim().replace(/^Фото(?::|\s+от:)\s*/iu, "");
  const label = name ? `Фото: ${name}` : "О фотографии";
  const source = webLink(sourceUrl);
  const licenseLink = webLink(licenseUrl || getPhotoLicenseHref(license));
  const hasDetails = Boolean(sourceLabel || source || license || licenseLink || photoTitle || modification);
  if (!name && !hasDetails) return null;
  // Linked contexts retain visible attribution and never nest controls.
  if (linked) return <span className={`photo-credit-badge photo-credit-byline ${className}`}>{label}</span>;
  const infoOnly = usesReviewedOwnerInfoOnly(reviewedOwnerPhoto, {author, sourceLabel, license, licenseUrl});
  return <>
    <span className={`photo-credit-group ${className}`} data-reviewed-owner-photo-info={infoOnly ? reviewedOwnerPhoto?.assetId : undefined}>
      {name && !infoOnly && <span className="photo-credit-badge photo-credit-byline">{label}</span>}
      <button className="photo-credit-trigger" type="button" aria-haspopup="dialog"
        aria-label={name ? `Информация о фотографии. ${label}` : "Информация о фотографии"}
        ref={trigger} onClick={() => dialog.current?.showModal()}>
        <PublicInfoIcon />
      </button>
    </span>
    <dialog className="photo-credit-dialog" ref={dialog} aria-labelledby={titleId}
      onClose={() => trigger.current?.focus()}
      onClick={event => { if (event.target === event.currentTarget) {const r=event.currentTarget.getBoundingClientRect(); if(event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) event.currentTarget.close();} }}>
      <div className="photo-credit-dialog__heading">
        <h2 id={titleId}>О фотографии</h2>
        <button type="button" className="photo-credit-dialog__close" aria-label="Закрыть сведения о фотографии" onClick={()=>dialog.current?.close()}><X size={20} aria-hidden="true" /></button>
      </div>
      {photoTitle && <p className="photo-credit-dialog__title">{photoTitle}</p>}
      <dl>
        {name && <div><dt>Автор</dt><dd>{name}</dd></div>}
        {(sourceLabel || source) && <div><dt>Источник</dt><dd>{source ? <a href={source} target="_blank" rel="noopener noreferrer">{sourceLabel || "Оригинал фотографии"}</a> : sourceLabel}</dd></div>}
        {(license || licenseLink) && <div><dt>Лицензия</dt><dd>{licenseLink ? <a href={licenseLink} target="_blank" rel="license noopener noreferrer">{license || "Условия использования"}</a> : license}</dd></div>}
        {modification && <div><dt>Изменения</dt><dd>{modification}</dd></div>}
      </dl>
    </dialog>
  </>;
}
