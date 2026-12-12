// Turns folders and albums (as children of a folder) into Collection items, and the details
// shown beside them in rows view.

import Link from "next/link";
import type { CollectionItem } from "../../components/collection/Collection";
import type { FolderItem } from "./types";
import { builder, getCoverUrl, smugmugResize } from "./utils";

export const FOLDER_COLUMNS = { xs: 2, sm: 3, md: 4, lg: 4 };

const muted = "rgba(128,128,128,0.95)";

function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

export function folderSubtitle(item: FolderItem) {
  const photos = item.total ?? item.photoCount ?? 0;
  return item._type === "folder" && item.childCount
    ? `${plural(item.childCount, "gallery").replace("gallerys", "galleries")} · ${plural(photos, "photo")}`
    : plural(photos, "photo");
}

function previewUrl(p: { image: unknown; sourceUrl: string | null }) {
  if (p.image) return builder.image(p.image as never).width(160).height(160).fit("crop").url();
  if (p.sourceUrl) return smugmugResize(p.sourceUrl, "Th");
  return null;
}

function FolderDetails({ item, href }: { item: FolderItem; href: string }) {
  const previews = (item.previews ?? []).map(previewUrl).filter((u): u is string => !!u);
  return (
    <div style={{ fontSize: 14 }}>
      <h3 style={{ margin: "0 0 4px", fontSize: "1.2em" }}>
        <Link href={href} style={{ color: "inherit", textDecoration: "none" }}>{item.title}</Link>
      </h3>
      <div style={{ color: muted }}>{folderSubtitle(item)}</div>
      {previews.length > 0 && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(64px, 1fr))", gap: 6, margin: "14px 0", maxWidth: 360 }}>
          {previews.map((src) => (
            <Link key={src} href={href} style={{ display: "block", aspectRatio: "1 / 1", borderRadius: 4, overflow: "hidden" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt="" loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
            </Link>
          ))}
        </div>
      )}
      <Link href={href} style={{ color: "#007ACC", textDecoration: "none", fontSize: 13 }}>Open →</Link>
    </div>
  );
}

export function folderToItem(item: FolderItem): CollectionItem {
  const href = item.slug ? `/photography/${item.slug}` : "/photography";
  return {
    id: item._id,
    title: item.title,
    subtitle: folderSubtitle(item),
    href,
    thumb: getCoverUrl(item) ?? "",
    large: item.coverImage ? builder.image(item.coverImage).width(1000).url() : undefined,
    // SmugMug-only covers have no dimensions; 3:2 is the camera's shape.
    width: item.coverDimensions?.width ?? 1500,
    height: item.coverDimensions?.height ?? 1000,
    optimized: !!item.coverImage,
    details: <FolderDetails item={item} href={href} />,
  };
}
