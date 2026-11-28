// Guest session id, stored in localStorage so logged-out visitors still get
// view tracking and preference signals. Shared by ExplorePage and ListingCard.
//
// The key was renamed from "hy_session_id" to "sy_session_id" in the Subhayatri
// rebrand. We migrate the old value once so returning guests keep their history
// instead of being treated as brand new.

const KEY = "sy_session_id";
const LEGACY_KEY = "hy_session_id";

export function getSessionId() {
  try {
    let sid = localStorage.getItem(KEY);
    if (!sid) {
      // One-time migration: reuse the old id if the visitor already had one.
      const legacy = localStorage.getItem(LEGACY_KEY);
      sid = legacy || crypto.randomUUID();
      localStorage.setItem(KEY, sid);
      if (legacy) localStorage.removeItem(LEGACY_KEY);
    }
    return sid;
  } catch {
    // localStorage can throw in private mode or when storage is blocked.
    // Fall back to a volatile id so the page still works this session.
    return crypto.randomUUID();
  }
}
