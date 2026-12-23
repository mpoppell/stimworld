

function rail(item) {
  if (item.status !== "open") return "";
  if (item.waiting) return "waiting";
  if (item.in_progress) return "in_progress";
  if (item.focus) return "focus";
  if (item.today) return "today";
  if (item.ongoing) return "ongoing";
  return "";
}

export { rail };
