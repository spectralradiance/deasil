// Species photographed in the current month of any year: what someone might look for outside now.

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Collapse from "@mui/material/Collapse";
import { client } from "../sanity-client";

type Seen = { title: string; slug: string };

// Dates are stored as "2026-05-14T...", so the month is the second part.
const QUERY = `
  *[_type == "species" && defined(slug.current)
    && count(*[_type == "photograph" && references(^._id) && string::split(captureDateTime, "-")[1] == $month]) > 0]
  | order(title asc) { title, "slug": slug.current }
`;

export default function SeenThisMonth() {
  const [seen, setSeen] = useState<Seen[]>([]);
  const [now] = useState(() => new Date());

  useEffect(() => {
    const month = String(now.getMonth() + 1).padStart(2, "0");
    client
      .fetch<Seen[]>(QUERY, { month })
      .then((data) => setSeen(data ?? []))
      .catch((e) => console.error("Error fetching this month's species:", e));
  }, [now]);

  return (
    <Collapse in={seen.length > 0}>
    <p style={{ maxWidth: 900, margin: "0 0 20px", lineHeight: 1.8 }}>
      <strong>Seen in {now.toLocaleDateString("en-US", { month: "long" })} in past years: </strong>
      {seen.map((s, i) => (
        <span key={s.slug}>
          {i > 0 && ", "}
          <Link href={`/photography/species/${s.slug}`} style={{ color: "var(--link)", textDecoration: "none" }}>{s.title}</Link>
        </span>
      ))}
    </p>
    </Collapse>
  );
}
