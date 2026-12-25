"use client";
import { useIdempotentLeadSubmit } from "@/lib/leads/public-intake-client";
import { CampaignConsent, campaignForLead } from "./campaign-consent";

import { primaryContactLinks } from "@/lib/contact-display";
import { socialContactLinks } from "@/lib/social-contact";
import { SocialIconLink } from "@/components/contact/social-icon-link";
import type { SiteContacts } from "@/lib/site-settings";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { Check, ChevronDown, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  BUSINESS_BUDGET_OPTIONS,
  BUSINESS_FORMAT_OPTIONS,
  BUSINESS_TASK_TYPE_OPTIONS,
  businessLeadSchema,
  type BusinessLeadInput,
} from "@/lib/leads-business";
import { CTA } from "@/lib/cta-constants";
import { PARTNER_INTAKE_OPTIONS, partnerIntakeMessage } from "@/lib/partner-intake";
import { FORM_STARTED_FIELD, HONEYPOT_FIELD } from "@/lib/lead-spam";
import { trackLeadEvent } from "@/lib/analytics-events";

export interface BusinessFormProps {
  initialTaskType?: string;
  initialRouteSlug?: string;
  initialExcursionSlug?: string;
  initialSourceBlock?: string;
  initialMessage?: string;
  initialSourceTitle?: string;
  id?: string;
  fallbackContact?: SiteContacts;
}

