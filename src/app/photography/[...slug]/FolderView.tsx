// The galleries and sub-folders inside a folder, in masonry, grid or rows view.

"use client";

import Link from "next/link";
import Collection, { type ViewMode } from "../../components/collection/Collection";
import ViewControls, { useStoredState, VIEW_MODES } from "../../components/collection/ViewControls";
import type { FolderData } from "./types";
import { FOLDER_COLUMNS, folderToItem } from "./folderItems";

interface Props {
  folderData: FolderData;
  parentPath: string;
}

export default function FolderView({ folderData, parentPath }: Props) {
  // Hide galleries with no photos yet (as the photography index does).
  const items = (folderData.children ?? []).filter((c) => (c.total ?? c.photoCount ?? 0) > 0);
  const [view, setView] = useStoredState<ViewMode>("folders:view", "masonry", VIEW_MODES);

  return (
    <main style={{ maxWidth: 1200, margin: "0 auto", padding: 24 }}>
      <h1 style={{ margin: "0 0 12px 0" }}>{folderData.title}</h1>
      <Link href={parentPath} style={{ color: "var(--link)", textDecoration: "none", fontSize: "14px", display: "inline-block" }}>
        ← Back to Photos
      </Link>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12, margin: "8px 0 20px" }}>
        <span style={{ color: "var(--muted)", fontSize: 14 }}>
          {items.length} {items.length === 1 ? "gallery" : "galleries"}
        </span>
        {items.length > 0 && <ViewControls view={view} onView={setView} />}
      </div>

      {items.length === 0 && <p style={{ color: "var(--muted)" }}>No galleries in this folder yet.</p>}

      <Collection
        sections={[{ label: null, items: items.map(folderToItem) }]}
        view={view}
        columns={FOLDER_COLUMNS}
        captions="always"
      />
    </main>
  );
}
