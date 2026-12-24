"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {FACT_TARGETS,FACT_TARGET_TYPES,FACT_SOURCE_KINDS,FACT_STATES,factSourceLabels,factStateLabels,factField,type FactTargetType,type FactState,type FactSourceKind,type FactRef} from "@/lib/admin/fact-evidence-contract";
import styles from "./fact-evidence.module.css";

type Summary={id:number;title:string};
type Evidence={state:FactState;storedState:FactState;targetDeleted:boolean;staleEvidence:boolean;sourceKind:FactSourceKind|null;sourceUrl:string|null;sourceNote:string|null;checkedDate:string|null;nextReviewDate:string|null;checkedBy:number|null;comment:string|null;updatedBy:number|null;revision:number;dueKey:string|null};
type History={id:string;revision:number;actor_id:number|null;action:"reviewed"|"claim_changed"|"target_deleted";created_at:string;previous_state:FactState|null;state:FactState;checked_date:string|null;next_review_date:string|null;source_kind:FactSourceKind|null;source_url:string|null;source_note:string|null;comment:string|null};
type Detail={title:string;ref:FactRef;claim:Record<string,unknown>|null;claimToken:string|null;targetExists:boolean;today:string;revision:number;evidence:Evidence|null;history:History[]};
type Due={id:string;target:FactTargetType;targetId:number;fieldKey:string;state:FactState;dueAt:string|null;targetDeleted:boolean;revision:number;dedupKey:string};
type Draft={state:FactState;sourceKind:FactSourceKind|"";sourceUrl:string;sourceNote:string;checkedDate:string;nextReviewDate:string;comment:string};
const blank=():Draft=>({state:"unverified",sourceKind:"",sourceUrl:"",sourceNote:"",checkedDate:"",nextReviewDate:"",comment:""});
const actionLabels={reviewed:"Редакционная проверка",claim_changed:"Факт изменился: подтверждение снято",target_deleted:"Объект удалён: подтверждение снято"};
const labels:Record<string,string>={value:"Текущее значение",startDate:"Начало",endDate:"Окончание",latitude:"Широта",longitude:"Долгота"};
function showValue(value:unknown,key:string):string{
 if(value===null||value===undefined||value==="")return "Не указано";
 if((key==="startDate"||key==="endDate")&&typeof value==="string"&&Number.isFinite(Date.parse(value)))return new Intl.DateTimeFormat("ru-RU",{timeZone:"Asia/Irkutsk",dateStyle:"medium",timeStyle:"short"}).format(new Date(value))+" (Иркутск)";
 return typeof value==="string"||typeof value==="number"||typeof value==="boolean"?String(value):JSON.stringify(value);
}
async function request<T>(params:Record<string,string>,body?:unknown):Promise<T>{
 const url="/api/admin/fact-evidence"+(Object.keys(params).length?"?"+new URLSearchParams(params).toString():"");
 const response=await fetch(url,{credentials:"same-origin",cache:"no-store",...(body===undefined?{}:{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)})});
 const data=await response.json().catch(()=>null);
 if(!response.ok||!data)throw Error(typeof data?.error==="string"?data.error:"Не удалось загрузить журнал фактов.");
 return data as T;
}
export function FactEvidencePanel({canWrite,initialRef=null}:{canWrite:boolean;initialRef?:FactRef|null}){
 const [target,setTarget]=useState<FactTargetType>(initialRef?.target??"events"),[query,setQuery]=useState(""),[records,setRecords]=useState<Summary[]>([]),[page,setPage]=useState(1),[total,setTotal]=useState<number|null>(null);
 const [selectedId,setSelectedId]=useState(initialRef?String(initialRef.targetId):""),[fieldKey,setFieldKey]=useState(initialRef?.fieldKey??"schedule"),[detail,setDetail]=useState<Detail|null>(null),[draft,setDraft]=useState<Draft>(blank);
 const [due,setDue]=useState<Due[]|null>(null),[duePage,setDuePage]=useState(1),[dueTotal,setDueTotal]=useState(0);
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[message,setMessage]=useState("");
 useEffect(()=>{if(!initialRef)return;let active=true;setBusy(true);setError("");setTarget(initialRef.target);setSelectedId(String(initialRef.targetId));setFieldKey(initialRef.fieldKey);
  request<Detail>({mode:"detail",target:initialRef.target,targetId:String(initialRef.targetId),fieldKey:initialRef.fieldKey}).then(d=>{if(active)applyDetail(d);}).catch(e=>{if(active)setError(e.message);}).finally(()=>{if(active)setBusy(false);});return()=>{active=false;};},[initialRef]);
 const fields=FACT_TARGETS[target].fields;
 const policy=factField(target,fieldKey);
 function resetDetail(){setDetail(null);setDraft(blank());setMessage("");}
 async function run(fn:()=>Promise<void>){if(busy)return;setBusy(true);setError("");setMessage("");try{await fn();}catch(e){setError(e instanceof Error?e.message:"Не удалось выполнить действие.");}finally{setBusy(false);}}
 async function loadTargets(nextPage=1){
  const data=await request<{records:Summary[];total:number;page:number}>({mode:"targets",target,q:query,page:String(nextPage)});
  setRecords(data.records);setTotal(data.total);setPage(data.page);setSelectedId("");resetDetail();
 }
 async function loadDetail(ref:FactRef){
  const next=await request<Detail>({mode:"detail",target:ref.target,targetId:String(ref.targetId),fieldKey:ref.fieldKey});
  applyDetail(next);
 }
 function applyDetail(next:Detail){
  setDetail(next);const e=next.evidence;
  setDraft(e?{state:e.state,sourceKind:e.sourceKind||"",sourceUrl:e.sourceUrl||"",sourceNote:e.sourceNote||"",checkedDate:e.checkedDate||"",nextReviewDate:e.nextReviewDate||"",comment:e.comment||""}:blank());
 }
 async function loadDue(nextPage=1){const data=await request<{records:Due[];total:number;page:number}>({mode:"due",page:String(nextPage)});setDue(data.records);setDueTotal(data.total);setDuePage(data.page);}
 function update<K extends keyof Draft>(key:K,value:Draft[K]){setDraft(previous=>({...previous,[key]:value}));}
 function selectedRef():FactRef|null{const id=Number(selectedId);return Number.isSafeInteger(id)&&id>0&&policy?{target,targetId:id,fieldKey}:null;}
 const save=()=>run(async()=>{
  if(!detail||!detail.targetExists||!detail.claimToken||!canWrite)return;
  await request({}, {...detail.ref,baseRevision:detail.revision,claimToken:detail.claimToken,...draft});
  await loadDetail(detail.ref);setMessage("Проверка сохранена в журнале.");
  if(due!==null)await loadDue(duePage);
 });
 return <div className={styles.page}>
  <header className={styles.card}><Link href="/admin" className={styles.action}>К экрану «Сегодня»</Link><h1>Проверка фактов</h1><p>Иркутск · редакционный журнал. Источник, дата фактической проверки и условия повторной проверки относятся к конкретному полю существующей записи. Изменение проверенного поля снимает подтверждение.</p><p className={styles.muted}>Журнал приватный. Старые материалы не блокируются при отсутствии проверок. Раздел не подтверждает наличие билетов, свободных дат или договорённостей.</p>{!canWrite&&<p role="status" className={styles.notice}>Технический доступ: только чтение.</p>}</header>
  {error&&<p role="alert" className={styles.notice+" "+styles.error}>{error}</p>}
  {message&&<p role="status" className={styles.notice}>{message}</p>}
  <section className={styles.card} aria-labelledby="fact-targets-title"><h2 id="fact-targets-title">Найти запись и поле</h2>
   <div className={styles.fields}><label>Тип записи<select value={target} disabled={busy} onChange={event=>{const next=event.target.value as FactTargetType;setTarget(next);setFieldKey(Object.keys(FACT_TARGETS[next].fields)[0]);setRecords([]);setTotal(null);setSelectedId("");resetDetail();}}>{FACT_TARGET_TYPES.map(t=><option key={t} value={t}>{FACT_TARGETS[t].label}</option>)}</select></label>
   <label>Поиск по названию<input value={query} maxLength={100} disabled={busy} onChange={e=>setQuery(e.target.value)}/></label></div>
   <div className={styles.actions}><button type="button" disabled={busy} onClick={()=>run(()=>loadTargets())}>Найти записи</button>{total!==null&&<span>{total===0?"Записи не найдены":"Найдено: "+total}</span>}{page>1&&<button type="button" disabled={busy} onClick={()=>run(()=>loadTargets(page-1))}>Назад</button>}{total!==null&&page*20<total&&<button type="button" disabled={busy} onClick={()=>run(()=>loadTargets(page+1))}>Далее</button>}</div>
   <div className={styles.fields}><label>Запись<select value={selectedId} disabled={busy} onChange={e=>{setSelectedId(e.target.value);resetDetail();}}><option value="">Выберите запись</option>{selectedId&&!records.some(r=>String(r.id)===selectedId)&&<option value={selectedId}>Запись #{selectedId}</option>}{records.map(r=><option key={r.id} value={r.id}>{r.title||"Запись #"+r.id}</option>)}</select></label>
   <label>Факт / поле<select value={fieldKey} disabled={busy} onChange={e=>{setFieldKey(e.target.value);resetDetail();}}>{Object.entries(fields).map(([key,f])=><option key={key} value={key}>{f.label}</option>)}</select></label></div>
   <button type="button" disabled={busy||!selectedRef()} onClick={()=>run(async()=>{const ref=selectedRef();if(ref)await loadDetail(ref);})}>Открыть факт</button>
  </section>
  {detail&&<section className={styles.card} aria-labelledby="fact-detail-title"><h2 id="fact-detail-title">{detail.title}</h2><p>{FACT_TARGETS[detail.ref.target].label} · {factField(detail.ref.target,detail.ref.fieldKey)?.label}</p>
   <span className={styles.status} data-fact-state={detail.evidence?.state||"unverified"}>{factStateLabels[detail.evidence?.state||"unverified"]}</span>
   {!detail.targetExists?<p role="alert" className={styles.notice}>Объект удалён. История сохранена; повторное подтверждение невозможно.</p>:<dl className={styles.claim}>{Object.entries(detail.claim||{}).map(([key,value])=><div key={key}><dt>{labels[key]||key}</dt><dd>{showValue(value,key)}</dd></div>)}</dl>}
   {detail.evidence?.staleEvidence&&<p role="alert" className={styles.notice}>Проверенное значение изменилось; требуется новая проверка.</p>}
   {detail.evidence?.checkedDate&&<p>Проверено: {detail.evidence.checkedDate}; следующая проверка: {detail.evidence.nextReviewDate||"не назначена"}. Проверяющий #{detail.evidence.checkedBy}.</p>}
   {detail.targetExists&&canWrite?<form className={styles.fields} onSubmit={event=>{event.preventDefault();void save();}}>
     <label>Состояние<select disabled={busy} value={draft.state} onChange={e=>update("state",e.target.value as FactState)}>{FACT_STATES.map(state=><option key={state} value={state}>{factStateLabels[state]}</option>)}</select></label>
     <label>Тип источника<select disabled={busy} value={draft.sourceKind} onChange={e=>update("sourceKind",e.target.value as Draft["sourceKind"])}><option value="">Не указан</option>{FACT_SOURCE_KINDS.map(kind=><option key={kind} value={kind}>{factSourceLabels[kind]}</option>)}</select></label>
     <label>Ссылка на источник (http/https)<input type="url" maxLength={2048} disabled={busy} value={draft.sourceUrl} onChange={e=>update("sourceUrl",e.target.value)}/></label>
     <label>Дата фактической проверки<input type="date" disabled={busy} max={detail.today} value={draft.checkedDate} onChange={e=>update("checkedDate",e.target.value)}/></label>
     <label>Следующая проверка<input type="date" disabled={busy} value={draft.nextReviewDate} onChange={e=>update("nextReviewDate",e.target.value)}/><small>Если не указана, для подтверждения назначается срок по политике до {factField(detail.ref.target,detail.ref.fieldKey)?.intervalDays} дней, для даты события возможно раньше.</small></label>
     <label>Пояснение к источнику<textarea maxLength={2000} disabled={busy} value={draft.sourceNote} onChange={e=>update("sourceNote",e.target.value)}/></label>
     <label>Редакционный комментарий<textarea maxLength={2000} disabled={busy} value={draft.comment} onChange={e=>update("comment",e.target.value)}/></label>
     <div className={styles.actions}><button type="submit" className={styles.primary} disabled={busy}>Сохранить проверку</button><button type="button" disabled={busy} onClick={()=>run(()=>loadDetail(detail.ref))}>Обновить факт</button></div>
    </form>:detail.evidence&&<dl className={styles.claim}><dt>Источник</dt><dd>{detail.evidence.sourceKind?factSourceLabels[detail.evidence.sourceKind]:"Не указан"}</dd><dd>{detail.evidence.sourceUrl||""}</dd><dd>{detail.evidence.sourceNote||""}</dd><dt>Комментарий</dt><dd>{detail.evidence.comment||"Нет"}</dd></dl>}
   <h3>История проверок</h3>{detail.history.length===0?<p className={styles.muted}>Проверок пока нет.</p>:<div className={styles.history}>{detail.history.map(h=><details key={h.id}><summary>Версия {h.revision} · {actionLabels[h.action]} · {new Date(h.created_at).toLocaleString("ru-RU",{timeZone:"Asia/Irkutsk"})}</summary><p>{h.actor_id?"Проверяющий #"+h.actor_id:"Система (изменение исходного поля)"}</p><p>Состояние: {factStateLabels[h.state]}</p><p>{h.checked_date?"Дата проверки: "+h.checked_date:""}</p><p>{h.next_review_date?"Следующая проверка: "+h.next_review_date:""}</p><p>{h.source_url||""}</p><p>{h.source_note||""}</p><p>{h.comment||""}</p></details>)}</div>}
  </section>}
  <section className={styles.card} aria-labelledby="fact-due-title"><h2 id="fact-due-title">Требуют проверки</h2><p className={styles.muted}>Только уже внесённые в журнал факты, а не все материалы сайта. Задачи можно создать вручную в <Link href="/admin/editor-tasks">редакционной очереди</Link>. Автоматические уведомления пока отключены.</p><div className={styles.actions}><button type="button" disabled={busy} onClick={()=>run(()=>loadDue())}>Показать факты</button>{due!==null&&<span>Всего: {dueTotal}</span>}{duePage>1&&<button type="button" disabled={busy} onClick={()=>run(()=>loadDue(duePage-1))}>Назад</button>}{due!==null&&duePage*30<dueTotal&&<button type="button" disabled={busy} onClick={()=>run(()=>loadDue(duePage+1))}>Далее</button>}</div>
   {due!==null&&due.length===0&&<p>Нет фактов, требующих проверки.</p>}{due&&<ul className={styles.list}>{due.map(e=><li key={e.id}><strong>{FACT_TARGETS[e.target].label} · #{e.targetId} · {factField(e.target,e.fieldKey)?.label}</strong><span>{factStateLabels[e.state]}{e.dueAt?" · "+e.dueAt:""}{e.targetDeleted?" · объект удалён":""}</span><button type="button" disabled={busy} onClick={()=>run(async()=>{setTarget(e.target);setFieldKey(e.fieldKey);setSelectedId(String(e.targetId));setRecords([]);setTotal(null);await loadDetail({target:e.target,targetId:e.targetId,fieldKey:e.fieldKey});})}>Открыть для проверки</button></li>)}</ul>}
  </section>
  {busy&&<p role="status" aria-busy="true">Загрузка журнала фактов…</p>}
 </div>;
}
