/* eslint-disable react-hooks/set-state-in-effect, react-hooks/exhaustive-deps */
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  addDoc,
  collection,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import {
  ArrowLeft,
  BadgeCheck,
  Check,
  CheckCheck,
  Heart,
  MessageCircle,
  Search,
  UserPlus,
  X,
  Sparkles,
  SquarePen,
  ArrowUp,
  ArrowUpRight,
  LoaderCircle,
} from "lucide-react";
import "./Chats.css";

import { useAuth } from "@/context/AuthContext";
import { useLiveProfiles } from "@/hooks/useLiveProfile";
import HivezLoader from "@/components/common/HivezLoader";
import { db } from "@/firebase/firebase";
import { ULTRA_BEE_ID, ULTRA_BEE_PROFILE, ULTRA_BEE_TAGLINE, ULTRA_BEE_WELCOME, ultraBeeChatIdFor } from "@/constants/ultraBee";
import { requestUltraBeeReply } from "@/services/ultraBee";
import type { FeedPost } from "@/components/feed/Feed";
import { canMessageUser } from "@/services/privacy";
import { sendTextViaDm } from "@/services/dmSharing";
import { listenToAccessiblePost } from "@/services/postAccess";
import { toast } from "sonner";
import type { TimestampLike } from "@/types/timestamp";

interface ChatUser {
  uid: string;
  username: string;
  displayName: string;
  photoURL: string;
  verified?: boolean;
  bio?: string;
}

interface ChatDoc {
  id: string;
  participants: string[];
  participantProfiles: Record<string, ChatUser>;
  lastMessage?: string;
  lastMessageAt?: TimestampLike | null;
  lastMessageSenderId?: string;
  unreadCounts?: Record<string, number>;
  typing?: Record<string, boolean>;
}

interface MessageDoc {
  id: string;
  clientId?: string;
  text: string;
  senderId: string;
  messageType?: "TEXT" | "POST_SHARE";
  postId?: string;
  postAuthorId?: string;
  createdAt?: TimestampLike | null;
  readBy?: string[];
  reactions?: Record<string, string>;
}

function chatIdFor(a: string, b: string) {
  return [a, b].sort().join("_");
}

