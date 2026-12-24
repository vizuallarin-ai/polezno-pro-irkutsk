import Link from "next/link";
import type {Metadata} from "next";
import {headers} from "next/headers";
import {redirect} from "next/navigation";
import {getPayloadClient} from "@/lib/payload";
import type {RegistryPrincipal} from "@/lib/admin/page-field-registry";
import {canReadMediaRights,getMediaRightsReport,parseRightsQuery,type MediaRightsReport,type RightsFilter} from "@/lib/admin/media-rights-coverage";
import type {PhotoEvidence,RightsRow,RightsStatus,RightsPublication} from "@/lib/admin/media-rights-model";
import styles from "./media-rights.module.css";

export const dynamic="force-dynamic";
export const runtime="nodejs";
export const metadata:Metadata={title:"Права медиа",robots:{index:false,follow:false}};
const labels:Record<RightsStatus,string>={unconfirmed:"Не подтверждено",review:"Нужно проверить",ready:"Готово по данным CMS"};
const publication:Record<RightsPublication,string>={published:"Опубликован по статусу CMS",draft:"Черновик",catalog:"Каталог / профиль",global:"Настройки сайта"};
const reasons:Record<string,string>={
  "permission-missing":"Нет отметки о подтверждении прав", "rights-unknown":"Неизвестный тип прав",
  "author-missing":"Нет автора", "source-missing":"Нет источника", "moderation-incomplete":"Фото не прошло модерацию",
  "moderation-date-missing":"Нет достоверной даты модерации", "license-source-missing":"Нет корректного URL источника лицензии",
  "license-missing":"Не указана лицензия", "license-unrecognized":"Условия лицензии требуют ручной проверки",
  "basis-missing":"Не указано основание общественного достояния",
  "reference-unknown":"Ссылку на файл не удалось определить", "media-unavailable":"Данные файла недоступны",
  "media-missing":"Файл отсутствует или недоступен в CMS", "evidence-incomplete":"Часть записей фото не удалось проверить",
  "photo-evidence-missing":"Нет связанной карточки фото с данными о правах", "evidence-disagrees":"Данные карточек фото противоречат друг другу",
  "rights-unconfirmed":"Связанные карточки не подтверждают права", "photo-review":"В карточках фото есть пробелы",
  "cross-use-unverified":"Данные исходного фото не подтверждают права на другие способы использования",
  "public-file-not-ready":"Файл не готов для публичного использования по текущим данным",
};
const rightsTypes:Record<string,string>={own_photo:"Собственное фото",user_permission:"Разрешение правообладателя",public_domain:"Общественное достояние",licensed:"Лицензия",unknown:"Неизвестно"};
const scopeLabels:Record<string,string>={articles:"Статьи",excursions:"Экскурсии",routes:"Маршруты",events:"События",places:"Места",photos:"Фото",products:"Сувениры",makers:"Мастера","ar-postcards":"AR-открытки",guides:"Гиды","passport-pages":"Страницы паспорта",partners:"Партнёры",reviews:"Отзывы","site-settings":"Настройки сайта"};
const fmt=new Intl.DateTimeFormat("ru-RU",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Irkutsk"});
const href=(status:RightsFilter,page=1)=>"/admin/media-rights?"+new URLSearchParams({status,page:String(page)});
function Evidence({value}:{value:PhotoEvidence}){
  return <li className={styles.evidence} data-evidence-status={value.status}>
    <strong>{labels[value.status]} · Фото #{value.id}</strong>
    <dl><div><dt>Тип прав</dt><dd>{rightsTypes[value.rightsType]||"Неизвестно"}</dd></div>
      <div><dt>Подтверждение в CMS</dt><dd>{value.permissionConfirmed?"Отмечено":"Не отмечено"}</dd></div>
      <div><dt>Автор</dt><dd>{value.author||"Не указан"}</dd></div>
      <div><dt>Источник</dt><dd>{value.sourceLabel||"Название не указано"}{value.sourceUrlPresent?" · URL указан":" · URL не указан"}</dd></div>
      <div><dt>Условия лицензии</dt><dd>{value.licensePresent?"Заполнены":"Не указаны"}</dd></div>
      <div><dt>Дата модерации фото</dt><dd>{value.moderationDate?<time dateTime={value.moderationDate}>{fmt.format(new Date(value.moderationDate))}</time>:"Не указана"}</dd></div></dl>
    {value.reasons.length>0&&<ul className={styles.reasons}>{value.reasons.map(reason=><li key={reason}>{reasons[reason]||reason}</li>)}</ul>}
    <a className={styles.action} href={value.href}>Открыть карточку фото ↗</a>
  </li>;
}
function FileCard({row}:{row:RightsRow}){
  return <article className={styles.card} data-rights-row={row.key} data-rights-state={row.status}>
    <div className={styles.cardHeader}><div><p className={styles.eyebrow}>{row.mediaId==null?"Ссылка":("Медиа #"+row.mediaId)} · {row.visibility==="public"?"Публичный файл":row.visibility==="private"?"Закрытый файл":"Видимость неизвестна"}</p><h2>{row.label}</h2></div>
      <span className={styles.badge} data-state={row.status}>{labels[row.status]}</span></div>
    <p className={styles.small}>Источник файла в медиатеке: {row.fileSourceRecorded?"заполнен":"не указан"}. Заполнение источника само по себе не подтверждает права.</p>
    {row.reasons.length>0&&<ul className={styles.reasons}>{row.reasons.map(reason=><li key={reason}>{reasons[reason]||reason}</li>)}</ul>}
    {row.mediaHref&&<a className={styles.action} href={row.mediaHref}>Открыть файл в медиатеке ↗</a>}
    <details className={styles.details} open={row.status!=="ready"}><summary>Данные о правах · {row.evidenceCount}</summary>
      {row.evidence.length?<ul className={styles.list}>{row.evidence.map(e=><Evidence key={e.id+":"+e.publication} value={e}/>)}</ul>:<p>Связанная карточка фото не найдена в доступной части данных.</p>}
      {row.evidenceCount>row.evidence.length&&<p>Показаны первые {row.evidence.length} из {row.evidenceCount} карточек.</p>}
    </details>
    <details className={styles.details}><summary>Где используется · {row.usageCount} полей ({row.occurrences} ссылок)</summary>
      <ul className={styles.list}>{row.uses.map(use=><li key={[use.source,use.recordId,use.field,use.publication].join(":")} className={styles.use}><div><strong>{use.label}</strong><p>{scopeLabels[use.source]||use.source} · {publication[use.publication]}</p><p><code>{use.field}</code>{use.occurrences>1?" · повторов: "+use.occurrences:""}</p></div><a className={styles.action} href={use.href}>Открыть запись ↗</a></li>)}</ul>
      {row.usageCount>row.uses.length&&<p>Показаны первые {row.uses.length} полей из {row.usageCount}.</p>}
    </details>
  </article>;
}
function Report({report}:{report:MediaRightsReport}){
  const partial=report.state==="partial";
  const stats=[["Файлов со ссылками",report.summary.linkedMedia],["Неопределённых ссылок",report.summary.unknownReferences],
    ["Не подтверждено",report.summary.unconfirmed],["Нужно проверить",report.summary.review],["Готово по данным CMS",report.summary.ready]];
  return <section data-dev11-report={report.state}>
    {partial&&<p className={styles.warning} role="alert">Отчёт неполный: показаны только доступные данные. Нулевое число здесь не означает отсутствие пробелов.</p>}
    <p className={styles.small}>Срез {fmt.format(new Date(report.generatedAt))} · Иркутск. {partial?"Наблюдаемые значения, не полный итог.":"В пределах проверяемых полей текущих записей."}</p>
    <div className={styles.stats}>{stats.map(([label,count])=><div key={label}><span>{label}</span><strong>{count}</strong></div>)}</div>
    <details className={styles.details}><summary>Покрытие источников и ограничения</summary>
      <p>Проверяются текущие прямые ссылки и структурированные загрузки Lexical в пределах разрешённых разделов, черновики и опубликованные записи. Настройки сайта доступны только владельцу и разработчику. Не проверяются внешние URL, статические файлы, косвенные связи через другие записи (в том числе Photos), история версий, удалённые записи, архивные/скрытые материалы и каждый отдельный путь публичного рендера. Дата модерации не равна юридической проверке лицензии.</p>
      <ul className={styles.list}>{report.scope.map(s=><li key={s.source+":"+s.view}>{scopeLabels[s.source]||s.source}{s.view==="latest"?" · последняя версия":""}: {s.state==="complete"?("проверено записей: "+s.scanned):s.state==="partial"?("неполный срез: "+s.scanned):"данные недоступны"}</li>)}</ul>
    </details>
    <nav className={styles.filters} aria-label="Статус проверки">{(["all","unconfirmed","review","ready"] as const).map(status=><a key={status} href={href(status)} aria-current={status===report.filter?"page":undefined}>{status==="all"?"Все":labels[status]}</a>)}</nav>
    {report.rows.length?<div className={styles.cards}>{report.rows.map(row=><FileCard key={row.key} row={row}/>)}</div>:<p className={styles.empty}>{partial?"В доступной части нет строк по фильтру. Полный результат неизвестен.":"В проверяемых данных нет строк по выбранному фильтру."}</p>}
    <nav className={styles.pagination} aria-label="Страницы отчёта">
      {report.page>1&&<a className={styles.action} href={href(report.filter,report.page-1)}>← Назад</a>}
      <span>Страница {report.page} · {report.total} {partial?"доступных строк":"строк"}</span>
      {report.hasNext&&<a className={styles.action} href={href(report.filter,report.page+1)}>Далее →</a>}
    </nav>
  </section>;
}
export default async function MediaRightsPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
  let payload:Awaited<ReturnType<typeof getPayloadClient>>,operator:RegistryPrincipal|null=null;
  try{payload=await getPayloadClient();operator=(await payload.auth({headers:await headers()})).user as RegistryPrincipal|null;}
  catch{return <main className={styles.main}><section className={styles.warning} role="alert" data-dev11-report="unavailable"><h1>Данные недоступны</h1><p>Не удалось проверить доступ к CMS.</p><Link className={styles.action} href="/admin/media-rights" prefetch={false}>Повторить</Link></section></main>;}
  if(!operator)redirect("/admin/login");
  if(!canReadMediaRights(operator))return <main className={styles.main}><h1>Доступ ограничен</h1><Link className={styles.action} href="/admin" prefetch={false}>← Сегодня</Link></main>;
  const params=await searchParams,query=parseRightsQuery(new URLSearchParams(Object.entries(params).flatMap(([k,v])=>typeof v==="string"?[[k,v]]:[])));
  let report:MediaRightsReport|null=null;
  if(query)try{report=await getMediaRightsReport(payload,operator,query);}catch{}
  return <main className={styles.main} data-dev11>
    <Link className={styles.action} href="/admin" prefetch={false}>← Сегодня</Link>
    <header className={styles.header}><p className={styles.eyebrow}>Редакционная проверка</p><h1>Права на медиа</h1>
      <p>Проверьте, где используются файлы и какие данные о правах записаны в CMS. Отчёт не изменяет материалы, не блокирует публикацию и не является юридическим подтверждением разрешения на каждое использование.</p></header>
    {!query?<p className={styles.warning} role="alert">Некорректный фильтр. <a href={href("all")}>Открыть все записи</a></p>:!report||report.state==="unavailable"?<section className={styles.warning} role="alert" data-dev11-report="unavailable"><h2>Данные недоступны</h2><p>Не удалось получить отчёт. Количество файлов и пробелов неизвестно.</p><a className={styles.action} href={href(query.filter,query.page)}>Повторить проверку</a></section>:<Report report={report}/>}
  </main>;
}
