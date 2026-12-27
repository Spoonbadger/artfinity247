/** Who hears about new orders, uploads and reprints: ADMIN_NOTIFY_EMAIL (comma-separated), else Craig. Server only. */
export const ADMIN_TO: string[] = (() => {
  const list = (process.env.ADMIN_NOTIFY_EMAIL || "").split(",").map((s) => s.trim()).filter(Boolean);
  return list.length ? list : ["craig@theartfinity.com"];
})();
