'use client'

import { useEffect, useId, useState } from 'react'
import { useField, useFormFields } from '@payloadcms/ui'
import { cardCoverMediaId, readCardPresentation, cardFrameForDevice, cardFrameImageStyle, DEFAULT_CARD_FRAME, DEFAULT_CARD_COVER_FRAME, type CardFrame, type CardPresentation, type CardDevice } from '../../lib/card-presentation'
import styles from './EditorialCropField.module.css'
import { R1_STATIC_ASSET } from '../../lib/route-geometry/r1-static-preview'
import { routeCardCoverSource,routeCardPortrait,routeNativeCoverPreview,type NativeCoverPreview } from '../../lib/route-card-cover-source'
import art from '../../components/visual/editorial-card.module.css'

type Preview = NativeCoverPreview
function formMediaId(selection:unknown):number|undefined {
 const raw=selection && typeof selection==='object' && 'value' in selection ? selection.value : selection
 return cardCoverMediaId(typeof raw==='string' && /^\d+$/.test(raw)?Number(raw):raw)
}
export default function CardPresentationField({path,readOnly,kind="route"}:{path:string;readOnly?:boolean;kind?:"route"|"excursion"}) {
 const subject=kind==="excursion"?"экскурсии":"маршрута"
 const {value,setValue,showError,errorMessage}=useField<CardPresentation|null>({path})
 const selection=useFormFields(([fields])=>fields.cover?.value)
 const routeSlug=useFormFields(([fields])=>fields.slug?.value)
 const legacy=useFormFields(([fields])=>fields.coverUrl?.value)
 const routeSource=routeCardCoverSource(kind,routeSlug,typeof legacy==='string'?legacy:undefined)
 const automaticMap=routeSource.automaticMap
 const mediaId=formMediaId(selection),id=useId()
 const [device,setDevice]=useState<CardDevice>('desktop')
 const [loaded,setLoaded]=useState<{id:number;preview?:Preview;failed?:boolean}>()
 const parsed=readCardPresentation(value),parsedMediaId=parsed?.mediaId,custom=parsedMediaId===mediaId?parsed:undefined
 const active=custom?cardFrameForDevice(custom,device):DEFAULT_CARD_FRAME
 const preview=loaded?.id===mediaId?loaded?.preview:undefined
 const defaultPortrait=kind==="route"&&routeCardPortrait(preview?.width,preview?.height,Boolean(custom))
 // Form selection can change without altering the underlying Media record.
 // Server hook remains the independent enforcement for direct API updates.
 useEffect(()=>{
  if(!readOnly&&selection!==undefined&&parsedMediaId!==undefined&&parsedMediaId!==mediaId)setValue(null)
 },[mediaId,selection,parsedMediaId,readOnly,setValue])
 useEffect(()=>{
  if(!mediaId)return
  const controller=new AbortController()
  fetch(`/api/media/${mediaId}?depth=0`,{credentials:'same-origin',cache:'no-store',signal:controller.signal})
   .then(async response=>{
    if(!response.ok)throw Error('Media unavailable')
    const preview=routeNativeCoverPreview(await response.json(),mediaId)
    if(!preview)throw Error('Image unavailable')
    if(!controller.signal.aborted)setLoaded({id:mediaId,preview})
   }).catch(()=>{if(!controller.signal.aborted)setLoaded({id:mediaId,failed:true})})
  return ()=>controller.abort()
 },[mediaId])
 function change(frame:CardFrame) {
  if(readOnly||!mediaId)return
  const p:CardPresentation=custom??{v:1,mediaId,desktop:DEFAULT_CARD_FRAME}
  setValue(device==='desktop'?{...p,desktop:frame}:{...p,mobile:frame})
 }
 return <section className={styles.panel} aria-labelledby={id+'-heading'}>
  <h3 id={id+'-heading'}>Обложка карточки {subject}</h3>
  <p className={styles.desc}>Настраивает только карточку {kind==="excursion"?"этой экскурсии":"этого маршрута"}. Исходная фотография и другие разделы не меняются.</p>
  {!mediaId&&kind==="route"&&routeSource.unrecognizedLegacy&&<p role="status" data-route-unrecognized-cover-source>Указанный старый URL не распознан как допустимая обложка; он сохранён, но изображение по нему не загружается. Выберите загруженный файл.</p>}
  {!mediaId?automaticMap?<figure className={styles.stage} data-route-auto-cover-preview>
   <h4>Автоматическая обложка · 16:9</h4>
   <div className={styles.frame} style={{width:'100%',aspectRatio:16/9}}>
    {/* eslint-disable-next-line @next/next/no-img-element -- same local licensed fallback as the public card */}
    <img src={R1_STATIC_ASSET} alt="Карта района улицы Карла Маркса" style={{objectFit:'cover',objectPosition:'center'}}/>
   </div>
   <figcaption>Сайт автоматически использует карту и заполняет кадр без растяжения. Чтобы выбрать другую обложку и настроить её кадрирование, загрузите фотографию в поле «Обложка» выше.</figcaption>
   <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors</a>
  </figure>:kind==="route"&&routeSource.approvedVisual&&routeSource.url?<figure className={styles.stage} data-route-approved-cover-preview>
    <h4>Согласованная обложка · 16:9</h4>
    <div className={styles.frame} style={{width:'100%',aspectRatio:16/9}}>
     {/* eslint-disable-next-line @next/next/no-img-element -- same approved local route image as the catalogue */}
     <img src={routeSource.url} alt={routeSource.approvedVisual.alt} style={{objectFit:'contain'}}/>
    </div>
    <figcaption>{routeSource.approvedVisual.credit}. Для настройки кадра выберите загруженную обложку.</figcaption>
   </figure>:kind==="route"&&routeSource.url?<p role="status" data-route-legacy-cover-source>В каталоге указан прежний источник обложки по URL. Публичность файла и право кадрирования здесь не подтверждены. Чтобы увидеть и настроить кадр, выберите загруженный файл.</p>:<p>Выберите загруженную обложку выше.</p>:!preview?<p role="status">{loaded?.id===mediaId&&loaded?.failed?'Изображение недоступно. Проверьте выбранный файл.':'Загружаем изображение…'}</p>:<>
   {preview.visibility!=='public'&&<p role="status">Изображение не публичное. Посетителям оно недоступно; проверьте готовность материала к публикации.</p>}
   <div className={styles.actions} role="group" aria-label="Устройство">
    {(['desktop','mobile'] as const).map(d=><button type="button" key={d} aria-pressed={device===d} onClick={()=>setDevice(d)}>{d==='desktop'?'Компьютер':'Телефон'}</button>)}
   </div>
   <div className={styles.cols}>
    <figure className={styles.stage}><h4>Оригинал</h4><div className={styles.original}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={preview.url} alt="Исходная обложка" draggable={false}/></div></figure>
    <figure className={styles.stage}><h4>Кадр 16:9</h4><div className={styles.frame} style={{width:'100%',aspectRatio:16/9}}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {defaultPortrait?<div className={art.portraitStrip}>
        <img src={preview.url} alt="Предпросмотр карточки" className={art.portraitThumb} style={{objectFit:'contain'}}/>
        <div className={art.portraitNote}><span>Фото</span><strong>Маршрут</strong></div>
       </div>:<img src={preview.url} alt="Предпросмотр карточки" style={cardFrameImageStyle(active)}/>}</div>
      <figcaption>{!custom?'Пока кадр не задан, действует исходное оформление без автоматического кадрирования.':device==='mobile'&&!custom.mobile?'Телефон наследует кадр компьютера.':'Предпросмотр выбранного кадра.'}</figcaption></figure>
   </div>
   {kind==="route"&&<p className={styles.muted}>Заполняйте кадр только при наличии права на обрезку фотографии. Исходный файл не изменяется.</p>}
   <div className={styles.actions} role="group" aria-label="Режим кадра">
    <button type="button" aria-pressed={active.fit==='contain'&&!defaultPortrait} disabled={readOnly} onClick={()=>change(DEFAULT_CARD_FRAME)}>Вместить целиком</button>
    <button type="button" aria-pressed={active.fit==='cover'} disabled={readOnly} onClick={()=>change(active.fit==='cover'?active:DEFAULT_CARD_COVER_FRAME)}>Заполнить кадр</button>
   </div>
   {active.fit==='cover'&&([['x','По горизонтали'],['y','По вертикали'],['zoom','Масштаб']] as const).map(([k,label])=><label key={k} htmlFor={id+'-'+k} className={styles.range}>{label}<output>{Math.round(active[k]*(k==='zoom'?100:1))}%</output><input id={id+'-'+k} type="range" min={k==='zoom'?100:0} max={k==='zoom'?250:100} step={1} value={Math.round(active[k]*(k==='zoom'?100:1))} disabled={readOnly} onChange={e=>change({...active,[k]:Number(e.target.value)/(k==='zoom'?100:1)})}/></label>)}
   <div className={styles.actions}>
    {device==='mobile'&&custom?.mobile&&<button type="button" disabled={readOnly} onClick={()=>setValue({v:1,mediaId:custom.mediaId,desktop:custom.desktop})}>Использовать кадр компьютера</button>}
    <button type="button" disabled={readOnly||!custom} onClick={()=>setValue(null)}>Сбросить оформление</button>
   </div>
   <small className={styles.muted}>Сохраните {kind==="excursion"?"экскурсию":"маршрут"}, чтобы применить кадр на сайте. При замене изображения прежние настройки сбрасываются.</small>
  </>}
  {showError&&<p role="alert">{errorMessage}</p>}
 </section>
}
