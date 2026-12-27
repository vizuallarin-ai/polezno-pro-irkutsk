interface AtlasPoint { id:string; order:number; title:string; hasStamp?:boolean; x:number; y:number }
interface AtlasLabel { name:string; x:number; y:number; angle:number; len:number; major:boolean; way:number }
interface AtlasData { W:number; H:number; bounds:{west:number;south:number;east:number;north:number}; points:AtlasPoint[]; labels:AtlasLabel[] }
export interface R1AtlasHandle { select(id:string):void; dispose():void }
export function mountR1Atlas(root:HTMLElement,data:AtlasData,onSelect:(id:string)=>void):R1AtlasHandle;