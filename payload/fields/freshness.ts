import type { Field, FieldAccess } from "payload";
import { canManageContent } from "../access";
const editorial: FieldAccess = ({req}) => canManageContent({req});
const noWrite: FieldAccess = () => false;
export function freshnessFields(): Field {
  return { name: "freshness", label: "Новое на портале", type: "group",
    access: { read: editorial, create: editorial, update: editorial },
    admin: { description: "Размещение только в блоке новых материалов; не заменяет публикацию, права или актуальность." },
    fields: [
      { name: "mode", type: "select", label: "Размещение", defaultValue: "auto",
        options:[{label:"Автоматически",value:"auto"},{label:"Не показывать",value:"hidden"},{label:"Закрепить",value:"pinned"}] },
      { name: "announcementAt", type: "date", label: "Дата значимого анонса", admin:{date:{pickerAppearance:"dayAndTime"},description:"Только подтверждённый анонс, не дата технического редактирования."} },
      { name: "pinOrder", type: "number", label: "Порядок закрепления", min:1,max:2, admin:{condition:(_data,sibling)=>sibling?.mode==="pinned"} },
      { name: "pinUntil", type: "date", label: "Закрепить до", admin:{date:{pickerAppearance:"dayAndTime"},condition:(_data,sibling)=>sibling?.mode==="pinned"} },
      // Revision is submitted by native form; hook verifies and controls the actual increment.
      { name: "revision", type: "number", label: "Версия размещения", defaultValue:0, admin:{readOnly:true} },
      { name: "changedAt", type: "date", label: "Изменено", access:{create:noWrite,update:noWrite},admin:{readOnly:true,date:{pickerAppearance:"dayAndTime"}} },
      { name: "changedBy", type: "number", label: "ID редактора", access:{create:noWrite,update:noWrite},admin:{readOnly:true} },
    ] };
}
export const routeFirstPublishedField: Field = { name:"firstPublishedAt",type:"date",label:"Первая зафиксированная публикация",
  access:{create:noWrite,update:noWrite},admin:{readOnly:true,date:{pickerAppearance:"dayAndTime"},description:"Только новая публикация после внедрения функции. Старые даты не восстанавливаются автоматически."} };