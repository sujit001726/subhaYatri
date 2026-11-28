// Auth routes: login, register, OTP flow, forgot password, session verify

const express = require("express");
const router = express.Router();
const rateLimit = require("express-rate-limit");
const { ipKeyGenerator } = require("express-rate-limit");
const {
  login,
  registerTraveller,
  registerAgent,
  logout,
} = require("../controllers/authController");
const authMiddleware = require("../middleware/authMiddleware");
const {
  sendOTP,
  verifyOTP,
  isOTPVerified,
  clearOTP,
} = require("../services/otpService");
const bcrypt = require("bcryptjs");
const prisma = require("../config/prisma");

const otpRequestLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 5,
  keyGenerator: (req) => req.body.email || ipKeyGenerator(req),
  message: { error: "Too many OTP requests. Please wait 5 minutes." },
});
const otpVerifyLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 5,
  keyGenerator: (req) => req.body.email || ipKeyGenerator(req),
  message: { error: "Too many attempts. Please wait 5 minutes." },
});
const resetPasswordLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 5,
  keyGenerator: (req) => req.body.email || ipKeyGenerator(req),
  message: { error: "Too many reset attempts. Please wait 5 minutes." },
});

router.post("/send-otp", otpRequestLimiter, async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ error: "Email is required" });

    const existing =
      (await prisma.traveller.findUnique({ where: { email } })) ||
      (await prisma.agent.findUnique({ where: { email } }));
    if (existing)
      return res.status(400).json({ error: "Email already registered" });

    const r = await sendOTP(email, "registration");
    res.json({
      message: r.sent ? "OTP sent to your email" : "OTP generated (dev mode)",
      ...(r.devOtp ? { devOtp: r.devOtp } : {}),
    });
  } catch (err) {
    console.error("Send OTP Error:", err);
    res.status(500).json({ error: "Failed to send OTP. Check email config." });
  }
});

