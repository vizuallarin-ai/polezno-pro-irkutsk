'use client'

import { useState, useId, useEffect, type PointerEvent } from 'react'
import { useDocumentInfo, useField, useFormFields } from '@payloadcms/ui'
import { DEFAULT_POINT, position, readEditorialCrop, type CropPoint, type EditorialCrop } from '../../lib/editorial-crop'
import styles from './EditorialCropField.module.css'

const frames=[['author','Портрет на главной',1.23,1.12],['about','Портрет на странице «О проекте»',.75,.75],['gallery','Квадрат фотоархива',1,1],['card','Карточка материала',4/3,4/3],['hero','Широкая обложка',2,1.1]] as const
const axes=[['x','По горизонтали'],['y','По вертикали'],['zoom','Масштаб']] as const
export default function EditorialCropField({ path, readOnly }: {path: string;readOnly?: boolean}) {
  const {value,setValue,showError,errorMessage}=useField<EditorialCrop|null>({path})
  const { initialData }=useDocumentInfo()
  const file=useFormFields(([fields])=>fields.file?.value) as File | undefined
  const url=useFormFields(([fields])=>fields.url?.value) as string|undefined
  const mime=useFormFields(([fields])=>fields.mimeType?.value) as string|undefined
  const storedURL=typeof initialData?.url==='string'?initialData.url:''
  const storedType=typeof initialData?.mimeType==='string'?initialData.mimeType:''
  const [local,setLocal]=useState(''), [mode,setMode]=useState<'desktop'|'mobile'>('desktop'), [frame,setFrame]=useState('author')
  useEffect(()=>{ if (!(file instanceof Blob)) { setLocal('');return }; const tmp=URL.createObjectURL(file);setLocal(tmp);return ()=>URL.revokeObjectURL(tmp) },[file])
  const src=local||url||storedURL, kind=(file instanceof Blob?file.type:'')||mime||storedType
  const id=useId(), crop=readEditorialCrop(value), d=crop?.desktop??DEFAULT_POINT, active=mode==='desktop'?d:(crop?.mobile??d)
  const f=frames.find(r=>r[0]===frame)??frames[0]
  function update(patch: Partial<CropPoint>){ if(readOnly)return; const next={...active,...patch};setValue({v:1,desktop:mode==='desktop'?next:d,...(mode==='mobile'?{mobile:next}:crop?.mobile?{mobile:crop.mobile}:{})}) }
  function pick(e: PointerEvent<HTMLButtonElement>){const rect=e.currentTarget.getBoundingClientRect();const pct=(val:number)=>Math.round(Math.max(0,Math.min(100,val)));update({x:pct((e.clientX-rect.left)*100/rect.width),y:pct((e.clientY-rect.top)*100/rect.height)})}
  if(!src || !/^image\/(jpeg|png|webp)$/i.test(kind))return <p className={styles.muted}>Кадрирование доступно для растрового изображения после выбора или сохранения файла.</p>
  return <section className={styles.panel} aria-labelledby={id+'-heading'}>
    <h3 id={id+'-heading'}>Кадрирование для сайта</h3>
    <p className={styles.desc}>Укажите главное на оригинале и подберите масштаб. Справа показан результат для выбранного формата. Оригинал не изменится.</p>
    <div className={styles.actions} role="group" aria-label="Версия кадра">{(['desktop','mobile'] as const).map(k=><button type="button" key={k} aria-pressed={mode===k} onClick={()=>setMode(k)}>{k==='desktop'?'Компьютер':'Телефон'}</button>)}
    <label htmlFor={id+'-format'}>Формат</label><select id={id+'-format'} value={frame} onChange={e=>setFrame(e.target.value)}>{frames.map(r=><option key={r[0]} value={r[0]}>{r[1]}</option>)}</select></div>
    <div className={styles.cols}>
      <figure className={styles.stage}><h4>Оригинал</h4><button className={styles.original} type="button" disabled={readOnly} aria-label="Положение центра внимания. Стрелки сдвигают точку, Shift увеличивает шаг." onPointerDown={e=>{if(e.button!==0)return;e.currentTarget.setPointerCapture(e.pointerId);pick(e)}} onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId)&&e.buttons===1)pick(e)}} onKeyDown={e=>{const step=e.shiftKey?10:1;const a=active;const dirs:Record<string,Partial<CropPoint>>={ArrowLeft:{x:Math.max(0,a.x-step)},ArrowRight:{x:Math.min(100,a.x+step)},ArrowDown:{y:Math.min(100,a.y+step)},ArrowUp:{y:Math.max(0,a.y-step)}};if(dirs[e.key]){e.preventDefault();update(dirs[e.key])}}}>
      {/* eslint-disable-next-line @next/next/no-img-element */}<img src={src} alt="Оригинал фотографии" draggable={false}/><span className={styles.pin} aria-hidden="true" style={{left:active.x+'%',top:active.y+'%'}}/></button><figcaption>Нажмите или перетащите точку. С клавиатуры используйте стрелки.</figcaption></figure>
      <figure className={styles.stage}><h4>Предпросмотр</h4><div className={styles.frame} style={{width:'100%',aspectRatio:mode==='desktop'?f[2]:f[3]}}>
      {/* eslint-disable-next-line @next/next/no-img-element */}<img src={src} alt="Предпросмотр выбранного кадра" style={{objectPosition:position(active),transformOrigin:position(active),transform:'scale('+active.zoom+')'}}/></div><figcaption>{mode==='mobile'&&!crop?.mobile?'Телефон пока использует настройки компьютера.':(mode==='desktop'?'Кадр для компьютера.':'Свой кадр для телефона.')}</figcaption></figure>
    </div>
    {axes.map(([k,label])=><label key={k} htmlFor={id+'-'+k} className={styles.range}>{label}<output aria-hidden="true">{Math.round(active[k]*(k==='zoom'?100:1))}%</output><input id={id+'-'+k} type="range" aria-label={label} aria-valuetext={Math.round(active[k]*(k==='zoom'?100:1))+'%'} min={k==='zoom'?100:0} max={k==='zoom'?250:100} step={1} value={Math.round(active[k]*(k==='zoom'?100:1))} disabled={readOnly} onChange={e=>update({[k]:Number(e.target.value)/(k==='zoom'?100:1)})}/></label>)}
    <div className={styles.actions}>{mode==='mobile'&&crop?.mobile&&<button type="button" disabled={readOnly} onClick={()=>setValue({v:1,desktop:d})}>Использовать кадр компьютера</button>}
    <button type="button" disabled={!crop||readOnly} onClick={()=>setValue(null)}>Сбросить все настройки</button></div>
    <small className={styles.muted}>Сохраните медиазапись, чтобы применить кадр на сайте. Без своей настройки используются исходные кадры сайта. Предпросмотр показывает пропорции, конкретная ширина блока зависит от экрана.</small>
    {showError&&<p role="alert">{errorMessage}</p>}</section>
}
