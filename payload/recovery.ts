import { nodemailerAdapter } from "@payloadcms/email-nodemailer";
import { APIError, type EmailAdapter, type CollectionBeforeOperationHook } from "payload";
import { DEFAULT_SITE_URL } from "../lib/site-url";

const minutes = 30;
export const forgotPassword = {
  expiration: minutes * 60_000,
  generateEmailSubject: () => "Восстановление пароля — Полезно про Иркутск",
  generateEmailHTML: (args?: { token?: string }) => {
    if (!args?.token) throw new Error("Missing recovery token");
    // URL fragments stay in the browser, outside proxy access logs.
    const url = `${DEFAULT_SITE_URL}/cms-recovery#${encodeURIComponent(args.token)}`;
    return `<p>Вы запросили смену пароля для входа в панель управления «Полезно про Иркутск».</p>
      <p><a href="${url}">Установить новый пароль</a></p>
      <p>Ссылка действует ${minutes} минут и подходит для одного восстановления.
      Если вы не запрашивали смену пароля, просто проигнорируйте письмо.</p>`;
  },
};

function settings() {
  const host = process.env.SMTP_HOST?.trim();
  const port = Number(process.env.SMTP_PORT);
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASSWORD;
  const from = process.env.SMTP_FROM?.trim();
  if (!host || ![465, 587].includes(port) || !user || !pass || !from ||
      !/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(from)) return null;
  return { host, port, user, pass, from };
}

const unavailable = () => new APIError("Восстановление пароля временно недоступно.", 503);

export const recoveryEmail: EmailAdapter = ({ payload }) => {
  const config = settings();
  const defaultFromName = "Полезно про Иркутск";
  const defaultFromAddress = config?.from ?? "disabled@example.invalid";
  const adapter = config && nodemailerAdapter({
    defaultFromAddress, defaultFromName, skipVerify: true,
    transportOptions: {
      host: config.host, port: config.port, secure: config.port === 465,
      requireTLS: true, tls: { minVersion: "TLSv1.2", rejectUnauthorized: true },
      auth: { user: config.user, pass: config.pass },
      logger: false, debug: false, connectionTimeout: 10000, greetingTimeout: 10000,
      socketTimeout: 15000, disableFileAccess: true, disableUrlAccess: true,
    },
  });
  return {
    name: "irkportal-smtp", defaultFromAddress, defaultFromName,
    async sendEmail(message) {
      if (!adapter) throw unavailable();
      try {
        return await (await adapter)({ payload }).sendEmail(message);
      } catch {
        // SMTP diagnostics can contain the message, recipient or credentials.
        throw unavailable();
      }
    },
  };
};

// Bound both per-address retries and total sends in the single PM2 process.
const requests = new Map<string, number[]>();
const resetRequests = new WeakMap<object, string>();

// Payload uses the same server request for its internal users.update().
// beforeChange receives a merged document, including required role and email.
export function takeRecoveryUpdate(req: object, original: Record<string, unknown>, data: Record<string, unknown>) {
  const expected = resetRequests.get(req);
  if (!expected || expected !== original.email) return;
  resetRequests.delete(req);
  if (data.email !== expected || data.role !== original.role) throw unavailable();
  const { resetPasswordToken, resetPasswordExpiration } = data;
  if (typeof resetPasswordToken !== "string" || !/^[a-f0-9]{40}$/.test(resetPasswordToken) ||
      typeof resetPasswordExpiration !== "string") throw unavailable();
  return data;
}

export const guardRecovery: CollectionBeforeOperationHook = ({ operation, args }) => {
  if (operation === "resetPassword") {
    if (typeof args.data.password !== "string" || args.data.password.length < 12) {
      throw new APIError("Пароль должен содержать не менее 12 символов.", 400);
    }
    return;
  }
  if (operation !== "forgotPassword") return;
  if (!settings()) throw unavailable();
  const email = String(args.data.email ?? "").trim().toLowerCase();
  if (!email || email.length > 254) throw new APIError("Проверьте адрес почты.", 400);
  const now = Date.now();
  let total = 0;
  for (const [key, times] of requests) {
    const recent = times.filter(time => now - time < 15 * 60_000);
    if (recent.length) requests.set(key, recent);
    else requests.delete(key);
    total += recent.length;
  }
  const hits = requests.get(email) ?? [];
  if (hits.length >= 3 || total >= 60) throw new APIError("Слишком много запросов. Попробуйте позже.", 429);
  requests.set(email, [...hits, now]);
  resetRequests.set(args.req, email);
};
