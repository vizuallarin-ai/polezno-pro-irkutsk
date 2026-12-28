import type {Metadata} from "next";
import {UpdatesArchive,type UpdatesQuery} from "@/components/home/updates-archive";
export const dynamic="force-dynamic";
export const metadata:Metadata={title:"Актуальное | Мой Иркутск",robots:{index:false,follow:false},referrer:"no-referrer"};
export default async function TravelerUpdatesPage({searchParams}:{searchParams:Promise<UpdatesQuery>}){return <main><UpdatesArchive query={await searchParams} scope="traveler"/></main>;}
