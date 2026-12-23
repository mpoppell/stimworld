

const MARKERS = [["focus", "Focus", "target"], ["in_progress", "In progress", "autorenew"], ["waiting", "Waiting", "hourglass_top"],
                 ["watching", "Watching", "visibility"], ["ongoing", "Ongoing", "history"]];
const FILTERS = [["all", "All open"], ["today", "Today"], ["focus", "Focus"], ["in_progress", "In progress"],
                 ["waiting", "Waiting"], ["watching", "Watching"], ["ongoing", "Ongoing"], ["done", "Completed"]];
const IMPORTANCE = [["critical", "Critical"], ["high", "High"], ["normal", "Normal"], ["low", "Low"]];
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const TITLES = { today: "Today", week: "Week", streams: "Streams", blueprint: "Blueprint", settings: "Settings", display: "Wall" };
const STREAM_LIMIT = 12;
const SOURCE_NAMES = { gmail: "Gmail", outlook: "Outlook", asana: "Asana" };
const SORTS = [["mine", "My order"], ["score", "Priority"], ["updated", "Updated"], ["due", "Due"]];

export { DAYS, FILTERS, IMPORTANCE, MARKERS, SORTS, SOURCE_NAMES, STREAM_LIMIT, TITLES };
