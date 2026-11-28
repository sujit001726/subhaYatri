// Role gate — use AFTER authMiddleware so req.user is set.
//
//   router.get("/x", authMiddleware, requireRole("agent"), handler)
//   router.get("/y", authMiddleware, requireRole("superadmin", "guide"), handler)
//
// Returns 401 if there is no authenticated user, 403 if their role is not allowed.
module.exports = function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !req.user.role) {
      return res.status(401).json({ error: "Authentication required" });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res
        .status(403)
        .json({ error: "You do not have permission to perform this action" });
    }
    next();
  };
};
