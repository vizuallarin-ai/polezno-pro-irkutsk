/** Authenticated, request-bound read model for the owner/editor's Today screen.
 * No unscoped Local API access. Bounded samples do not masquerade as totals. */
import type { CollectionSlug, Payload, PayloadRequest, Where } from "payload";
import { getSiteUrl } from "@/lib/site-url";
import {
  buildOwnerLaunchReadiness, classifyGuideDocs, countPublishedReadyDocs,
  type OwnerDashboardSnapshotInput, type OwnerLaunchReadiness,
} from "@/lib/admin/owner-launch-readiness";
import { isDemoPublicMarker } from "@/lib/content-readiness";
import { roleOf, type UserWithRole } from "../roles";
import { todayEditHref, todayFilters, todayListHref, todayPeriod, type TodayPeriod } from "./today-filters";

const ROW_LIMIT = 5;
export const READY_SAMPLE = 40;
type Row = Record<string, unknown>;
type Status = "ok" | "unavailable";
export type TodayMetric = { id: string; label: string; value: number | null; href: string; note?: string };
export type TodayTask = { id: string; kind: string; title: string; detail: string; href: string; dueAt: string | null; responsibility: string; priority: "urgent" | "today" | "review"; priorityLabel: string; listHref: string; total: number };
export type TodayAgendaItem = { id: string; title: string; href: string; at: string; kind: string };
export type TodaySample = { id: string; label: string; checked: number | null; total: number | null; ready: number | null; href: string };
type Action = { label: string; href: string; external?: boolean };
type Result = { state: "ok"; docs: Row[]; total: number; href: string } | { state: "unavailable"; docs: []; total: null; href: string };
type Query = { collection: CollectionSlug; where?: Where; sort?: string; limit?: number; depth?: number; draft?: boolean; select?: Record<string, boolean | Record<string, boolean>> };
type Source =
  | "excursionDocs" | "routeDocs" | "articleDocs" | "photoDocs" | "reviewDocs" | "guideDocs"
  | "draftExcursions" | "draftRoutes" | "draftArticles" | "reviewDrafts" | "photosTotal"
  | "photosPending" | "photoRights" | "eventsIncomplete" | "eventsWeek"
  | "leadsNew" | "leadsOverdue" | "leadsDueToday" | "leadsUnscheduled" | "leadsWeek" | "leadsReceived" | "siteSettings";
export type DashboardSource = Source;
export type OwnerDashboardModel = {
  generatedAt: string; localDate: string; period: TodayPeriod; periodStart: string; weekEnd: string;
  role: "admin" | "editor" | "developer"; includeLeads: boolean; queryCount: number;
  unavailable: Source[]; errors: string[]; siteUrl: string;
  tasks: TodayTask[]; metrics: TodayMetric[]; samples: TodaySample[];
  readiness: OwnerLaunchReadiness; actions: Action[];
  agenda: TodayAgendaItem[]; agendaSources: { label: string; status: Status; total: number | null; shown: number; href: string }[];
  notification: string | null;
};

const labelOf: Record<Source, string> = {
  excursionDocs: "готовность экскурсий", routeDocs: "готовность маршрутов", articleDocs: "готовность статей",
  photoDocs: "готовность фотографий", reviewDocs: "готовность отзывов", guideDocs: "профили гидов",
  draftExcursions: "черновики экскурсий", draftRoutes: "черновики маршрутов", draftArticles: "черновики статей",
  reviewDrafts: "черновики отзывов", photosTotal: "все фотографии", photosPending: "модерация фото",
  photoRights: "подтверждение прав фото", eventsIncomplete: "сведения о событиях", eventsWeek: "календарь событий",
  leadsNew: "новые заявки", leadsOverdue: "просроченные контакты", leadsDueToday: "контакты сегодня",
  leadsUnscheduled: "заявки без следующего контакта", leadsWeek: "план контактов", leadsReceived: "обращения за период",
  siteSettings: "контакты и настройки проекта",
};
const titleSelect = { title: true, updatedAt: true } as const;
const leadSelect = { status: true, createdAt: true, nextContactAt: true } as const; // no name, phone, message or email
function validCount(value: unknown): value is number { return typeof value === "number" && Number.isSafeInteger(value) && value >= 0; }
function rowId(row: Row): string | number | null {
  return typeof row.id === "number" && Number.isSafeInteger(row.id) || typeof row.id === "string" && row.id.trim() ? row.id as string | number : null;
}
function safeTitle(row: Row, fallback: string): string {
  return typeof row.title === "string" && row.title.trim() ? row.title.trim() : fallback;
}
function iso(value: unknown): string | null {
  if (typeof value !== "string" && !(value instanceof Date)) return null;
  const d = new Date(value);
  return Number.isFinite(d.getTime()) ? d.toISOString() : null;
}
function numberOrZero(r: Result): number { return r.total ?? 0; } // legacy readiness calculation only, unknown corrected before rendering
function reviewReady(rows: Row[]): number { return rows.filter(r => !isDemoPublicMarker([r.author, r.text, r.city].filter(v => typeof v === "string").join(" "))).length; }

