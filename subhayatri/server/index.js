// Server entry point

const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const morgan = require("morgan");
const crypto = require("crypto");
const path = require("path");
require("dotenv").config();

const passport = require("passport");
const authRoutes = require("./routes/auth");
const dashboardRoutes = require("./routes/dashboard");
const publicRoutes = require("./routes/public");
const agentRoutes = require("./routes/agent");
const planRoutes = require("./routes/plan");
const guideRoutes = require("./routes/guide");
const complaintRoutes = require("./routes/complaint");
const peakscanRoutes = require("./routes/peakscan");
const googleAuthRoutes = require("./routes/googleAuth");
const checkLicenseExpiries = require("./services/licenseWatcher");
const { recomputeAll } = require("./services/trustScore");

const app = express();
const PORT = process.env.PORT || 5000;
const isProd = process.env.NODE_ENV === "production";

// Allowed CORS origins come from CORS_ORIGINS (comma separated), e.g.
//   CORS_ORIGINS=https://subhayatri.ujjwalrupakheti.com.np,https://staging.example.com
// In development we fall back to the usual localhost dev ports so the app
// runs out of the box without extra configuration.
const allowedOrigins = (process.env.CORS_ORIGINS || "")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);
if (allowedOrigins.length === 0 && !isProd) {
  allowedOrigins.push("http://localhost:5173", "http://localhost:5174");
}

app.use(
  cors({
    origin(origin, cb) {
      // Allow requests with no Origin header (curl, server-to-server, same-origin)
      // and any explicitly whitelisted origin.
      if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
      return cb(new Error(`Origin ${origin} is not allowed by CORS`));
    },
    credentials: true,
  }),
);

app.use(express.json());
app.use(cookieParser());
app.use(passport.initialize());
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// Attach a short request id, surfaced to clients via header and in error
// responses so a user can quote it when reporting a problem.
app.use((req, res, next) => {
  req.id = crypto.randomUUID();
  res.setHeader("X-Request-Id", req.id);
  next();
});

// HTTP request logging — development only (replaces the old console.log line
// that ran on every request in every environment).
if (!isProd) {
  app.use(morgan("dev"));
}

app.use("/api/auth", authRoutes);
app.use("/api/auth", googleAuthRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/public", publicRoutes);
app.use("/api/agent", agentRoutes);
app.use("/api/plan", planRoutes);
app.use("/api/guide", guideRoutes);
app.use("/api/complaints", complaintRoutes);
app.use("/api/peakscan", peakscanRoutes);

app.get("/", (req, res) =>
  res.json({ message: "Subhayatri API is running", status: "OK" }),
);

app.use((req, res) => {
  res.status(404).json({ error: `Endpoint not found: ${req.url}` });
});

// Central error handler: log the full error server-side, but return only a
// generic message plus the request id. Never leak stack traces or internal
// details to the client.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(
    `[ERROR] [req ${req.id}] ${req.method} ${req.originalUrl} ->`,
    err,
  );
  res.status(err.status || 500).json({
    error: "Something went wrong",
    requestId: req.id,
  });
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  checkLicenseExpiries();
  setInterval(checkLicenseExpiries, 1000 * 60 * 60 * 24);
  // Nightly Trust Score recompute for all agencies (STEP 6).
  setInterval(
    () => recomputeAll().catch((e) => console.error("[trustScore]", e.message)),
    1000 * 60 * 60 * 24,
  );
});

module.exports = app;
