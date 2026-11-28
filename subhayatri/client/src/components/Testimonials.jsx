import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import api from "../lib/api";

// Testimonials — shows REAL approved reviews pulled from the API.
// No invented quotes or placeholder people. If there are no approved reviews
// yet, we show an honest empty state instead of fake social proof.

const PINE = "#1D7447";

// Small inline star so we don't depend on an icon font. Filled = earned.
function Star({ filled }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill={filled ? "#F5B419" : "none"}
      stroke={filled ? "#F5B419" : "#CBD5D1"}
      strokeWidth="1.8"
      strokeLinejoin="round"
    >
      <path d="M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9 6.8 19.2l1-5.8L3.5 9.2l5.9-.9L12 3z" />
    </svg>
  );
}

function Rating({ value }) {
  const safe = Math.max(0, Math.min(5, Number(value) || 0));
  return (
    <div className="flex gap-0.5" aria-label={`${safe} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} filled={n <= safe} />
      ))}
    </div>
  );
}

function ReviewCard({ review }) {
  const date = review.createdAt
    ? new Date(review.createdAt).toLocaleDateString("en-GB", {
        month: "short",
        year: "numeric",
      })
    : "";
  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-[0_8px_30px_rgba(15,30,46,0.06)] p-6 flex flex-col h-full">
      <Rating value={review.rating} />
      <p className="text-[#0F1E2E]/80 text-sm leading-relaxed mt-4 flex-1">
        “{review.message}”
      </p>
      <div className="mt-5 pt-4 border-t border-gray-100">
        <p className="font-semibold text-[#0F1E2E] text-sm">{review.customerName}</p>
        <p className="text-gray-500 text-xs mt-0.5">
          {review.companyName}
          {review.serviceType ? ` · ${review.serviceType}` : ""}
          {date ? (
            <span className="tabular-nums"> · {date}</span>
          ) : null}
        </p>
      </div>
    </div>
  );
}

const Testimonials = () => {
  const reduceMotion = useReducedMotion();
  const [state, setState] = useState("loading"); // loading | ready | error
  const [reviews, setReviews] = useState([]);

  const load = () => {
    setState("loading");
    api
      .get(`/public/reviews`)
      .then((res) => {
        const approved = (res.data || []).filter(
          (r) => r.status === "approved",
        );
        setReviews(approved);
        setState("ready");
      })
      .catch(() => setState("error"));
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <section className="py-20 bg-[#F2F4F3]">
      <div className="max-w-[1200px] mx-auto px-4">
        <div className="text-center mb-12 max-w-2xl mx-auto">
          <span className="text-[#8A6A1F] font-bold tracking-[0.3em] uppercase text-[10px] mb-3 block">
            Traveller Stories
          </span>
          <h2 className="text-3xl md:text-4xl font-bold text-[#0F1E2E] tracking-tight">
            Reviews from verified travellers
          </h2>
          <p className="text-gray-500 text-base leading-relaxed mt-3">
            Every review below comes from a traveller who completed a booking
            on Subhayatri. We never publish invented or anonymous reviews.
          </p>
        </div>

        {/* Loading */}
        {state === "loading" && (
          <div
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
            aria-busy="true"
          >
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="bg-white rounded-2xl border border-gray-100 p-6 animate-pulse h-56"
              >
                <div className="h-4 w-24 bg-gray-100 rounded" />
                <div className="mt-5 space-y-2">
                  <div className="h-3 bg-gray-100 rounded" />
                  <div className="h-3 bg-gray-100 rounded w-5/6" />
                  <div className="h-3 bg-gray-100 rounded w-4/6" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Error */}
        {state === "error" && (
          <div className="text-center bg-white rounded-2xl border border-gray-100 py-14 px-6 max-w-md mx-auto">
            <p className="text-[#0F1E2E] font-semibold">
              We couldn’t load reviews right now.
            </p>
            <p className="text-gray-500 text-sm mt-1">
              Check your connection and try again.
            </p>
            <button
              onClick={load}
              className="mt-5 inline-flex items-center justify-center min-h-[44px] px-6 rounded-xl text-white font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1D7447] focus-visible:ring-offset-2"
              style={{ background: PINE }}
            >
              Try again
            </button>
          </div>
        )}

        {/* Empty */}
        {state === "ready" && reviews.length === 0 && (
          <div className="text-center bg-white rounded-2xl border border-gray-100 py-14 px-6 max-w-md mx-auto">
            <p className="text-[#0F1E2E] font-semibold">No reviews yet</p>
            <p className="text-gray-500 text-sm mt-1">
              Be the first to book a verified partner and share your experience.
            </p>
            <Link
              to="/explore"
              className="mt-5 inline-flex items-center justify-center min-h-[44px] px-6 rounded-xl text-white font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1D7447] focus-visible:ring-offset-2"
              style={{ background: PINE }}
            >
              Explore partners
            </Link>
          </div>
        )}

        {/* Ready with reviews */}
        {state === "ready" && reviews.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {reviews.map((r, i) => (
              <motion.div
                key={r.id}
                initial={reduceMotion ? false : { opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.4, delay: Math.min(i * 0.05, 0.3) }}
              >
                <ReviewCard review={r} />
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

export default Testimonials;
