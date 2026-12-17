export interface ContextualHelpContent {
  title: string;
  summary: string;
  actions: string;
  steps: string[];
  note: string;
}

const helpContent: Record<string, ContextualHelpContent> = {
  feed: {
    title: "Your neighbourhood feed",
    summary: "See local reports and conversations shared by people and groups you follow.",
    actions: "Respond, save a useful update, or open a report to see its discussion and progress.",
    steps: ["Browse updates", "Join the conversation", "Follow useful changes"],
    note: "Respect the people involved and keep personal details out of public replies.",
  },
  explore: {
    title: "Explore Hivez",
    summary: "Find people, posts, and issue communities across Hivez.",
    actions: "Search by name or topic, then open a result to view its public details.",
    steps: ["Search a topic", "Review results", "Open a community"],
    note: "Search results follow the visibility and privacy settings chosen by their authors.",
  },
  create: {
    title: "Create a post or report",
    summary: "Share a local update or document a civic issue for your community.",
    actions: "Choose a post or report, add only the details needed, and review its audience before sharing.",
    steps: ["Choose a format", "Add context", "Review and share"],
    note: "A draft stays private until you submit it.",
  },
  issue: {
    title: "Issue details",
    summary: "This page brings a local report, its community, and progress updates together.",
    actions: "Review the evidence, join the issue community, or take part in a volunteer action.",
    steps: ["Review the report", "Coordinate locally", "Record progress"],
    note: "Community confirmation is not the same as an official government resolution.",
  },
  groups: {
    title: "Volunteering groups",
    summary: "Groups help neighbours coordinate around a shared issue or place.",
    actions: "Open a group to review linked issues, join discussions, and take part in activities.",
    steps: ["Choose a group", "Meet the organizers", "Join an action"],
    note: "Group membership does not grant access to anyone’s private messages or account data.",
  },
  group: {
    title: "This volunteer group",
    summary: "Use this workspace to coordinate updates, issues, members, and real-world actions.",
    actions: "Check the linked issues first, then join discussions or choose an activity. Official complaints are prepared for review before you leave Hivez.",
    steps: ["Review linked issues", "Coordinate with members", "Record the next step"],
    note: "Only share information that the group is allowed to see. An official complaint is not submitted by Hivez.",
  },
  civic: {
    title: "Prepare an official complaint",
    summary: "Hivez can prepare a complaint from a group’s linked issue and match it to a verified public channel when the jurisdiction is known.",
    actions: "Review the issue, destination, and text. Copy the draft or continue to the authority’s own service.",
    steps: ["Confirm issue and place", "Review the authority", "Submit on its service"],
    note: "Hivez does not submit the complaint or claim an official reference number. The authority receives only what you choose to submit there.",
  },
  comments: {
    title: "Replies",
    summary: "Replies keep questions and useful context alongside the original post.",
    actions: "Write a reply, respond to a specific comment, mention a Hivez member, or use the comment actions to like, report, copy, or remove your own comment.",
    steps: ["Read the post", "Reply in context", "Keep the thread useful"],
    note: "Do not share private messages or another person’s personal information in a public thread.",
  },
  messages: {
    title: "Messages",
    summary: "Private conversations are listed on the left; the open conversation stays in its own scrollable thread.",
    actions: "Search or start a conversation, review the participant at the top, then write and send a message.",
    steps: ["Choose a conversation", "Read the thread", "Write a message"],
    note: "Messages are private to their participants. Never copy them into a public complaint or report without consent.",
  },
  profile: {
    title: "Your profile",
    summary: "Your profile shows the public details and community activity you have chosen to share.",
    actions: "Edit your profile, review your posts, or visit settings to manage visibility and account preferences.",
    steps: ["Review your details", "Choose what to share", "Update preferences"],
    note: "Privacy and account controls are available in Settings.",
  },
  account: {
    title: "Account and settings",
    summary: "Settings control your account, privacy, accessibility, appearance, and data options.",
    actions: "Choose a section, read the current setting, and save changes only when you are ready.",
    steps: ["Choose a section", "Review the setting", "Save your choice"],
    note: "Some account changes may require you to sign in again.",
  },
  map: {
    title: "Neighbourhood map",
    summary: "Explore reports around a place without sharing your exact location automatically.",
    actions: "Pan or zoom the map, open a report for details, and use location controls only when you choose.",
    steps: ["Choose an area", "Open a report", "Review its context"],
    note: "Location permission is requested only when you use a location-dependent action.",
  },
  activity: {
    title: "Activity",
    summary: "See updates that matter to your account and the communities you take part in.",
    actions: "Open an update to return to the relevant post, group, or conversation.",
    steps: ["Review updates", "Open the context", "Choose your next step"],
    note: "An activity notice is not a promise that an external authority has acted.",
  },
  saved: {
    title: "Saved posts",
    summary: "Keep useful posts and reports together for later reference.",
    actions: "Open a saved item to return to its original community context.",
    steps: ["Save a useful post", "Find it here", "Return when needed"],
    note: "Saving a post does not change who can see it.",
  },
  default: {
    title: "Using Hivez",
    summary: "Hivez connects local reports, neighbour conversations, and volunteer action.",
    actions: "Use the page’s main action to continue, and open linked items for their full context.",
    steps: ["Find the context", "Choose an action", "Follow the update"],
    note: "Use Hivez’s privacy controls before sharing personal or location information.",
  },
};

export function getContextualHelp(pathname: string, area?: string) {
  if (area && helpContent[area]) return helpContent[area];
  if (pathname === "/") return helpContent.feed;
  if (pathname === "/search") return helpContent.explore;
  if (pathname === "/create") return helpContent.create;
  if (pathname === "/chats") return helpContent.messages;
  if (pathname === "/profile" || pathname.startsWith("/profile/")) return helpContent.profile;
  if (pathname.startsWith("/settings")) return helpContent.account;
  if (pathname.startsWith("/issue-community/") || pathname.startsWith("/post/")) return helpContent.issue;
  if (pathname.startsWith("/volunteer-group/")) return helpContent.group;
  if (pathname === "/volunteering" || pathname === "/my-volunteering") return helpContent.groups;
  if (pathname === "/map") return helpContent.map;
  if (pathname === "/activity" || pathname === "/notifications") return helpContent.activity;
  if (pathname === "/saved") return helpContent.saved;
  return helpContent.default;
}
