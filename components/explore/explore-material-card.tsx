import { MaterialVisualCard } from "@/components/visual/material-visual-card";
import type { ExploreMaterialView } from "@/lib/explore";
import { getPhotoByMediaId } from "@/lib/photos";

export async function ExploreMaterialCard({ material }: { material: ExploreMaterialView }) {
  const photo = material.coverMediaId ? await getPhotoByMediaId(material.coverMediaId) : null;
  return <MaterialVisualCard material={material} photoCredit={photo?.authorName} />;
}
