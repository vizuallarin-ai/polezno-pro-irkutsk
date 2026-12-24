import type { ReactNode } from "react";
import type { OwnerDashboardModel, TodayMetric, TodayTask } from "../dashboard/fetch-owner-dashboard";
import { OWNER_TIMEZONE } from "@/lib/leads/crm";
import styles from "./owner-dashboard.module.css";
import {EditorialSignalsPanel} from "./EditorialSignalsPanel";

const formatDate=(value:string)=>new Intl.DateTimeFormat("ru-RU",{timeZone:OWNER_TIMEZONE,day:"numeric",month:"long",year:"numeric"}).format(new Date(value));
const formatShort=(value:string)=>new Intl.DateTimeFormat("ru-RU",{timeZone:OWNER_TIMEZONE,day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"}).format(new Date(value));
const roleLabel={admin:"Владелец",editor:"Редактор",developer:"Разработчик"} as const;
const stateLabels={ok:"Готово",warn:"Уточнить",fail:"Требует внимания",unknown:"Не проверено"} as const;

function Metric({metric:m}:{metric:TodayMetric}){
  return <li className={styles.metric} data-today-metric={m.id} data-count={m.value===null?"unavailable":m.value}>
    <a className={styles.metricLink} href={m.href}>
      <span className={styles.metricLabel}>{m.label}</span>
      <strong className={m.value===null?styles.unknown:styles.metricValue}>{m.value===null?"Ошибка":m.value.toLocaleString("ru-RU")}</strong>
      <span className={styles.metricNote}>{m.value===null?"Данные недоступны; не означает 0.":m.note??"Количество записей в списке"}</span>
      <span className={styles.metricAction}>Открыть список</span>
    </a>
  </li>;
}
function Task({task:t}:{task:TodayTask}){
  return <li className={styles.task} data-today-task data-priority={t.priority}>
    <div className={styles.taskCopy}><div className={styles.taskTags}><span className={styles.priority}>{t.priorityLabel}</span><span>{t.kind}</span></div>
      <h3>{t.title}</h3><p>{t.detail}</p>
      <div className={styles.taskMeta}><span>{t.responsibility}</span><span>{t.dueAt?<time dateTime={t.dueAt}>{formatShort(t.dueAt)}</time>:"Срок не задан"}</span>{t.total>1&&<span>В списке: {t.total}</span>}</div>
    </div>
    <a className={styles.taskButton} href={t.href} aria-label={`Открыть: ${t.title}`}>Открыть</a>
  </li>;
}

export function OwnerDashboardPanel({model:m,editorialTools}:{model:OwnerDashboardModel;editorialTools?:ReactNode}){
  return <div className={styles.today} data-today-workspace data-role={m.role}>
    <header className={styles.header}>
      <div><p className={styles.eyebrow}>Рабочее пространство · Иркутск</p><h1>Сегодня</h1>
        <p className={styles.subhead}><time dateTime={m.generatedAt}>{formatDate(m.generatedAt)}</time> · {roleLabel[m.role]}</p>
      </div>
      <a className={styles.button} href={m.siteUrl} target="_blank" rel="noopener noreferrer">Открыть сайт <span className={styles.externalText}>в новой вкладке</span></a>
    </header>
    <div className={styles.checkRow} role="status"><span>Проверка данных: <time dateTime={m.generatedAt}>{formatShort(m.generatedAt)}</time> (Иркутск)</span><a className={styles.linkButton} href={`/admin?period=${m.period}`}>Обновить</a></div>
    {m.errors.length>0&&<section aria-labelledby="today-errors" className={styles.notice}>
      <h2 id="today-errors">Часть данных недоступна</h2><p>Доступные результаты остаются на экране. Неудачная проверка не считается нулём. История предыдущей успешной проверки пока не хранится.</p>
      <ul>{m.errors.map(e=><li key={e}>{e}</li>)}</ul><a className={styles.button} href={`/admin?period=${m.period}`}>Повторить проверку</a>
    </section>}
    <EditorialSignalsPanel/>
    <div className={styles.columns}>
      <section className={styles.panel} aria-labelledby="today-priority">
        <h2 id="today-priority">В первую очередь</h2>
        <p className={styles.explain}>До пяти первых действий по реальным статусам и срокам. Показана общая очередь доступной роли; персональные назначения пока не ведутся.</p>
        {m.tasks.length?<ul className={styles.taskList}>{m.tasks.map(task=><Task key={task.id} task={task}/>)}</ul>:
          <p className={styles.empty}>{m.errors.length?"По доступным источникам срочные записи не найдены; часть данных не проверена.":"В доступных источниках нет записей, требующих этих действий."}</p>}
      </section>
      <aside className={styles.panel} aria-labelledby="today-actions">
        <h2 id="today-actions">Моя работа</h2>
        <p className={styles.explain}>Частые действия без поиска по меню.</p>
        <ul className={styles.actions}>{m.actions.map(a=><li key={a.href}><a className={styles.actionLink} href={a.href}>{a.label}</a></li>)}</ul>
      </aside>

      <section className={styles.panel} aria-labelledby="today-data">
        <div className={styles.sectionHeader}>
          <div><h2 id="today-data">Данные</h2><p className={styles.explain}>Числа из базы, не из показанных строк. По карточке откроется тот же отфильтрованный список.</p></div>
          {m.includeLeads&&<nav aria-label="Период поступления заявок" className={styles.period}>{([1,7,30] as const).map(days=><a key={days} href={`/admin?period=${days}`} aria-current={days===m.period?"page":undefined}>{days===1?"Сегодня":`${days} дней`}</a>)}</nav>}
        </div>
        <ul className={styles.metrics}>{m.metrics.map(metric=><Metric key={metric.id} metric={metric}/>)}</ul>
        <p className={styles.explain}>«Получено» относится к выбранному периоду; текущие статусы и сроки показаны без ограничения по дате поступления. Суммы заявок не означают бронирования, продажи или выручку.</p>
      </section>
      <section className={styles.panel} aria-labelledby="today-week">
        <h2 id="today-week">Ближайшие 7 дней</h2>
        <p className={styles.explain}>Предстоящие даты начала опубликованных событий{m.includeLeads?" и следующих контактов":""}, начиная с текущего времени; сроки по Иркутску. Планирование публикаций пока не ведётся.</p>
        {m.agendaSources.map(source=><p className={styles.sourceLine} key={source.label}>{source.label}: {source.status==="unavailable"?"ошибка загрузки":`показано ${source.shown} из ${source.total}`} <a className={styles.linkButton} href={source.href}>Список</a></p>)}
        {m.agenda.length?<ul className={styles.agenda}>{m.agenda.map(item=><li key={item.id}><time dateTime={item.at}>{formatShort(item.at)}</time><strong>{item.title}</strong><span>{item.kind}</span><a className={styles.linkButton} href={item.href} aria-label={`Открыть: ${item.title}`}>Открыть</a></li>)}</ul>:
          <p className={styles.empty}>{m.agendaSources.every(s=>s.status==="ok")?"Запланированных записей нет.":"Доступных записей нет; часть источников не проверена."}</p>}
      </section>
    </div>

    <details className={styles.panel}>
      <summary>Проверка контента и готовности</summary>
      <p className={styles.explain}>По каждому разделу проверяем до 40 последних подходящих записей. Это ограниченная проверка существующего правила публичной готовности, а не полный аудит прав и фактов. Если выборки недостаточно, вывод «Не проверено».</p>
      <ul className={styles.sampleList}>{m.samples.map(s=><li key={s.id}><a className={styles.linkButton} href={s.href}>{s.label}</a><span>{s.checked===null?"Ошибка загрузки":`Проверено ${s.checked} из ${s.total} · прошло проверку ${s.ready} из ${s.checked}`}</span></li>)}</ul>
      <h3>Минимальные критерии: {m.readiness.okCount} из {m.readiness.totalCount}</h3>
      <ul className={styles.sampleList}>{m.readiness.criteria.map(c=><li key={c.id}><div><strong>{c.label}</strong><span className={styles.state} data-state={c.state}>{stateLabels[c.state]}</span><p>{c.detail}</p></div><a className={styles.linkButton} href={c.href}>{c.cta}</a></li>)}</ul>
    </details>
    {editorialTools&&<details className={styles.panel}><summary>Редакционные ссылки</summary>{editorialTools}</details>}
    {m.includeLeads&&<section className={styles.panel} aria-labelledby="today-system"><h2 id="today-system">Системные оповещения</h2>
      <ul className={styles.system}><li>{m.notification}</li><li>Публикации, обновление кэша и восстановление резервной копии на этом экране пока не проверяются автоматически.</li></ul>
    </section>}
  </div>;
}
