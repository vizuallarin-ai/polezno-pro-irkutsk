import Link from "next/link";
import type {ReactNode} from "react";
import styles from "./traveler-directory.module.css";
export function TravelerDirectoryFrame({title,back="/my#city",backLabel="Карта и места",description,headerAction,children}:{title:string;back?:string;backLabel?:string;description?:string;headerAction?:ReactNode;children:ReactNode}){
 return <main className={styles.page}><Link className="sh-button sh-button--secondary" href={back} prefetch={false}>{backLabel}</Link><header className={styles.header}><h1 className="type-page-title">{title}</h1>{headerAction&&<div className={styles.actions}>{headerAction}</div>}{description&&<p className="type-body">{description}</p>}</header>{children}</main>;
}
export function TravelerDirectoryUnavailable({href}:{href:"/my/places"|"/my/routes"}){
 return <div role="status"><p>Не удалось загрузить каталог. Попробуйте снова при наличии связи.</p><a className="sh-button sh-button--secondary" href={href}>Повторить</a></div>;
}
