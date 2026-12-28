import type {Metadata} from "next";
import {getSiteSettings} from "@/lib/site-settings";
import {sectionMetadata} from "@/lib/seo-metadata";
import {UpdatesArchive,defaultUpdatesPage,type UpdatesQuery} from "@/components/home/updates-archive";
export const dynamic="force-dynamic";
type Props={searchParams:Promise<UpdatesQuery>};
export async function generateMetadata({searchParams}:Props):Promise<Metadata>{
 const [query,settings]=await Promise.all([searchParams,getSiteSettings()]);
 const filtered=Object.keys(query).length>0;
 const data=settings.homeFreshnessEnabled&&!filtered?await defaultUpdatesPage():null;
 return sectionMetadata("/updates",{title:"Актуальное",description:"Подтверждённые публикации, маршруты, мероприятия, анонсы и СМИ проекта.",robots:{index:data?.completeness==="complete"&&data.items.length>0,follow:true}});
}
export default async function UpdatesPage({searchParams}:Props){return <UpdatesArchive query={await searchParams} scope="site"/>;}