function formatTime(timestamp?: TimestampLike | null) {
  if (!timestamp?.toDate) return "";
  return timestamp.toDate().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function formatListTime(timestamp?: TimestampLike | null) {
  if (!timestamp?.toDate) return "";
  const date = timestamp.toDate();
  const now = new Date();
  const sameDay = date.toDateString() === now.toDateString();
  if (sameDay) return formatTime(timestamp);
  return date.toLocaleDateString([], { month: "short", day: "numeric" });
}

function formatMessageDay(timestamp?: TimestampLike | null) {
  const date = timestamp?.toDate?.();
  if (!date) return "Today";
  const today = new Date();
  if (date.toDateString() === today.toDateString()) return "Today";
  today.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return "Yesterday";
  return date.toLocaleDateString([], { month: "short", day: "numeric", ...(date.getFullYear() !== new Date().getFullYear() ? { year: "numeric" } : {}) });
}

function localTimestamp(date = new Date()) {
  return {
    seconds: Math.floor(date.getTime() / 1000),
    toDate: () => date,
  };
}

function serializeTimestamp(timestamp?: TimestampLike | null) {
  return timestamp?.toDate ? timestamp.toDate().getTime() : null;
}

function restoreTimestamp(value: unknown) {
  if (!value) return null;
  if (typeof value === "object" && value && "toDate" in value) return value as TimestampLike;
  return localTimestamp(new Date(value as string | number | Date));
}

export default function Chats() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [me, setMe] = useState<ChatUser | null>(null);
  const [chats, setChats] = useState<ChatDoc[]>([]);
  const [localChats, setLocalChats] = useState<ChatDoc[]>([]);
  const [selectedChatId, setSelectedChatId] = useState<string | null>(null);
  const [mobileThreadOpen, setMobileThreadOpen] = useState(false);
  const [wideViewport, setWideViewport] = useState(() => window.innerWidth >= 768);
  const [messages, setMessages] = useState<MessageDoc[]>([]);
  const [localMessages, setLocalMessages] = useState<Record<string, MessageDoc[]>>({});
  const [draftChat, setDraftChat] = useState<ChatDoc | null>(null);
  const [pendingMessages, setPendingMessages] = useState<Record<string, MessageDoc[]>>({});
  const [messageText, setMessageText] = useState("");
  const [conversationSearch, setConversationSearch] = useState("");
  const [inboxFilter, setInboxFilter] = useState<"all" | "unread">("all");
  const [messagesChatId, setMessagesChatId] = useState<string | null>(null);
  const historyRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const searchDialogRef = useRef<HTMLDialogElement>(null);
  const draftsRef = useRef<Record<string, string>>({});
  const stickToBottomRef = useRef(true);
  const userScrollingRef = useRef(false);
  const activeChatRef = useRef(selectedChatId);
  useEffect(() => { activeChatRef.current = selectedChatId; }, [selectedChatId]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [userSearch, setUserSearch] = useState("");
  const [searching, setSearching] = useState(false);
  const [people, setPeople] = useState<ChatUser[]>([]);
  const [sending, setSending] = useState(false);
  const [ultraBeeThinking, setUltraBeeThinking] = useState(false);
  const [ultraBeeError, setUltraBeeError] = useState<string | null>(null);
  const [ultraBeeRetryText, setUltraBeeRetryText] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const sendLock = useRef(false);
  const seededUltraChatsRef = useRef<Set<string>>(new Set());

  function localChatsKey(uid = user?.uid) {
    return uid ? `hivez-local-chats:${uid}` : "";
  }

  function localMessagesKey(uid = user?.uid) {
    return uid ? `hivez-local-messages:${uid}` : "";
  }

  function persistLocalChats(nextChats: ChatDoc[]) {
    if (!user) return;
    setLocalChats(nextChats);
    localStorage.setItem(
      localChatsKey(),
      JSON.stringify(
        nextChats.map((chat) => ({
          ...chat,
          lastMessageAt: serializeTimestamp(chat.lastMessageAt),
        }))
      )
    );
  }

  function upsertLocalChat(chat: ChatDoc) {
    const nextChats = [chat, ...localChats.filter((item) => item.id !== chat.id)];
    persistLocalChats(nextChats);
  }

  function persistLocalMessages(nextMessages: Record<string, MessageDoc[]>) {
    if (!user) return;
    setLocalMessages(nextMessages);
    localStorage.setItem(
      localMessagesKey(),
      JSON.stringify(
        Object.fromEntries(
          Object.entries(nextMessages).map(([chatId, chatMessages]) => [
            chatId,
            chatMessages.map((message) => ({
              ...message,
              createdAt: serializeTimestamp(message.createdAt),
            })),
          ])
        )
      )
    );
  }

  function addLocalMessage(chatId: string, message: MessageDoc) {
    persistLocalMessages({
      ...localMessages,
      [chatId]: [...(localMessages[chatId] || []).filter((item) => item.id !== message.id), message],
    });
  }

  useEffect(() => {
    if (!user) return;

    const storedChats = localStorage.getItem(localChatsKey(user.uid));
    if (storedChats) {
      const parsedChats = JSON.parse(storedChats) as ChatDoc[];
      const restoredChats = parsedChats.map((chat) => ({
        ...chat,
        lastMessageAt: restoreTimestamp(chat.lastMessageAt),
      }));
      setLocalChats(restoredChats);
      setSelectedChatId((current) => current || (window.innerWidth >= 768 ? restoredChats[0]?.id || null : current));
    }

    const storedMessages = localStorage.getItem(localMessagesKey(user.uid));
    if (storedMessages) {
      const parsedMessages = JSON.parse(storedMessages) as Record<string, MessageDoc[]>;
      setLocalMessages(
        Object.fromEntries(
          Object.entries(parsedMessages).map(([chatId, chatMessages]) => [
            chatId,
            chatMessages.map((message) => ({
              ...message,
              createdAt: restoreTimestamp(message.createdAt),
            })),
          ])
        )
      );
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    // Live own profile: name/avatar/username changes propagate instantly.
    const unsubscribe = onSnapshot(doc(db, "users", user.uid), (snap) => {
      const data = snap.data();
      setMe({
        uid: user.uid,
        username: data?.username || user.email?.split("@")[0] || "user",
        displayName: data?.displayName || user.displayName || "Hivez User",
        photoURL: data?.photoURL || user.photoURL || "",
        verified: data?.verified || false,
        bio: data?.bio || "",
      });
    });
    return unsubscribe;
  }, [user]);

  useEffect(() => {
    if (!user) return;
    return onSnapshot(
      query(collection(db, "chats"), where("participants", "array-contains", user.uid)),
      (snapshot) => {
        const nextChats = snapshot.docs
          .map((chatDoc) => ({
            id: chatDoc.id,
            ...(chatDoc.data() as Omit<ChatDoc, "id">),
          }))
          .filter((chat) => chat.participants?.includes(user.uid))
          .sort((a, b) => {
            const aTime = a.lastMessageAt?.toDate?.().getTime?.() || 0;
            const bTime = b.lastMessageAt?.toDate?.().getTime?.() || 0;
            return bTime - aTime;
          });
        setChats(nextChats);
      if (nextChats.length) persistLocalChats(nextChats);
      setDraftChat((draft) => (draft && nextChats.some((chat) => chat.id === draft.id) ? null : draft));
      setSelectedChatId((current) => current || (window.innerWidth >= 768 ? nextChats[0]?.id || null : current));
    }, (error) => {
      console.error("Chat listener failed:", error);
    });
  }, [user]);

  useEffect(() => {
    if (!selectedChatId || !user || (!wideViewport && !mobileThreadOpen)) {
      setMessages([]);
      return;
    }

    const q = query(collection(db, "chats", selectedChatId, "messages"), orderBy("createdAt", "asc"));
    const unsubscribe = onSnapshot(q, async (snapshot) => {
      const nextMessages = snapshot.docs.map((messageDoc) => ({
        id: messageDoc.id,
        ...(messageDoc.data() as Omit<MessageDoc, "id">),
      }));
      setMessagesChatId(selectedChatId);
      setMessages(nextMessages);
      const syncedClientIds = new Set(nextMessages.map((message) => message.clientId).filter(Boolean));
      if (syncedClientIds.size) {
        const nextLocalMessages = {
          ...localMessages,
          [selectedChatId]: (localMessages[selectedChatId] || []).filter((message) => !syncedClientIds.has(message.clientId || message.id)),
        };
        persistLocalMessages(nextLocalMessages);
        setPendingMessages((current) => ({
          ...current,
          [selectedChatId]: (current[selectedChatId] || []).filter((message) => !syncedClientIds.has(message.clientId || message.id)),
        }));
      }

      const unreadFromOthers = snapshot.docs.filter((messageDoc) => {
        const data = messageDoc.data() as MessageDoc;
        return data.senderId !== user.uid && !data.readBy?.includes(user.uid);
      });

      if (unreadFromOthers.length) {
        const batch = writeBatch(db);
        unreadFromOthers.forEach((messageDoc) => {
          batch.update(messageDoc.ref, { readBy: [...((messageDoc.data() as MessageDoc).readBy || []), user.uid] });
        });
        batch.update(doc(db, "chats", selectedChatId), { [`unreadCounts.${user.uid}`]: 0 });
        await batch.commit().catch(error => console.error("Couldn't mark messages as read:", error));
      } else if (!snapshot.empty) {
        void updateDoc(doc(db, "chats", selectedChatId), { [`unreadCounts.${user.uid}`]: 0 })
          .catch(error => console.error("Couldn't clear unread count:", error));
      }
    }, (error) => {
      console.error("Message listener failed:", error);
    });

    return unsubscribe;
  }, [selectedChatId, user, wideViewport, mobileThreadOpen]);

  useEffect(() => {
    const history = historyRef.current;
    if (history && stickToBottomRef.current) {
      userScrollingRef.current = false;
      history.scrollTop = history.scrollHeight;
    }
  }, [messages, localMessages, pendingMessages, selectedChatId, mobileThreadOpen, ultraBeeThinking]);

  useEffect(() => {
    const history = historyRef.current;
    if (!history) return;
    const resize = new ResizeObserver(() => {
      if (stickToBottomRef.current) {
        userScrollingRef.current = false;
        history.scrollTop = history.scrollHeight;
      }
    });
    resize.observe(history);
    return () => resize.disconnect();
  }, [selectedChatId, mobileThreadOpen]);

  useEffect(() => {
    const textarea = composerRef.current;
    if (!textarea) return;
    textarea.style.height = "auto";
    textarea.style.height = `${Math.min(textarea.scrollHeight, 132)}px`;
  }, [messageText, selectedChatId]);

  useEffect(() => {
    const dialog = searchDialogRef.current;
    if (searchOpen && dialog && !dialog.open) { dialog.showModal(); dialog.querySelector("input")?.focus(); }
    else if (!searchOpen && dialog?.open) dialog.close();
  }, [searchOpen]);

  useEffect(() => {
    // The visual viewport follows the mobile keyboard and browser toolbar.
    const viewport = window.visualViewport;
    const update = () => {
      setWideViewport(window.innerWidth >= 768);
      const root = document.documentElement;
      root.style.setProperty("--msg-viewport-height", `${viewport?.height || window.innerHeight}px`);
      root.style.setProperty("--msg-viewport-top", `${viewport?.offsetTop || 0}px`);
    };
    update();
    viewport?.addEventListener("resize", update);
    viewport?.addEventListener("scroll", update);
    window.addEventListener("resize", update);
    return () => {
      viewport?.removeEventListener("resize", update);
      viewport?.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      document.documentElement.style.removeProperty("--msg-viewport-height");
      document.documentElement.style.removeProperty("--msg-viewport-top");
    };
  }, []);

  useEffect(() => {
    const trimmed = userSearch.trim().toLowerCase();
    if (!trimmed) {
      setPeople([]);
      return;
    }

    const timeout = window.setTimeout(async () => {
      setSearching(true);
      try {
        const snapshot = await getDocs(query(collection(db, "users"), limit(60)));
        const results: ChatUser[] = [];
        snapshot.forEach((userDoc) => {
          if (userDoc.id === user?.uid) return;
          const data = userDoc.data();
          const username = (data.username || "").toLowerCase();
          const displayName = (data.displayName || "").toLowerCase();
          if (username.includes(trimmed) || displayName.includes(trimmed)) {
            results.push({
              uid: userDoc.id,
              username: data.username || "",
              displayName: data.displayName || data.username || "Hivez User",
              photoURL: data.photoURL || "",
              verified: data.verified || false,
              bio: data.bio || "",
            });
          }
        });
        setPeople(results);
      } catch {
        setPeople([]);
        toast.error("Couldn't search people. Please try again.");
      } finally {
        setSearching(false);
      }
    }, 250);

    return () => clearTimeout(timeout);
  }, [userSearch, user?.uid]);

  const displayChats = useMemo(() => {
    const byId = new Map<string, ChatDoc>();
    localChats.forEach((chat) => byId.set(chat.id, chat));
    chats.forEach((chat) => byId.set(chat.id, chat));
    if (draftChat) byId.set(draftChat.id, { ...(byId.get(draftChat.id) || {}), ...draftChat });

    // Ultra Bee is a pinned system participant: always present, always on top,
    // using the existing ChatDoc shape so the normal chat UI renders it.
    let ultraEntry: ChatDoc | null = null;
    if (user) {
      const ultraChatId = ultraBeeChatIdFor(user.uid);
      const existing = byId.get(ultraChatId);
      const currentMe: ChatUser = me || {
        uid: user.uid,
        username: user.email?.split("@")[0] || "user",
        displayName: user.displayName || "Hivez User",
        photoURL: user.photoURL || "",
      };
      ultraEntry = {
        ...(existing || {
          id: ultraChatId,
          participants: [user.uid, ULTRA_BEE_ID],
          lastMessage: ULTRA_BEE_TAGLINE,
          lastMessageAt: null,
          lastMessageSenderId: "",
          unreadCounts: {},
        }),
        participantProfiles: {
          ...(existing?.participantProfiles || {}),
          [user.uid]: existing?.participantProfiles?.[user.uid] || currentMe,
          [ULTRA_BEE_ID]: ULTRA_BEE_PROFILE,
        },
      };
      byId.delete(ultraChatId);
    }

    const sorted = Array.from(byId.values()).sort((a, b) => {
      const aTime = a.lastMessageAt?.toDate?.().getTime?.() || 0;
      const bTime = b.lastMessageAt?.toDate?.().getTime?.() || 0;
      return bTime - aTime;
    });
    return ultraEntry ? [ultraEntry, ...sorted] : sorted;
  }, [chats, draftChat, localChats, me, user]);

  const selectedChat = displayChats.find((chat) => chat.id === selectedChatId) || null;

  // Live profiles for conversation partners: the chat doc stores creation-time
  // participant snapshots, this keeps headers/lists current without refresh.
  // (Ultra Bee has no users/{uid} doc, so it keeps its built-in profile.)
  const liveParticipantIds = useMemo(() => {
    const ids = new Set<string>();
    displayChats.forEach((chat) => {
      chat.participants?.forEach((id) => {
        if (id && id !== user?.uid && id !== ULTRA_BEE_ID) ids.add(id);
      });
    });
    return [...ids].slice(0, 50);
  }, [displayChats, user?.uid]);
  const liveProfiles = useLiveProfiles(liveParticipantIds);

  const otherUser = useMemo(() => {
    if (!selectedChat || !user) return null;
    const otherId = selectedChat.participants.find((id) => id !== user.uid);
    if (!otherId) return null;
    const stored = selectedChat.participantProfiles?.[otherId];
    const live = liveProfiles[otherId];
    return live ? { ...(stored || {}), ...live } : stored || null;
  }, [selectedChat, user, liveProfiles]);

  function resolveChatPerson(chat: ChatDoc): ChatUser | null {
    const otherId = chat.participants.find((id) => id !== user?.uid);
    if (!otherId) return null;
    const stored = chat.participantProfiles?.[otherId];
    const live = liveProfiles[otherId];
    return live ? { ...(stored || {}), ...live } : stored || null;
  }

  const isUltraBeeChat = Boolean(user && selectedChat && selectedChat.id === ultraBeeChatIdFor(user.uid));

  async function toggleMessageReaction(message: MessageDoc) {
    if (!user || !selectedChat || message.id.startsWith("client-")) return;
    const currentReaction = message.reactions?.[user.uid];
    try {
      await updateDoc(doc(db, "chats", selectedChat.id, "messages", message.id), {
        [`reactions.${user.uid}`]: currentReaction ? deleteField() : "heart",
      });
    } catch (error) {
      console.error("Failed to update message reaction:", error);
    }
  }

  async function startChat(person: ChatUser) {
    if (!user) return;
    try {
      if (person.uid !== ULTRA_BEE_ID && !(await canMessageUser(user.uid,person.uid))) {
        toast.error("This account isn't accepting messages from you.");
        return;
      }
    } catch {
      toast.error("Couldn't check messaging access. Please try again.");
      return;
    }
    const currentMe =
      me || {
        uid: user.uid,
        username: user.email?.split("@")[0] || "user",
        displayName: user.displayName || "Hivez User",
        photoURL: user.photoURL || "",
        verified: false,
      };
    const id = chatIdFor(user.uid, person.uid);
    const optimisticChat: ChatDoc = {
      id,
      participants: [user.uid, person.uid],
      participantProfiles: {
        [user.uid]: currentMe,
        [person.uid]: person,
      },
      lastMessage: "",
      lastMessageAt: null,
      lastMessageSenderId: "",
      unreadCounts: {
        [user.uid]: 0,
        [person.uid]: 0,
      },
    };

    setDraftChat(optimisticChat);
    upsertLocalChat(optimisticChat);
    setSelectedChatId(id);
    stickToBottomRef.current = true;
    setMobileThreadOpen(true);
    setSearchOpen(false);
    setUserSearch("");
    setMessageText("");

    const chatRef = doc(db, "chats", id);

    try {
      const snap = await getDoc(chatRef);
      if (!snap.exists()) {
        const { id: chatId, ...chatData } = optimisticChat;
        void chatId;
        await setDoc(chatRef, {
          ...chatData,
          lastMessageAt: serverTimestamp(),
          createdAt: serverTimestamp(),
        });
      }
    } catch (error) {
      console.error("Failed to start chat:", error);
    }
  }

  async function sendMessage() {
    const text = messageText.trim();
    if (!text || !user || !selectedChat || sending || sendLock.current) return;
    const recipientId = selectedChat.participants.find(id => id !== user.uid);
    if (!recipientId) return;
    sendLock.current = true;
    setSending(true);
    const chatId = selectedChat.id;
    const clientId = `client-${user.uid}-${crypto.randomUUID()}`;
    const actor = me || {uid:user.uid,username:user.email?.split("@")[0] || "user",displayName:user.displayName || "Hivez User",photoURL:user.photoURL || ""};
    const recipient = selectedChat.participantProfiles[recipientId] || {uid:recipientId,username:"user",displayName:"Hivez user",photoURL:""};
    try {
      if (recipientId !== ULTRA_BEE_ID && !(await canMessageUser(user.uid,recipientId)))
        throw new Error("This account isn't accepting messages from you.");
      setMessageText("");
      draftsRef.current[chatId] = "";
      stickToBottomRef.current = true;
      const optimisticMessage: MessageDoc = {id:clientId,clientId,text,senderId:user.uid,messageType:"TEXT",createdAt:localTimestamp(),readBy:[user.uid],reactions:{}};
      addLocalMessage(chatId,optimisticMessage);
      setPendingMessages(current => ({...current,[chatId]:[...(current[chatId] || []),optimisticMessage]}));
      await sendTextViaDm(actor,recipient,text,clientId);
      setPendingMessages(current => ({...current,[chatId]:(current[chatId] || []).filter(message => message.clientId !== clientId)}));
      const updated = {...selectedChat,lastMessage:text,lastMessageAt:optimisticMessage.createdAt,lastMessageSenderId:user.uid};
      setDraftChat(updated);
      upsertLocalChat(updated);
      if (recipientId === ULTRA_BEE_ID) await runUltraBeeTurn(chatId,text);
    } catch (error) {
      setPendingMessages(current => ({...current,[chatId]:(current[chatId] || []).filter(message => message.clientId !== clientId)}));
      setLocalMessages(current => {
        const next = {...current,[chatId]:(current[chatId] || []).filter(message => message.clientId !== clientId)};
        const serialized = Object.fromEntries(Object.entries(next).map(([id,items]) => [id,items.map(message => ({...message,createdAt:serializeTimestamp(message.createdAt)}))]));
        localStorage.setItem(localMessagesKey(),JSON.stringify(serialized));
        return next;
      });
      if (activeChatRef.current === chatId) setMessageText(current => current || text);
      else draftsRef.current[chatId] = draftsRef.current[chatId] || text;
      toast.error(error instanceof Error ? error.message : "Your message wasn't sent. Please try again.");
    } finally {
      sendLock.current = false;
      setSending(false);
    }
  }

  async function runUltraBeeTurn(chatId: string, userText: string) {
    if (!user) return;
    const currentMe: ChatUser = me || {
      uid: user.uid,
      username: user.email?.split("@")[0] || "user",
      displayName: user.displayName || "Hivez User",
      photoURL: user.photoURL || "",
    };

    setUltraBeeThinking(true);
    setUltraBeeError(null);
    setUltraBeeRetryText(null);

    try {
      const history = messages
        .filter((message) => !message.id.startsWith("client-") && message.text.trim())
        .slice(-20)
        .map((message) => ({
          role: message.senderId === user.uid ? ("user" as const) : ("assistant" as const),
          content: message.text,
        }));

      const result = await requestUltraBeeReply({
        context: {
          uid: user.uid,
          displayName: currentMe.displayName,
          username: currentMe.username,
        },
        history: [...history, { role: "user", content: userText }],
      });

      if (!result.ok) throw new Error(result.error);

      await addDoc(collection(db, "chats", chatId, "messages"), {
        text: result.reply,
        senderId: ULTRA_BEE_ID,
        createdAt: serverTimestamp(),
        readBy: [user.uid],
      });

      await updateDoc(doc(db, "chats", chatId), {
        lastMessage: result.reply,
        lastMessageAt: serverTimestamp(),
        lastMessageSenderId: ULTRA_BEE_ID,
      });
    } catch (error) {
      console.error("Ultra Bee request failed:", error);
      setUltraBeeError("Sorry, Ultra Bee couldn't respond right now. Please try again.");
      setUltraBeeRetryText(userText);
    } finally {
      setUltraBeeThinking(false);
    }
  }

  async function retryUltraBeeTurn() {
    if (!selectedChat || !ultraBeeRetryText || ultraBeeThinking) return;
    await runUltraBeeTurn(selectedChat.id, ultraBeeRetryText);
  }

  /** Lazily creates the Ultra Bee chat doc + greeting on first open (per session). */
  async function openUltraBeeChat(chatId: string) {
    if (!user || seededUltraChatsRef.current.has(chatId)) return;
    seededUltraChatsRef.current.add(chatId);

    try {
      const chatRef = doc(db, "chats", chatId);
      const snap = await getDoc(chatRef);
      if (snap.exists()) return;

      const currentMe: ChatUser = me || {
        uid: user.uid,
        username: user.email?.split("@")[0] || "user",
        displayName: user.displayName || "Hivez User",
        photoURL: user.photoURL || "",
      };

      await setDoc(chatRef, {
        participants: [user.uid, ULTRA_BEE_ID],
        participantProfiles: {
          [user.uid]: currentMe,
          [ULTRA_BEE_ID]: ULTRA_BEE_PROFILE,
        },
        lastMessage: ULTRA_BEE_WELCOME,
        lastMessageAt: serverTimestamp(),
        lastMessageSenderId: ULTRA_BEE_ID,
        unreadCounts: { [user.uid]: 0 },
        createdAt: serverTimestamp(),
      });

      await addDoc(collection(db, "chats", chatId, "messages"), {
        text: ULTRA_BEE_WELCOME,
        senderId: ULTRA_BEE_ID,
        createdAt: serverTimestamp(),
        readBy: [user.uid],
      });
    } catch (error) {
      console.error("Failed to prepare Ultra Bee chat:", error);
    }
  }

  const showThreadOnMobile = Boolean(selectedChatId && mobileThreadOpen);

  const unreadChatCount = displayChats.filter(chat => user && (chat.unreadCounts?.[user.uid] || 0) > 0).length;
  const filteredChats = displayChats.filter(chat => {
    const person = resolveChatPerson(chat);
    const term = conversationSearch.trim().toLowerCase();
    return (inboxFilter === "all" || (user && (chat.unreadCounts?.[user.uid] || 0) > 0)) &&
      (!term || `${person?.displayName} ${person?.username} ${chat.lastMessage || ""}`.toLowerCase().includes(term));
  });
  const visibleMessages = selectedChatId ? [...new Map([
    ...(localMessages[selectedChatId] || []), ...(pendingMessages[selectedChatId] || []),
    ...(messagesChatId === selectedChatId ? messages : []),
  ].map(message => [message.clientId || message.id, message])).values()]
    .sort((a, b) => (a.createdAt?.toDate?.().getTime() || 0) - (b.createdAt?.toDate?.().getTime() || 0)) : [];

  function selectConversation(chat: ChatDoc) {
    stickToBottomRef.current = true;
    if (selectedChatId) draftsRef.current[selectedChatId] = messageText;
    setMessageText(draftsRef.current[chat.id] || "");
    setSelectedChatId(chat.id);
    setMobileThreadOpen(true);
    setUltraBeeError(null);
    setUltraBeeRetryText(null);
    if (chat.participants.includes(ULTRA_BEE_ID)) void openUltraBeeChat(chat.id);
  }

  return (
    <div className="hv-messages" data-thread-open={showThreadOnMobile}>
      <div className="msg-shell">
        <aside className="msg-inbox" aria-label="Conversations">
          <header className="msg-inbox-heading">
            <div><p className="msg-eyebrow">YOUR CORNER OF THE HIVE</p><h1>Messages<span>{displayChats.length}</span></h1></div>
            <button className="msg-icon msg-new" onClick={() => setSearchOpen(true)} aria-label="New conversation"><SquarePen size={20} /></button>
          </header>
          <label className="msg-search"><Search size={18} /><input value={conversationSearch} onChange={e => setConversationSearch(e.target.value)} placeholder="Search conversations" aria-label="Search conversations" /></label>
          <div className="msg-filters" aria-label="Filter conversations">
            <button className={inboxFilter === "all" ? "is-active" : ""} aria-pressed={inboxFilter === "all"} onClick={() => setInboxFilter("all")}>All messages</button>
            <button className={inboxFilter === "unread" ? "is-active" : ""} aria-pressed={inboxFilter === "unread"} onClick={() => setInboxFilter("unread")}>Unread{unreadChatCount > 0 && <span>{unreadChatCount}</span>}</button>
          </div>
          <div className="msg-conversations">
            {filteredChats.map(chat => {
              const person = resolveChatPerson(chat);
              const unread = user ? chat.unreadCounts?.[user.uid] || 0 : 0;
              const assistant = chat.participants.includes(ULTRA_BEE_ID);
              return <button key={chat.id} className={`msg-conversation ${selectedChatId === chat.id ? "is-active" : ""} ${unread ? "has-unread" : ""}`} aria-current={selectedChatId === chat.id ? "true" : undefined} onClick={() => selectConversation(chat)}>
                <span className="msg-avatar-wrap"><Avatar user={person} />{assistant && <span className="msg-ai-dot"><Sparkles size={10} /></span>}</span>
                <span className="msg-conversation-copy">
                  <span className="msg-conversation-top"><strong>{person?.displayName || "Hivez User"}</strong><time>{formatListTime(chat.lastMessageAt)}</time></span>
                  <span className="msg-conversation-preview"><span>{chat.lastMessageSenderId === user?.uid ? "You: " : ""}{chat.lastMessage || (assistant ? "A little help, whenever you need it." : `Say hello to @${person?.username || "user"}`)}</span>{unread > 0 && <b className="msg-unread">{unread > 99 ? "99+" : unread}</b>}</span>
                  {assistant && <span className="msg-assistant-label">YOUR AI COMPANION</span>}
                </span>
              </button>;
            })}
            {!filteredChats.length && <div className="msg-list-empty"><Search size={25} /><strong>{inboxFilter === "unread" ? "You're all caught up." : "No conversations found."}</strong><p>{inboxFilter === "unread" ? "New messages will appear here." : "Try another name or start a conversation."}</p><button onClick={() => setSearchOpen(true)}>Find someone <UserPlus size={15} /></button></div>}
          </div>
          <footer className="msg-inbox-footer"><MessageCircle size={16} /><span>Good things start with a hello.</span></footer>
        </aside>

        <section className="msg-thread" aria-label={otherUser ? `Conversation with ${otherUser.displayName}` : "Message thread"}>
          {selectedChat && otherUser ? <>
            <header className="msg-thread-heading">
              <button className="msg-icon msg-back" onClick={() => setMobileThreadOpen(false)} aria-label="Back to conversations"><ArrowLeft size={21} /></button>
              <Avatar user={otherUser} />
              <div className="msg-thread-person"><h2>{otherUser.displayName || otherUser.username}{otherUser.verified && <BadgeCheck size={16} />}</h2><p>{isUltraBeeChat ? "A little help. A lot of possibilities." : `@${otherUser.username}`}</p></div>
              <span className="msg-thread-type">{isUltraBeeChat ? <><Sparkles size={13} /> AI companion</> : <><MessageCircle size={13} /> Direct message</>}</span>
            </header>

            <div className="msg-history" ref={historyRef} tabIndex={0}
              onWheel={() => { userScrollingRef.current = true; }}
              onTouchMove={() => { userScrollingRef.current = true; }}
              onKeyDown={() => { userScrollingRef.current = true; }}
              onScroll={e => {
              if (!userScrollingRef.current) return;
              const history = e.currentTarget;
              stickToBottomRef.current = history.scrollHeight - history.scrollTop - history.clientHeight < 90;
            }} role="log" aria-label="Messages" aria-live="polite" aria-relevant="additions text">
              <div className="msg-history-inner">
                <div className="msg-conversation-intro"><Avatar user={otherUser} /><h3>{otherUser.displayName}</h3><p>{isUltraBeeChat ? "Your Hivez companion. Ask away." : "This is the beginning of your conversation."}</p></div>
                {visibleMessages.map((message, index) => {
                  const mine = message.senderId === user?.uid;
                  const previous = visibleMessages[index - 1];
                  const sameDay = previous?.createdAt?.toDate?.().toDateString() === message.createdAt?.toDate?.().toDateString();
                  const showDate = !previous || !sameDay;
                  const grouped = previous?.senderId === message.senderId && sameDay && (message.createdAt?.seconds || 0) - (previous?.createdAt?.seconds || 0) < 300;
                  const read = Boolean(user && message.readBy?.some(uid => uid !== user.uid));
                  const pending = message.id.startsWith("client-");
                  const reactionCount = Object.keys(message.reactions || {}).length;
                  const reacted = Boolean(message.reactions?.[user?.uid || ""]);
                  return <div key={message.clientId || message.id} className={`msg-entry ${grouped ? "is-grouped" : ""}`}>
                    {showDate && <div className="msg-date"><span>{formatMessageDay(message.createdAt)}</span></div>}
                    <div className={`msg-row ${mine ? "is-mine" : ""}`}>
                      {!mine && <span className={`msg-message-avatar ${grouped ? "is-hidden" : ""}`}><Avatar user={otherUser} /></span>}
                      <div className="msg-message">
                        <div className="msg-bubble">
                          {message.messageType === "POST_SHARE" && message.postId && <PostSharePreview postId={message.postId} authorId={message.postAuthorId} viewerId={user?.uid} mine={mine} onOpen={postId => navigate(`/post/${postId}`)} />}
                          {message.text && <p>{message.text}</p>}
                        </div>
                        <div className="msg-message-meta"><time>{formatTime(message.createdAt)}</time>{mine && (pending ? <span className="msg-pending">Sending</span> : read ? <CheckCheck size={13} aria-label="Read" /> : <Check size={13} aria-label="Sent" />)}<button className={`msg-reaction ${reacted ? "is-reacted" : ""}`} onClick={() => toggleMessageReaction(message)} disabled={pending} aria-label={reacted ? "Remove heart reaction" : "React to message"} aria-pressed={reacted}><Heart size={12} fill={reacted ? "currentColor" : "none"} />{reactionCount > 0 && <span>{reactionCount}</span>}</button></div>
                      </div>
                    </div>
                  </div>;
                })}
                {isUltraBeeChat && ultraBeeThinking && <div className="msg-thinking" role="status"><span><i /><i /><i /></span> Ultra Bee is thinking</div>}
                <div ref={bottomRef} />
              </div>
            </div>

            <div className="msg-composer-area">
              {isUltraBeeChat && ultraBeeError && <div className="msg-error" role="alert"><p>{ultraBeeError}</p><button onClick={retryUltraBeeTurn} disabled={ultraBeeThinking}>Try again</button></div>}
              <form className="msg-composer" onSubmit={e => { e.preventDefault(); void sendMessage(); }}>
                <textarea ref={composerRef} value={messageText} onChange={e => setMessageText(e.target.value)} onKeyDown={e => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && window.matchMedia("(hover: hover) and (pointer: fine)").matches) { e.preventDefault(); void sendMessage(); }
                }} rows={1} placeholder={`Message ${otherUser.displayName || otherUser.username}…`} aria-label={`Message ${otherUser.displayName || otherUser.username}`} />
                <button type="submit" className="msg-send" aria-label="Send message" disabled={!messageText.trim() || sending}>{sending ? <LoaderCircle size={19} className="msg-spinner" /> : <ArrowUp size={21} />}</button>
              </form>
              <p className="msg-composer-hint"><span>{isUltraBeeChat ? "A little intelligence for your everyday." : "A little closer to your people."}</span><span>Enter to send <span aria-hidden="true">·</span> Shift + Enter for a new line</span></p>
            </div>
          </> : <div className="msg-welcome"><div className="msg-welcome-art"><MessageCircle size={44} strokeWidth={1.3} /><span><Sparkles size={19} /></span></div><p className="msg-eyebrow">A LITTLE CLOSER</p><h2>Your people.<br />One hello away.</h2><p>Make a plan, share an idea, or just check in.<br />Pick a conversation and keep it going.</p><button onClick={() => setSearchOpen(true)}><SquarePen size={17} /> Start a conversation</button><span className="msg-welcome-note">Your conversations, together in one place.</span></div>}
        </section>
      </div>

      <dialog ref={searchDialogRef} className="msg-dialog" aria-labelledby="msg-new-title" onClick={e => { if (e.target === e.currentTarget) setSearchOpen(false); }} onClose={() => setSearchOpen(false)}>
        <header><div><p className="msg-eyebrow">SAY HELLO</p><h2 id="msg-new-title">New conversation</h2></div><button className="msg-icon" onClick={() => setSearchOpen(false)} aria-label="Close new conversation"><X size={20} /></button></header>
        <label className="msg-search"><Search size={18} /><input value={userSearch} onChange={e => setUserSearch(e.target.value)} placeholder="Search by name or username" aria-label="Find people to message" autoComplete="off" /></label>
        <div className="msg-people">
          {searching ? <div className="msg-list-empty" role="status"><HivezLoader size="sm" label="Searching people" /></div> : people.length ? people.map(person => <button key={person.uid} className="msg-person" onClick={() => void startChat(person)}><Avatar user={person} /><span><strong>{person.displayName}{person.verified && <BadgeCheck size={14} />}</strong><small>@{person.username}</small>{person.bio && <p>{person.bio}</p>}</span><ArrowUpRight size={17} /></button>) : <div className="msg-list-empty"><UserPlus size={28} /><strong>{userSearch ? "No people found" : "Find your people"}</strong><p>{userSearch ? "Try a different name or username." : "Search for someone to start a conversation."}</p></div>}
        </div>
      </dialog>
    </div>
  );
}


