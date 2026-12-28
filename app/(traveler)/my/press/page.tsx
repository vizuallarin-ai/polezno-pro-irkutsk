import type {Metadata} from "next";
import {getPublicPress} from "@/lib/public-press";
import {PassportMediaSection} from "@/components/passport/passport-media";
import {TravelerDirectoryFrame} from "@/components/traveler/traveler-directory-frame";

export const dynamic="force-dynamic";
export const metadata:Metadata={title:"СМИ о нас | Мой Иркутск",robots:{index:false,follow:false},referrer:"no-referrer"};

export default async function TravelerPress(){
 const {items,unavailable}=process.env.DATABASE_URL?await getPublicPress():{items:[],unavailable:true};
 return <TravelerDirectoryFrame title="СМИ о нас" back="/my/updates" backLabel="Актуальное" description="Публикации и сюжеты о проекте. Оригиналы открываются на сайтах СМИ.">
  {unavailable?<div role="status"><p>Не удалось загрузить публикации. Попробуйте ещё раз.</p><a href="/my/press" className="sh-button sh-button--secondary mt-4">Обновить публикации</a></div>:items.length===0?<p role="status">Публикации пока не добавлены.</p>:<PassportMediaSection enabled items={items} mode="all" travelerMode/>}
 </TravelerDirectoryFrame>;
}
