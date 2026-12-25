import { Metadata } from "next";
import { sectionMetadata } from "@/lib/seo-metadata";
import { getPublicPress } from "@/lib/public-press";
import { PassportMediaSection } from "@/components/passport/passport-media";
export const dynamic="force-dynamic";
export async function generateMetadata():Promise<Metadata>{
 const {items:rows}=await getPublicPress();
 return sectionMetadata("/press",{title:"СМИ о нас",description:"Публикации и сюжеты о проекте «Полезно про Иркутск».",alternates:{canonical:"/press"},robots:{index:rows.length>0,follow:true}});
}
export default async function PressPage(){
 const {items,unavailable}=await getPublicPress();
 return <div className="pt-24 sh-template"><header className="mx-auto max-w-7xl px-6 pt-10 lg:px-8"><h1 className="type-page-title">СМИ о нас</h1><p className="type-lead mt-5 max-w-3xl text-muted-foreground">Публикации и сюжеты о нашем проекте, городских прогулках и паспорте путешественника.</p>{unavailable?<p role="status" className="py-12 text-muted-foreground">Не удалось загрузить публикации. Попробуйте позже.</p>:!items.length&&<p className="py-12 text-muted-foreground">Публикации пока не добавлены.</p>}</header><PassportMediaSection enabled items={items} mode="all"/></div>;
}