function Avatar({ user }: { user?: ChatUser | null }) {
  const name = user?.displayName || user?.username || "Hivez";
  const [failedSource, setFailedSource] = useState<string | null>(null);
  if (!user?.photoURL || failedSource === user.photoURL) {
    const initials = name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join("").toUpperCase();
    return <span className="msg-avatar msg-avatar-initials" role="img" aria-label={name}>{initials}</span>;
  }
  return (
    <img
      src={user.photoURL}
      alt={name}
      className="msg-avatar"
      onError={() => setFailedSource(user.photoURL)}
    />
  );
}

function PostSharePreview({
  postId,
  authorId,
  viewerId,
  mine,
  onOpen,
}: {
  postId: string;
  authorId?: string;
  viewerId?: string;
  mine: boolean;
  onOpen: (postId: string) => void;
}) {
  const [post, setPost] = useState<FeedPost | null>(null);
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    setLoading(true);
    setPost(null);
    return listenToAccessiblePost(postId, viewerId, data => {
      setPost(data);
      setUnavailable(!data);
      setLoading(false);
    }, authorId);
  }, [postId, viewerId, authorId]);

  if (loading) {
    return <div className="min-w-48 rounded-xl bg-black/10 p-3 text-[11px] font-bold">Loading post...</div>;
  }

  if (unavailable || !post) {
    return <div className="min-w-0 max-w-full rounded-xl bg-black/10 p-3 text-[11px] font-bold" role="status">Post unavailable<span className="mt-1 block text-[10px] font-normal opacity-75">It may be private or no longer shared with you.</span></div>;
  }

  const media = post.mediaItems?.[0];
  const mediaUrl = media?.url || post.mediaUrls?.[0] || post.mediaUrl;
  const isVideo = media?.type === "video" || post.mediaType === "video";

  return (
    <button
      type="button"
      onClick={() => onOpen(post.id)}
      aria-label={`Open shared post by @${post.username || "user"}`}
      className={`block w-full min-w-0 max-w-[280px] overflow-hidden rounded-xl border text-left transition hover:opacity-95 ${
        mine ? "border-white/25 bg-white/10" : "border-[#1c1d1a]/10 bg-[#f7f7f2] dark:border-neutral-800 dark:bg-[#181818]"
      }`}
    >
      {mediaUrl && (
        <div className="aspect-video bg-black/10">
          {isVideo ? (
            <video src={mediaUrl} className="h-full w-full object-cover" muted playsInline preload="metadata" disablePictureInPicture />
          ) : (
            <img src={mediaUrl} alt="" className="h-full w-full object-cover" loading="lazy" />
          )}
        </div>
      )}
      <div className="p-2.5">
        <p className="text-[10px] font-black uppercase tracking-wider opacity-70">Shared Hivez post</p>
        <p className="mt-1 line-clamp-2 text-[11px] font-semibold leading-4">{post.caption || "Community update"}</p>
        <p className="mt-1 truncate text-[10px] opacity-70">@{post.username || "user"}</p>
      </div>
    </button>
  );
}