export async function fetchOwnerDashboard(req: PayloadRequest, options?: { period?: TodayPeriod; now?: Date }): Promise<OwnerDashboardModel> {
  const role = roleOf(req.user as UserWithRole | null);
  if (!req.user || !role || role === "coordinator") throw new Error("Dashboard requires authenticated staff");
  const payload = req.payload;
  const includeLeads = role === "admin" || role === "developer";
  const period = todayPeriod(options?.period);
  const now = options?.now ?? new Date();
  const { localDate, instant, periodStart, weekEnd, filters: f } = todayFilters(now, period);
  const access = { req, user: req.user, overrideAccess: false as const };
  const unavailable = new Set<Source>();
  let queryCount = 0;
  const unknown = (key: Source, href: string): Result => { unavailable.add(key); return {state:"unavailable",docs:[],total:null,href}; };
  const skipped: Result = {state:"unavailable",docs:[],total:null,href:""};

  async function find(key: Source, q: Query): Promise<Result> {
    queryCount++;
    const href = todayListHref(q.collection, q.where, q.sort);
    try {
      // Payload's paginated result includes DB-backed totalDocs. Limit is only
      // the inspected/visible row count; it must never become the metric total.
      const res = await payload.find({ ...access, ...q, pagination:true, page:1, depth:q.depth ?? 0, populate:{media:{alt:true,filename:true,url:true}}, limit:q.limit ?? ROW_LIMIT } as Parameters<Payload["find"]>[0]);
      const docs = res.docs as unknown as Row[];
      if (!Array.isArray(docs) || !validCount(res.totalDocs) || docs.length > res.totalDocs || docs.length !== Math.min(res.totalDocs,q.limit ?? ROW_LIMIT)) return unknown(key,href);
      return {state:"ok",docs,total:res.totalDocs,href};
    } catch { return unknown(key,href); }
  }
  async function count(key: Source, collection: CollectionSlug, where?: Where): Promise<Result> {
    queryCount++;
    const href = todayListHref(collection,where);
    try {
      const res = await payload.count({ ...access, collection, where });
      if (!validCount(res.totalDocs)) return unknown(key,href);
      return {state:"ok",docs:[],total:res.totalDocs,href};
    } catch { return unknown(key,href); }
  }
  async function settings(): Promise<Row | null> {
    queryCount++;
    try {
      return await payload.findGlobal({ ...access, slug:"site-settings", depth:0, select:includeLeads ? {contact:{phone:true,email:true,telegram:true},leadSettings:{leadNotificationEnabled:true}} : {contact:{phone:true,email:true,telegram:true}} }) as unknown as Row;
    } catch { unavailable.add("siteSettings"); return null; }
  }

  const [excursions,routes,articles,photos,reviews,guides,draftExcursions,draftRoutes,draftArticles,reviewDrafts,photosTotal,photosPending,photoRights,eventsIncomplete,eventsWeek,newLeads,overdue,dueToday,unscheduled,leadsWeek,received,siteSettings] = await Promise.all([
    find("excursionDocs",{collection:"excursions",where:f.published,limit:READY_SAMPLE,sort:"-updatedAt",select:{title:true,slug:true,status:true,shortDescription:true,price:true,priceOnRequest:true,cover:true,seo:{image:true}},depth:1}),
    find("routeDocs",{collection:"routes",where:f.published,limit:READY_SAMPLE,sort:"-updatedAt",select:{title:true,slug:true,status:true,description:true,price:true,cover:true,seo:{image:true}},depth:1}),
    find("articleDocs",{collection:"articles",where:{and:[f.published,{_status:{equals:"published"}}]},limit:READY_SAMPLE,sort:"-updatedAt",select:{title:true,slug:true,status:true,_status:true,coverImage:true,seo:{image:true}},depth:1}),
    find("photoDocs",{collection:"photos",where:f.photosPublished,limit:READY_SAMPLE,sort:"-updatedAt",select:{title:true,slug:true,status:true,moderationStatus:true,description:true,image:true,seo:{image:true}},depth:1}),
    find("reviewDocs",{collection:"reviews",where:f.published,limit:READY_SAMPLE,sort:"-updatedAt",select:{author:true,text:true,city:true,status:true}}),
    find("guideDocs",{collection:"guides",limit:READY_SAMPLE,sort:"-updatedAt",select:{name:true,slug:true,isActive:true,photo:true},depth:1}),
    find("draftExcursions",{collection:"excursions",where:f.draft,sort:"-updatedAt",select:titleSelect}),
    find("draftRoutes",{collection:"routes",where:f.draft,sort:"-updatedAt",select:titleSelect}),
    find("draftArticles",{collection:"articles",where:f.draft,sort:"-updatedAt",draft:true,select:titleSelect}),
    count("reviewDrafts","reviews",f.draft),
    count("photosTotal","photos"),
    find("photosPending",{collection:"photos",where:f.photosPending,sort:"-updatedAt",select:titleSelect}),
    find("photoRights",{collection:"photos",where:f.photoRights,sort:"-updatedAt",select:titleSelect}),
    find("eventsIncomplete",{collection:"events",where:f.eventsIncomplete,sort:"-updatedAt",select:titleSelect}),
    find("eventsWeek",{collection:"events",where:f.eventsWeek,sort:"startDate",select:{title:true,startDate:true}}),
    includeLeads ? find("leadsNew",{collection:"leads",where:f.leadsNew,sort:"createdAt",select:leadSelect}) : Promise.resolve(skipped),
    includeLeads ? find("leadsOverdue",{collection:"leads",where:f.leadsOverdue,sort:"nextContactAt",select:leadSelect}) : Promise.resolve(skipped),
    includeLeads ? find("leadsDueToday",{collection:"leads",where:f.leadsDueToday,sort:"nextContactAt",select:leadSelect}) : Promise.resolve(skipped),
    includeLeads ? find("leadsUnscheduled",{collection:"leads",where:f.leadsUnscheduled,sort:"createdAt",select:leadSelect}) : Promise.resolve(skipped),
    includeLeads ? find("leadsWeek",{collection:"leads",where:f.leadsWeek,sort:"nextContactAt",select:leadSelect}) : Promise.resolve(skipped),
    includeLeads ? count("leadsReceived","leads",f.leadsReceived) : Promise.resolve(skipped),
    settings(),
  ]);

  const guideStats = classifyGuideDocs(guides.docs);
  const sampleSpecs = [
    {id:"excursions",label:"Экскурсии",r:excursions,ready:countPublishedReadyDocs("excursion",excursions.docs)},
    {id:"routes",label:"Маршруты",r:routes,ready:countPublishedReadyDocs("route",routes.docs)},
    {id:"articles",label:"Статьи",r:articles,ready:countPublishedReadyDocs("article",articles.docs)},
    {id:"photos",label:"Фото (опубликовано и одобрено)",r:photos,ready:countPublishedReadyDocs("photo",photos.docs)},
    {id:"reviews",label:"Отзывы",r:reviews,ready:reviewReady(reviews.docs)},
    {id:"guides",label:"Гиды",r:guides,ready:guideStats.publicReady},
  ] as const;
  const samples: TodaySample[] = sampleSpecs.map(({id,label,r,ready})=>({id,label,href:r.href,total:r.total,checked:r.state==="ok"?r.docs.length:null,ready:r.state==="ok"?ready:null}));
  const contact=(siteSettings?.contact ?? {}) as Row;
  const nonEmpty=(x:unknown)=>typeof x==="string"&&x.trim().length>0;
  const snapshot: OwnerDashboardSnapshotInput = {
    leadsNew:0,leadsOverdue:0,leadsDueToday:0,leadsUnscheduled:0,recentNewLeads:[],recentDrafts:[],
    excursions:{published:numberOrZero(excursions),drafts:numberOrZero(draftExcursions),publishedReady:sampleSpecs[0].ready},
    routes:{published:numberOrZero(routes),drafts:numberOrZero(draftRoutes),publishedReady:sampleSpecs[1].ready},
    articles:{published:numberOrZero(articles),drafts:numberOrZero(draftArticles),publishedReady:sampleSpecs[2].ready},
    reviews:{published:numberOrZero(reviews),drafts:numberOrZero(reviewDrafts),publishedReady:sampleSpecs[4].ready},
    photos:{total:numberOrZero(photosTotal),publishedReady:sampleSpecs[3].ready,pendingModeration:numberOrZero(photosPending)},
    guides:{total:numberOrZero(guides),...guideStats},
    contacts:{hasPhone:nonEmpty(contact.phone),hasEmail:nonEmpty(contact.email),hasTelegram:nonEmpty(contact.telegram)},
  };
  const readiness=buildOwnerLaunchReadiness(snapshot);
  const readyInputs={excursion:excursions,route:routes,guide:guides,reviews,photos} as const;
  for(const c of readiness.criteria){
    const r=c.id==="contacts"?null:readyInputs[c.id];
    const failed=c.id==="contacts"?siteSettings===null:r?.state==="unavailable";
    const limited=r?.state==="ok"&&r.total>r.docs.length;
    const uncertain=limited&&(c.state!=="ok"||c.id==="guide")&&!(c.id==="guide"&&guideStats.hasPlaceholder);
    if(failed||uncertain)Object.assign(c,{state:"unknown",detail:failed?"Данные не загрузились. Повторите проверку.":`Проверено ${r!.docs.length} из ${r!.total}; недостаточно для общего вывода.`,href:failed?"/admin?period="+period:r?.href??"",cta:failed?"Повторить":"Открыть список"});
    else if(limited)c.detail=`Минимум подтверждён в проверенных ${r!.docs.length} из ${r!.total}.`;
  }
  readiness.okCount=readiness.criteria.filter(c=>c.state==="ok").length;
  readiness.allCriticalOk=readiness.criteria.every(c=>c.state==="ok");

  const metrics:TodayMetric[]=[];
  function metric(id:string,label:string,r:Result,note?:string){metrics.push({id,label,value:r.total,href:r.href,note});}
  if(includeLeads){
    metric("leads-received",`Получено ${period===1?"сегодня":`за ${period} дней`}`,received,"Все поступившие обращения, кроме спама; не подтверждённые продажи");
    metric("leads-new","Новые без обработки",newLeads,"Все заявки в статусе «Новая»");
    metric("leads-overdue","Просрочен контакт",overdue,"Следующий контакт раньше текущего времени");
    metric("leads-today","Контакты на сегодня",dueToday,"Сегодня, без уже просроченных");
    metric("leads-unscheduled","Без следующего шага",unscheduled,"Обсуждаемые и забронированные без даты связи");
  }
  metric("article-drafts","Черновики статей",draftArticles);
  metric("route-drafts","Черновики маршрутов",draftRoutes);
  metric("excursion-drafts","Черновики экскурсий",draftExcursions);
  metric("photos-pending","Фото на модерации",photosPending,"На модерации или требуют проверки");
  metric("photo-rights","Права фото требуют проверки",photoRights,"Нет подтверждения, неизвестный тип прав или неполные данные лицензии");
  metric("event-issues","События с неполными сведениями",eventsIncomplete,"Нет даты начала или места проведения");
  metric("review-drafts","Отзывы ждут решения",reviewDrafts);
  metric("photos-total","Фото в архиве",photosTotal);

  const taskGroups:TodayTask[][]=[];
  const seen=new Set<string>();
  const add=(r:Result,collection:string,kind:string,title:(row:Row,id:string|number)=>string,detail:string,priority:TodayTask["priority"],when:(row:Row)=>string|null)=>{
    if(r.state!=="ok"||!r.total)return;
    const group:TodayTask[]=[];
    for(const row of r.docs){
      const id=rowId(row);if(id===null)continue;const key=collection+":"+id;if(seen.has(key))continue;seen.add(key);
      group.push({id:key,kind,title:title(row,id),detail,href:todayEditHref(collection,id),dueAt:when(row),responsibility:collection==="leads"?"Работа владельца / оператора":"Редакционная работа",priority,priorityLabel:priority==="urgent"?"Срочно":priority==="today"?"Сегодня":"На проверку",listHref:r.href,total:r.total});
    }
    if(group.length)taskGroups.push(group);

  };
  const leadName=(_:Row,id:string|number)=>`Заявка № ${id}`;
  if(includeLeads){
    add(overdue,"leads","Просроченный контакт",leadName,"Свяжитесь или перенесите дату следующего контакта.","urgent",r=>iso(r.nextContactAt));
    add(newLeads,"leads","Новая заявка",leadName,"Откройте обращение и назначьте следующий шаг.","today",()=>null);
    add(dueToday,"leads","Контакт на сегодня",leadName,"Проверьте запланированный контакт.","today",r=>iso(r.nextContactAt));
  }
  add(photoRights,"photos","Права фото",r=>safeTitle(r,"Фото"),"Проверьте подтверждение и необходимые сведения о правах до публикации.","review",()=>null);
  add(photosPending,"photos","Модерация фото",r=>safeTitle(r,"Фото"),"Проверьте снимок и примите решение.","review",()=>null);
  add(eventsIncomplete,"events","Сведения о событии",r=>safeTitle(r,"Событие"),"Уточните дату начала и место проведения.","review",()=>null);
  if(includeLeads)add(unscheduled,"leads","Без следующего контакта",leadName,"Назначьте следующую связь.","review",()=>null);
  const allDrafts=[{r:draftArticles,collection:"articles",kind:"Статья"},{r:draftExcursions,collection:"excursions",kind:"Экскурсия"},{r:draftRoutes,collection:"routes",kind:"Маршрут"}].filter(x=>x.r.docs.length>0).sort((a,b)=>(iso(b.r.docs[0].updatedAt)??"").localeCompare(iso(a.r.docs[0].updatedAt)??""));
  for(const {r,collection,kind} of allDrafts)add(r,collection,"Продолжить черновик",row=>safeTitle(row,kind),`Черновик: ${kind.toLowerCase()}. Срок публикации не задан.`,"review",()=>null);

  const tasks:TodayTask[]=[];
  // Urgent contacts come before review tasks; round-robin within a priority
  // keeps useful action types visible instead of a dump of one list.
  for(const priority of ["urgent","today","review"] as const){
    const groups=taskGroups.filter(g=>g[0].priority===priority);
    for(let i=0;i<ROW_LIMIT&&tasks.length<ROW_LIMIT;i++)
      for(const group of groups){if(group[i]&&tasks.length<ROW_LIMIT)tasks.push(group[i]);}
  }

  const agenda:TodayAgendaItem[]=[];
  const agendaSources:OwnerDashboardModel["agendaSources"]=[];
  function addAgenda(r:Result,label:string,collection:string,dateField:string,title:(row:Row,id:string|number)=>string){
    const items=r.docs.flatMap(row=>{const id=rowId(row),at=iso(row[dateField]);if(id===null||!at)return [];return [{id:`${collection}:${id}`,kind:label,title:title(row,id),at,href:todayEditHref(collection,id)}]});
    agenda.push(...items);agendaSources.push({label,status:r.state,total:r.total,shown:items.length,href:r.href});
  }
  if(includeLeads)addAgenda(leadsWeek,"Контакт","leads","nextContactAt",leadName);
  addAgenda(eventsWeek,"Событие","events","startDate",r=>safeTitle(r,"Событие"));
  agenda.sort((a,b)=>a.at.localeCompare(b.at)||a.id.localeCompare(b.id));

  const actions:Action[]=[
    {label:"Новая статья",href:"/admin/collections/articles/create"},{label:"Новое событие",href:"/admin/collections/events/create"},
    {label:"Новая экскурсия",href:"/admin/collections/excursions/create"},{label:"Новый маршрут",href:"/admin/collections/routes/create"},
    {label:"Проверить фото",href:photosPending.href},{label:"Редактировать заголовки главной",href:"/admin/globals/public-headings"},
    {label:"Добавить фото",href:"/admin/collections/photos/create"},
  ];
  if(includeLeads)actions.splice(2,0,{label:"Открыть заявки",href:"/admin/collections/leads"},{label:"Новая точка паспорта",href:"/admin/collections/partners/create"});
  const siteUrl=getSiteUrl();
  let notification:string|null=null;
  if(includeLeads){
    const leadSettings=siteSettings?.leadSettings as Row|null|undefined;
    notification=siteSettings===null?"Настройки уведомлений недоступны":leadSettings?.leadNotificationEnabled===false?"Уведомления о заявках выключены":
      Boolean(process.env.RESEND_API_KEY?.trim()&&process.env.EMAIL_FROM?.trim()&&process.env.EMAIL_TO?.trim())?"Конфигурация уведомлений найдена; доставка не проверялась":"Конфигурация уведомлений неполная";
  }
  return {generatedAt:instant,localDate,period,periodStart,weekEnd,role,includeLeads,queryCount,siteUrl,
    unavailable:[...unavailable],errors:[...unavailable].map(k=>`Не удалось загрузить: ${labelOf[k]}`),tasks:tasks.slice(0,5),metrics,samples,readiness,agenda,agendaSources,actions,notification};
}