router.post("/verify-otp", otpVerifyLimiter, async (req, res) => {
  try {
    const { email, otp } = req.body;
    if (!email || !otp)
      return res.status(400).json({ error: "Email and OTP are required" });
    const result = verifyOTP(email, otp);
    if (!result.valid) return res.status(400).json({ error: result.reason });
    res.json({ message: "OTP verified successfully" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Guide activation (STEP 3) ──────────────────────────────────────────────
// A guide is created (invited) by an agency with no password. The guide then
// requests an OTP to their email and sets a password to activate the account.
router.post("/guide/send-otp", otpRequestLimiter, async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ error: "Email is required" });
    const guide = await prisma.guide.findUnique({ where: { email } });
    if (!guide)
      return res.status(404).json({
        error: "No guide invitation found for this email. Ask your agency to add you.",
      });
    const r = await sendOTP(email, "registration");
    res.json({
      message: r.sent ? "OTP sent to your email" : "OTP generated (dev mode)",
      ...(r.devOtp ? { devOtp: r.devOtp } : {}),
    });
  } catch (err) {
    console.error("Guide send-otp error:", err);
    res.status(500).json({ error: "Failed to send OTP" });
  }
});

router.post("/guide/set-password", otpVerifyLimiter, async (req, res) => {
  try {
    const { email, otp, password } = req.body;
    if (!email || !otp || !password)
      return res
        .status(400)
        .json({ error: "Email, OTP and a new password are required" });
    if (String(password).length < 6)
      return res
        .status(400)
        .json({ error: "Password must be at least 6 characters" });

    const guide = await prisma.guide.findUnique({ where: { email } });
    if (!guide)
      return res.status(404).json({ error: "No guide account for this email" });

    const result = verifyOTP(email, otp);
    if (!result.valid) return res.status(400).json({ error: result.reason });

    const hashed = await bcrypt.hash(password, 12);
    const updated = await prisma.guide.update({
      where: { email },
      data: { password: hashed, lastLoginAt: new Date() },
    });
    clearOTP(email);

    // Log them straight in after activation.
    const jwt = require("jsonwebtoken");
    const token = jwt.sign(
      {
        id: updated.id,
        email: updated.email,
        role: "guide",
        type: "guide",
        agentId: updated.agentId,
      },
      process.env.JWT_SECRET,
      { expiresIn: "24h" },
    );
    res
      .cookie("hv_token", token, {
        expires: new Date(Date.now() + 24 * 60 * 60 * 1000),
        httpOnly: true,
        secure: true,
        sameSite: "none",
      })
      .json({
        message: "Account activated",
        user: {
          id: updated.id,
          email: updated.email,
          fullName: updated.fullName,
          role: "guide",
        },
      });
  } catch (err) {
    console.error("Guide set-password error:", err);
    res.status(500).json({ error: "Could not activate account" });
  }
});

router.post("/login", login);
router.post("/register/traveller", registerTraveller);
router.post("/register/agent", registerAgent);
router.get("/logout", logout);

router.post(
  "/forgot-password/send-otp",
  otpRequestLimiter,
  async (req, res) => {
    try {
      const { email } = req.body;
      if (!email) return res.status(400).json({ error: "Email is required" });

      const user =
        (await prisma.traveller.findUnique({ where: { email } })) ||
        (await prisma.agent.findUnique({ where: { email } }));

      if (!user)
        return res.json({
          message: "If this email is registered, an OTP has been sent.",
        });

      let r;
      try {
        r = await sendOTP(email, "password-reset");
      } catch (smtpErr) {
        return res
          .status(500)
          .json({ error: "Failed to send OTP email. Please try again." });
      }
      res.json({
        message: r.sent ? "OTP sent to your email" : "OTP generated (dev mode)",
        ...(r.devOtp ? { devOtp: r.devOtp } : {}),
      });
    } catch (err) {
      res.status(500).json({ error: "Failed to send OTP." });
    }
  },
);

router.post(
  "/forgot-password/verify-otp",
  otpVerifyLimiter,
  async (req, res) => {
    try {
      const { email, otp } = req.body;
      if (!email || !otp)
        return res.status(400).json({ error: "Email and OTP are required" });
      const result = verifyOTP(email, otp);
      if (!result.valid) return res.status(400).json({ error: result.reason });
      res.json({ message: "OTP verified. You may now reset your password." });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  },
);

router.post(
  "/forgot-password/reset",
  resetPasswordLimiter,
  async (req, res) => {
    try {
      const { email, password, confirmPassword } = req.body;
      if (!email || !password || !confirmPassword)
        return res.status(400).json({ error: "All fields are required" });
      if (password !== confirmPassword)
        return res.status(400).json({ error: "Passwords do not match" });
      if (password.length < 6)
        return res
          .status(400)
          .json({ error: "Password must be at least 6 characters" });
      if (!isOTPVerified(email))
        return res
          .status(403)
          .json({ error: "OTP not verified. Please start over." });

      const hashed = await bcrypt.hash(password, 12);

      const traveller = await prisma.traveller.findUnique({
        where: { email },
      });
      if (traveller) {
        await prisma.traveller.update({
          where: { email },
          data: { password: hashed },
        });
      } else {
        const agent = await prisma.agent.findUnique({ where: { email } });
        if (!agent) return res.status(404).json({ error: "Account not found" });
        await prisma.agent.update({
          where: { email },
          data: { password: hashed },
        });
      }

      clearOTP(email);
      res.json({ message: "Password reset successfully. You can now log in." });
    } catch (err) {
      console.error("Reset Password Error:", err);
      res.status(500).json({ error: "Failed to reset password." });
    }
  },
);

// exchanges a URL token (from Google OAuth redirect) for an HTTP-only cookie
router.post("/set-cookie", async (req, res) => {
  try {
    const { token } = req.body;
    if (!token) return res.status(400).json({ error: "Token required" });

    const decoded = require("jsonwebtoken").verify(
      token,
      process.env.JWT_SECRET,
    );

    // fetch the real user to return full profile
    let user;
    if (decoded.role === "traveller") {
      user = await prisma.traveller.findUnique({
        where: { id: decoded.id },
        omit: { password: true },
      });
    } else if (decoded.role === "agent") {
      user = await prisma.agent.findUnique({
        where: { id: decoded.id },
        omit: { password: true },
      });
    }

    res.cookie("hv_token", token, {
      expires: new Date(Date.now() + 24 * 60 * 60 * 1000),
      httpOnly: true,
      secure: true,
      sameSite: "none",
    });

    res.json({ ok: true, user: user || decoded });
  } catch (err) {
    res.status(401).json({ error: "Invalid token" });
  }
});

router.get("/verify", authMiddleware, async (req, res) => {
  try {
    if (req.user.role === "superadmin")
      return res.json({ valid: true, user: req.user });

    let user;
    if (req.user.role === "agent") {
      user = await prisma.agent.findUnique({
        where: { id: req.user.id },
        omit: { password: true },
      });
    } else if (req.user.role === "guide") {
      user = await prisma.guide.findUnique({
        where: { id: req.user.id },
        omit: { password: true },
      });
    } else {
      user = await prisma.traveller.findUnique({
        where: { id: req.user.id },
        omit: { password: true },
      });
    }

    if (!user) return res.status(401).json({ valid: false });
    res.json({ valid: true, user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