export function BusinessForm({
  initialTaskType,
  initialRouteSlug,
  initialExcursionSlug,
  initialSourceBlock = "form",
  initialMessage = "",
  initialSourceTitle,
  id = "business-form",
  fallbackContact,
}: BusinessFormProps) {
  const submitLead = useIdempotentLeadSubmit();
  const [campaignChecked, setCampaignChecked] = useState(false);
  const [submitted, setSubmitted] = useState<"business" | "partner" | null>(null);
  const [partnerChoice, setPartnerChoice] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showOptional, setShowOptional] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [startedAt] = useState(() => Date.now());

  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(businessLeadSchema),
    defaultValues: {
      name: "",
      company: "",
      contact: "",
      taskType:
        (initialTaskType as BusinessLeadInput["taskType"]) ||
        (initialRouteSlug ? "route_program" : ""),
      message: initialMessage,
      email: "",
      telegram: "",
      max: "",
      phone: "",
      dates: "",
      businessFormat: "",
      budgetRange: "",
      websiteUrl: "",
    },
  });

  const isPartner = useWatch({ control, name: "taskType" }) === "partner_program";

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const onSubmit = async (data: any) => {
    setIsSubmitting(true);
    setServerError(null);
    trackLeadEvent("lead_form_submit", {
      sourceType: "business",
      sourceBlock: initialSourceBlock,
      requestType: "business_request",
    });
    try {
      const res = await submitLead({
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...data,
          message: partnerIntakeMessage(data.taskType, partnerChoice, data.message),
          ...campaignForLead(campaignChecked),
          source: "business",
          sourceType: "business",
          sourceTitle: initialSourceTitle || BUSINESS_TASK_TYPE_OPTIONS.find(({ value }) => value === data.taskType)?.label || "Для бизнеса",
          sourceBlock: initialSourceBlock,
          requestType: "business_request",
          ...(initialRouteSlug && { routeSlug: initialRouteSlug }),
          ...(initialExcursionSlug && { excursionSlug: initialExcursionSlug }),
          ...(initialRouteSlug && { selectedFormat: "corporate" }),
          groupSize: data.peopleCount,
          budget: data.budgetRange || undefined,
          [FORM_STARTED_FIELD]: startedAt,
          [HONEYPOT_FIELD]: "",
        }),
      });
      if (!res.ok) throw new Error("submit failed");
      trackLeadEvent("lead_form_success", {
        sourceType: "business",
        sourceBlock: initialSourceBlock,
        requestType: "business_request",
      });
      setSubmitted(data.taskType === "partner_program" ? "partner" : "business");
    } catch {
      trackLeadEvent("lead_form_error", {
        sourceType: "business",
        sourceBlock: initialSourceBlock,
        requestType: "business_request",
      });
      setServerError(
        "Не удалось отправить заявку. Попробуйте ещё раз или напишите напрямую."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div
        className="sh-feedback-panel flex flex-col items-center justify-center py-16 text-center gap-6 bg-card/80 p-8"
        role="status"
      >
        <div className="w-16 h-16 rounded-full bg-success-soft flex items-center justify-center">
          <Check size={24} className="text-success-accent" />
        </div>
        <div>
          <h2 className="type-h2 mb-2">Заявка отправлена</h2>
          <p className="text-muted-foreground max-w-sm text-pretty">
            {submitted === "partner"
              ? "Получили ваше предложение. Алёна свяжется с вами по указанному контакту, чтобы обсудить условия. Карточка организации не публикуется автоматически."
              : "Получили запрос по программе. Свяжемся по указанному контакту, чтобы уточнить задачу и предложить формат. Сейчас ничего дополнительно делать не нужно."}
          </p>
        </div>
        <Link
          href={CTA.discovery.href}
          className="type-button text-baikal hover:underline min-h-[44px] inline-flex items-center"
        >
          {CTA.discovery.label}
        </Link>
      </div>
    );
  }

  return (
    <form data-action-form
      method="post"
      id={id}
      onSubmit={handleSubmit(onSubmit)}
      className="sh-business-form-panel flex flex-col gap-6 bg-card/80 p-6 lg:p-8"
    >
      <input
        type="text"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden
        className="absolute opacity-0 pointer-events-none h-0 w-0 overflow-hidden"
        name={HONEYPOT_FIELD}
        defaultValue=""
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="flex flex-col gap-2">
          <Label htmlFor={`${id}-name`}>Имя *</Label>
          <Input
            id={`${id}-name`}
            autoComplete="name"
            placeholder="Как к вам обращаться"
            {...register("name")}
          />
          {errors.name && (
            <p className="text-xs text-destructive" role="alert">
              {errors.name.message}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor={`${id}-company`}>{isPartner ? "Организация, которую предлагаете *" : "Компания / проект *"}</Label>
          <Input
            id={`${id}-company`}
            autoComplete="organization"
            placeholder={isPartner ? "Название организации или площадки" : "Компания или проект"}
            {...register("company")}
          />
          {errors.company && (
            <p className="text-xs text-destructive" role="alert">
              {errors.company.message}
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor={`${id}-contact`}>Контакт для связи *</Label>
        <Input
          id={`${id}-contact`}
          placeholder="Телефон, email или @username"
          {...register("contact")}
        />
        {errors.contact && (
          <p className="text-xs text-destructive" role="alert">
            {errors.contact.message}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor={`${id}-taskType`}>Тип задачи *</Label>
        <select
          id={`${id}-taskType`}
          className="flex h-10 w-full border border-input bg-background px-3 py-2 text-sm"
          defaultValue={initialTaskType || (initialRouteSlug ? "route_program" : "")}
          {...register("taskType")}
        >
          <option value="">Выберите направление</option>
          {BUSINESS_TASK_TYPE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        {errors.taskType && (
          <p className="text-xs text-destructive" role="alert">
            {errors.taskType.message}
          </p>
        )}
      </div>

      {isPartner && (
        <div className="flex flex-col gap-2">
          <Label htmlFor={`${id}-partner-kind`}>Вид партнёрства (необязательно)</Label>
          <select
            id={`${id}-partner-kind`}
            className="flex min-h-11 w-full border border-input bg-background px-3 py-2 text-sm"
            value={partnerChoice}
            onChange={(event) => setPartnerChoice(event.target.value)}
            aria-describedby={`${id}-partner-help`}
          >
            <option value="">Пока не определились</option>
            {PARTNER_INTAKE_OPTIONS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
          </select>
          <p id={`${id}-partner-help`} className="type-body-sm text-muted-foreground">
            Алёна рассмотрит предложение и уточнит условия. Отправка заявки не добавляет организацию в список точек.
          </p>
        </div>
      )}

      <div className="flex flex-col gap-2">
        <Label htmlFor={`${id}-message`}>{isPartner ? "Что может быть интересно гостям? *" : "Опишите задачу *"}</Label>
        <Textarea
          id={`${id}-message`}
          rows={5}
          placeholder={isPartner
            ? "Например, чем интересно место, как связаться с представителем и какие условия стоит обсудить"
            : "Даты, состав группы, цель визита, что уже продумано…"}
          {...register("message")}
        />
        {errors.message && (
          <p className="text-xs text-destructive" role="alert">
            {errors.message.message}
          </p>
        )}
      </div>

      <button
        type="button"
        onClick={() => setShowOptional((v) => !v)}
        className="sh-disclosure-button inline-flex items-center gap-2 type-body-sm text-muted-foreground hover:text-foreground transition-colors w-fit min-h-[44px]"
        aria-expanded={showOptional}
      >
        <ChevronDown
          size={14}
          className={cn("transition-transform", showOptional && "rotate-180")}
        />
        Дополнительные поля
      </button>

      {showOptional && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-6 pt-2 border-t border-border">
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${id}-email`}>Email</Label>
            <Input id={`${id}-email`} type="email" {...register("email")} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${id}-phone`}>Телефон</Label>
            <Input id={`${id}-phone`} type="tel" {...register("phone")} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${id}-telegram`}>Telegram</Label>
            <Input
              id={`${id}-telegram`}
              placeholder="@username"
              {...register("telegram")}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${id}-max`}>MAX</Label>
            <Input id={`${id}-max`} {...register("max")} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${id}-dates`}>Планируемые даты</Label>
            <Input
              id={`${id}-dates`}
              placeholder="например, 12–14 сентября"
              {...register("dates")}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${id}-peopleCount`}>Количество человек</Label>
            <Input
              id={`${id}-peopleCount`}
              type="number"
              min={1}
              inputMode="numeric"
              {...register("peopleCount", { setValueAs: (value) => value === "" ? undefined : Number(value) })}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${id}-businessFormat`}>Формат</Label>
            <select
              id={`${id}-businessFormat`}
              className="flex h-10 w-full border border-input bg-background px-3 py-2 text-sm"
              {...register("businessFormat")}
            >
              <option value="">Не выбрано</option>
              {BUSINESS_FORMAT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${id}-budgetRange`}>Ориентир по бюджету</Label>
            <select
              id={`${id}-budgetRange`}
              className="flex h-10 w-full border border-input bg-background px-3 py-2 text-sm"
              {...register("budgetRange")}
            >
              <option value="">Не выбрано</option>
              {BUSINESS_BUDGET_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-2 sm:col-span-2">
            <Label htmlFor={`${id}-websiteUrl`}>Сайт компании</Label>
            <Input
              id={`${id}-websiteUrl`}
              type="url"
              placeholder="https://"
              {...register("websiteUrl")}
            />
          </div>
        </div>
      )}

      {serverError && (
        <div
          className="flex flex-col gap-2 border border-destructive/30 bg-destructive/5 px-4 py-3"
          role="alert"
        >
          <p className="type-body-sm text-destructive">{serverError}</p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => {
                setServerError(null);
                void handleSubmit(onSubmit)();
              }}
              className="type-ui-label text-foreground underline underline-offset-2 min-h-[44px]"
            >
              Повторить отправку
            </button>
            {primaryContactLinks(fallbackContact ?? {}).filter((link) => link.event === "phone_click").map(({ href, label, external }) => (
              <a key={label} href={href} target={external ? "_blank" : undefined}
                rel={external ? "noopener noreferrer" : undefined}
                className="type-ui-label text-baikal hover:underline min-h-11 inline-flex items-center">
                {label}
              </a>
            ))}
            {[...socialContactLinks(fallbackContact ?? {}).direct, ...socialContactLinks(fallbackContact ?? {}).channels].map(({ brand, href }) => (
              <SocialIconLink key={brand} brand={brand} href={href} />
            ))}
            {fallbackContact?.email && (
              <a href={`mailto:${fallbackContact.email}`} className="type-ui-label text-baikal hover:underline min-h-11 inline-flex items-center">
                Email
              </a>
            )}
          </div>
        </div>
      )}

      <CampaignConsent checked={campaignChecked} onChange={setCampaignChecked} />
      <button
        type="submit"
        disabled={isSubmitting}
        className="cta-label inline-flex h-12 min-h-[44px] items-center justify-center gap-2 bg-baikal text-white px-8 type-button hover:bg-baikal-light transition-colors duration-200 active:scale-[0.98] disabled:opacity-60 w-full sm:w-auto"
      >
        {isSubmitting ? <Loader2 size={14} className="animate-spin" /> : null}
        {isSubmitting ? "Отправляем…" : isPartner ? "Отправить предложение" : CTA.b2bPrimary.label}
      </button>
    </form>
  );
}
