import Image from "next/image";
import { publicEventPoster } from "@/lib/events/registration";
import styles from "./event-poster.module.css";

export function EventPoster({ media, title, detail = false }: { media: unknown; title: string; detail?: boolean }) {
  const poster = publicEventPoster(media, title);
  if (!poster) return null;
  return (
    <figure className={`${styles.poster} ${detail ? styles.detail : ""}`}>
      <Image
        src={poster.url}
        alt={poster.alt}
        width={poster.width}
        height={poster.height}
        className={styles.image}
        sizes={detail ? "(max-width: 600px) 100vw, 480px" : "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"}
        priority={detail}
      />
    </figure>
  );
}
