export type HelpTopicId =
  | "feed"
  | "explore"
  | "report"
  | "issue"
  | "volunteering"
  | "group"
  | "civic"
  | "messages"
  | "comments"
  | "profile"
  | "map"
  | "activity"
  | "saved"
  | "settings"
  | "admin";

export interface ContextualHelpContent {
  title: string;
  summary: string;
  steps: string[];
  note?: string;
}

export const CONTEXTUAL_HELP: Record<HelpTopicId, ContextualHelpContent> = {
  feed: {
    title: "Your neighbourhood feed",
    summary: "See local reports, updates, and conversations from the Hives you follow.",
    steps: ["Choose a Hive or area", "Open a report to read its details", "Comment or share a useful next step"],
  },
  explore: {
    title: "Explore Hivez",
    summary: "Find people, Hives, and issues worth following in your community.",
    steps: ["Search by name or topic", "Review the result and its context", "Open it to follow or take part"],
  },
  report: {
    title: "Create a local report",
    summary: "Describe what you observed so neighbours can understand the issue and where it is.",
    steps: ["Choose the closest issue category", "Add clear details and a location", "Review the report before sharing"],
    note: "Only share photos and contact details you have permission to publish.",
  },
  issue: {
    title: "Issue community",
    summary: "A place for neighbours to discuss one reported issue and coordinate next steps.",
    steps: ["Read the original report", "Join the discussion or a poll", "Follow actions and verified progress"],
  },
  volunteering: {
    title: "Volunteering",
    summary: "Find community actions and groups working on local issues.",
    steps: ["Browse issues and activities", "Open one to check the details", "Join only actions you can safely support"],
  },
  group: {
    title: "Volunteer group",
    summary: "Coordinate people, conversations, and actions around the issues your group supports.",
    steps: ["Review the group’s linked issues", "Join the discussion or an activity", "Keep updates factual and relevant"],
  },
  civic: {
    title: "Official complaint handoff",
    summary: "Prepare the facts in Hivez, review exactly what you will share, then continue to a verified authority channel.",
    steps: ["Confirm the issue and location", "Check the authority and official source", "Open the portal and submit there"],
    note: "Opening a portal is not a submission. Hivez never marks a complaint as submitted without confirmation.",
  },
  messages: {
    title: "Messages",
    summary: "Have a private conversation with another Hivez member.",
    steps: ["Choose a conversation or find a person", "Write a message in the composer", "Use reactions to acknowledge a message"],
    note: "Respect the other person’s message and privacy preferences.",
  },
  comments: {
    title: "Comments",
    summary: "Add a useful detail or ask a question about this post.",
    steps: ["Read the thread", "Reply to a comment or write a new one", "Use the options menu to report or remove content"],
  },
  profile: {
    title: "Your profile",
    summary: "Manage the details and posts people can see about you.",
    steps: ["Review your profile information", "Edit details you want to share", "Check privacy and account controls in Settings"],
  },
  map: {
    title: "Neighbourhood map",
    summary: "Browse reports by location and open a pin for more context.",
    steps: ["Move or zoom the map", "Choose a report pin", "Open its issue page to follow progress"],
    note: "Your precise location is used only when you choose to share or locate yourself.",
  },
  activity: {
    title: "Activity",
    summary: "Catch up on replies, reactions, and updates connected to your account.",
    steps: ["Open an update to see its context", "Use filters to find recent activity", "Adjust notification preferences in Settings"],
  },
  saved: {
    title: "Saved posts",
    summary: "Keep useful reports and community updates close at hand.",
    steps: ["Save a post from its actions", "Return here to revisit it", "Remove it when you no longer need it"],
  },
  settings: {
    title: "Settings",
    summary: "Control your account, privacy, notifications, and appearance.",
    steps: ["Choose a settings section", "Review each option before changing it", "Use Accessibility for motion and text preferences"],
  },
  admin: {
    title: "Hivez administration",
    summary: "Review platform activity, reports, and access from the admin workspace.",
    steps: ["Choose the section you need", "Review the record and its context", "Make only the moderation or configuration change required"],
    note: "Admin actions may affect other members. Follow Hivez policies and preserve audit context.",
  },
};

export function helpTopicForPath(pathname: string): HelpTopicId {
  if (pathname === "/search") return "explore";
  if (pathname === "/create" || pathname === "/camera") return "report";
  if (pathname.startsWith("/issue-community/")) return "issue";
  if (pathname.startsWith("/volunteer-group/")) return "group";
  if (pathname.startsWith("/post/")) return "comments";
  if (pathname === "/volunteering" || pathname === "/my-volunteering") return "volunteering";
  if (pathname === "/chats") return "messages";
  if (pathname === "/profile" || pathname === "/profile/edit") return "profile";
  if (pathname === "/map") return "map";
  if (pathname === "/activity" || pathname === "/notifications") return "activity";
  if (pathname === "/saved") return "saved";
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return "admin";
  if (pathname.startsWith("/settings")) return "settings";
  return "feed";
}
