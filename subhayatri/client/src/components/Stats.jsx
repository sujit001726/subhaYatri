// Live platform stats from GET /api/public/stats. No invented numbers.
// The whole section hides if the request fails or every number is zero,
// and individual zero metrics are omitted.
import React, { useEffect, useState } from "react";
import api from "../lib/api";

const LABELS = {
  verifiedAgencies: "Verified agencies",
  licensedGuides: "Licensed guides",
  completedTreks: "Completed treks",
};

export default function Stats() {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    api
      .get("/public/stats")
      .then((res) => setStats(res.data))
      .catch(() => setStats(null));
  }, []);

  if (!stats) return null;
  const entries = Object.entries(LABELS).filter(([k]) => (stats[k] || 0) > 0);
  if (entries.length === 0) return null;

  return (
    <section className="bg-white py-14">
      <div className="mx-auto grid max-w-4xl grid-cols-1 gap-8 px-4 sm:grid-cols-3">
        {entries.map(([key, label]) => (
          <div key={key} className="text-center">
            <div className="text-4xl font-bold tabular-nums text-pine">
              {stats[key].toLocaleString()}
            </div>
            <div className="mt-1 text-sm text-gray-500">{label}</div>
          </div>
        ))}
      </div>
    </section>
  );
}
