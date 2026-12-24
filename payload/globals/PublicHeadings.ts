import type { GlobalConfig, Field } from "payload";
import { contentCrud } from "../access";
import { ADMIN_GROUP } from "../admin-groups";
import { GLOBAL_VERSIONS } from "../versioning";
import { lockPublicHeadingsWrite, comparePublicHeadingWrite, headingAfterChange } from "@/lib/admin/heading-edit";
import { PUBLIC_HEADINGS, PUBLIC_HEADING_GROUPS } from "@/lib/public-headings-registry";
import { normalizeHeading } from "@/lib/public-headings";
import { headingAdminLocationHint } from "@/lib/admin/page-field-registry";

export const PublicHeadings: GlobalConfig = {
  slug:"public-headings",
  label:"Заголовки страниц",
  admin:{
    group:ADMIN_GROUP.EDITORIAL,
    description:"Редактирование видимых заголовков, подзаголовков и надзаголовков по страницам. Enter задаёт реальный перенос строки. При очистке поле возвращает исходный текст после сохранения. SEO, адреса и тексты записей здесь не меняются."
  },
  access:{read:()=>true,update:contentCrud,readVersions:contentCrud},
  versions:GLOBAL_VERSIONS,
  hooks:{beforeOperation:[lockPublicHeadingsWrite],beforeChange:[comparePublicHeadingWrite],afterChange:[headingAfterChange]},
  fields:[
    {type:"tabs",tabs:Object.entries(PUBLIC_HEADING_GROUPS).filter(([group])=>PUBLIC_HEADINGS.some(d=>d.group===group)).map(([group,label])=>({
      label,
      fields:PUBLIC_HEADINGS.filter(d=>d.group===group).map(d=>({
        name:d.key, type:"textarea", label:d.label, maxLength:600, defaultValue:d.default,
        admin:{placeholder:d.default, rows:d.role==="heading"?3:4,
          description:"Введите текст. Enter задаёт перенос строки. По умолчанию: "+d.default.replace(/\n/g," / ")+" "+headingAdminLocationHint(d.key)},
        hooks:{beforeValidate:[({value,previousValue})=>value === undefined ? previousValue ?? d.default : normalizeHeading(value) || d.default]},
        validate:(value)=> typeof value!=="string" || (!/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/u.test(value)&&value.length<=600&&value.split("\n").length<=12) || "Допустим обычный текст до 600 символов, не больше 12 строк.",
      } as Field)),
    }))},
  ],
};
