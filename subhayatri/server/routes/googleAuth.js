// Google OAuth — finds or creates a traveller account, then redirects with token in URL.
// Token is passed via query param so the frontend sets the cookie from its own domain,
// avoiding third-party cookie blocking on Safari/Firefox/iOS.
//
// Google login is OPTIONAL: the strategy and routes are only registered when all
// three Google env vars are present. If any is missing we log a warning and expose
// the routes as 503 stubs, so a missing credential can never crash the whole server.

const express = require("express");
const router = express.Router();
const passport = require("passport");
const GoogleStrategy = require("passport-google-oauth20").Strategy;
const jwt = require("jsonwebtoken");
const prisma = require("../config/prisma");
require("dotenv").config();

const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_CALLBACK_URL } =
  process.env;
const googleConfigured =
  GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET && GOOGLE_CALLBACK_URL;

if (!googleConfigured) {
  console.warn(
    "[GOOGLE_AUTH] Google OAuth is disabled: set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and GOOGLE_CALLBACK_URL to enable it.",
  );

  const disabled = (req, res) =>
    res
      .status(503)
      .json({ error: "Google sign-in is not configured on this server." });
  router.get("/google", disabled);
  router.get("/google/callback", disabled);

  module.exports = router;
  return;
}

passport.use(
  new GoogleStrategy(
    {
      clientID: GOOGLE_CLIENT_ID,
      clientSecret: GOOGLE_CLIENT_SECRET,
      callbackURL: GOOGLE_CALLBACK_URL,
    },
    async (_accessToken, _refreshToken, profile, done) => {
      try {
        const email = profile.emails?.[0]?.value;
        const fullName = profile.displayName;
        const googleId = profile.id;

        let traveller = await prisma.traveller.findFirst({
          where: { googleId },
        });

        if (!traveller && email) {
          traveller = await prisma.traveller.findUnique({
            where: { email },
          });
          if (traveller) {
            traveller = await prisma.traveller.update({
              where: { email },
              data: { googleId, authProvider: "google" },
            });
          }
        }

        if (!traveller) {
          traveller = await prisma.traveller.create({
            data: {
              fullName,
              email,
              googleId,
              authProvider: "google",
              password: "google-oauth-no-password",
              role: "traveller",
            },
          });
        }

        return done(null, traveller);
      } catch (err) {
        console.error("[GOOGLE_AUTH] Strategy error:", err.message);
        return done(err, null);
      }
    },
  ),
);

passport.serializeUser((user, done) => done(null, user.id));
passport.deserializeUser((id, done) => done(null, { id }));

router.get(
  "/google",
  passport.authenticate("google", {
    scope: ["profile", "email"],
    session: false,
  }),
);

router.get("/google/callback", (req, res, next) => {
  passport.authenticate("google", { session: false }, (err, user) => {
    if (err || !user) {
      return res.redirect(`${process.env.CLIENT_URL}/login?error=oauth_failed`);
    }

    const token = jwt.sign(
      {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
      },
      process.env.JWT_SECRET,
      { expiresIn: "24h" },
    );

    // Redirect to frontend with token in URL — frontend sets the cookie from its own domain.
    // This avoids third-party cookie blocking on Safari/Firefox/iOS devices.
    res.redirect(
      `${process.env.CLIENT_URL}/auth/callback?token=${encodeURIComponent(token)}`,
    );
  })(req, res, next);
});

module.exports = router;
