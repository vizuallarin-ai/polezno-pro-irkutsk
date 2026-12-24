export type RecordSummary={id:string;label:string;status:"published"|"not-published"|"check-required"};
export type RecordList={records:RecordSummary[];page:number;total:number;hasNext:boolean};
export type Usage={label:string;href:string;editHref:string;crop:"supported"|"original";rights:"confirmed-photo"|"not-verified"};
export type MediaReadiness={file:"public-ready"|"incomplete";crop:"configured"|"default"|"invalid"|"not-supported";uses:Usage[];usageStatus:"checked"|"unavailable";partial:true};
export type RecordDetail={id:string;label:string;editHref:string;readiness:"verified-public"|"not-published"|"not-verified"|"native-only";previewHref?:string;media?:MediaReadiness};
