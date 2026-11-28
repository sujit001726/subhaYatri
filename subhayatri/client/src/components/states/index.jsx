// Shared list/screen states: Skeleton, EmptyState, ErrorState.
// Used across dashboards so loading / empty / error look consistent and
// each state tells the user what to do next.
import React from "react";

const PINE = "#1D7447";

export function Skeleton({ className = "", rows = 3 }) {
  return (
    <div className={`space-y-3 ${className}`} aria-busy="true" aria-live="polite">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="rounded-xl border border-gray-100 bg-white p-4 animate-pulse"
        >
          <div className="h-3.5 w-1/3 rounded bg-gray-100" />
          <div className="mt-3 h-3 w-2/3 rounded bg-gray-100" />
          <div className="mt-2 h-3 w-1/2 rounded bg-gray-100" />
        </div>
      ))}
    </div>
  );
}

export function EmptyState({ title, message, actionLabel, onAction, icon = null }) {
  return (
    <div className="mx-auto max-w-md rounded-2xl border border-gray-100 bg-white px-6 py-12 text-center">
      {icon ? <div className="mx-auto mb-3 text-pine">{icon}</div> : null}
      <p className="font-semibold text-ink">{title}</p>
      {message ? <p className="mt-1 text-sm text-gray-500">{message}</p> : null}
      {actionLabel && onAction ? (
        <button
          onClick={onAction}
          className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-xl px-6 font-semibold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-marigold focus-visible:ring-offset-2"
          style={{ background: PINE }}
        >
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}

export function ErrorState({
  title = "Something went wrong",
  message = "Please check your connection and try again.",
  onRetry,
}) {
  return (
    <div className="mx-auto max-w-md rounded-2xl border border-gray-100 bg-white px-6 py-12 text-center">
      <p className="font-semibold text-rhododendron">{title}</p>
      <p className="mt-1 text-sm text-gray-500">{message}</p>
      {onRetry ? (
        <button
          onClick={onRetry}
          className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-xl px-6 font-semibold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-marigold focus-visible:ring-offset-2"
          style={{ background: PINE }}
        >
          Retry
        </button>
      ) : null}
    </div>
  );
}

export default { Skeleton, EmptyState, ErrorState };
