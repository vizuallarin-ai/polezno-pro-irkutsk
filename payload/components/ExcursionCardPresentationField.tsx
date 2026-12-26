'use client'

import CardPresentationField from "./CardPresentationField";

/** Same frame and media-binding semantics, with collection-specific wording. */
export default function ExcursionCardPresentationField(props:{path:string;readOnly?:boolean}) {
 return <CardPresentationField {...props} kind="excursion"/>;
}
