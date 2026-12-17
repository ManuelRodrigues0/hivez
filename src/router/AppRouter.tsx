import { Navigate, Routes, Route, useLocation } from "react-router-dom";
import { lazy, Suspense } from "react";
import { authDestination } from "@/services/authDestination";
import MainLayout from "../components/layout/MainLayout";
import MobileLayout from "../components/layout/MobileLayout";
import WorkspaceFrame from "@/components/layout/WorkspaceFrame";
import HivezLoader from "@/components/common/HivezLoader";

import Home from "@/pages/Home/Home";
import Community from "@/pages/Community/Community";
import Profile from "@/pages/Profile/Profile";
import Activity from "@/pages/Activity/Activity";
import Search from "@/pages/Search/Search";
import Notifications from "@/pages/Notifications/Notifications";
import Settings from "@/pages/Settings/Settings";
import { SettingsLayout, AccountSettings, PrivacySettings, SecuritySettings, NotificationsSettings, ContentPreferencesSettings, AppearanceSettings, AccessibilitySettings, LanguageSettings, DataSettings, DeleteAccountSettings } from "@/pages/Settings/Settings";
import Volunteering from "@/pages/Volunteering/Volunteering";
import { IssueCommunityPage, CommunityDetailsPage as CommunityDetails, MyVolunteeringPage as MyVolunteering, VolunteerGroupPage } from "@/pages/Volunteering/Volunteering";
import Chats from "@/pages/Chats/Chats";
import SavedPosts from "@/pages/SavedPosts/SavedPosts";

import Camera from "@/pages/Camera/Camera";
import Create from "@/pages/Create/Create";
import PostPage from "@/pages/Post/Post";
import EditProfile from "@/components/profile/EditProfile";

import Login from "@/pages/Login/Login";
import Signup from "@/pages/Signup/Signup";
import { CompleteProfilePage as CompleteProfile } from "@/pages/Signup/Signup";
import AdminSetup from "@/pages/AdminSetup";
import Landing from "@/pages/Landing/Landing";
import NotFound from "@/pages/NotFound/NotFound";

import AdminLayout from "../components/admin/AdminLayout";
import {
  AdminDashboard,
  AdminUsers,
  AdminPosts,
  AdminReports,
  AdminIssues,
  AdminHives,
  AdminAIQueue,
  AdminNotifications,
  AdminAnalytics,
  AdminMedia,
  AdminRoles,
  AdminSettings,
  AdminLogs,
} from "../components/admin/AdminPages";
import { useAuth } from "@/context/AuthContext";
const MapPage = lazy(() => import("@/pages/Map/Map"));

// Keep account URLs routable while sign-out removes the authenticated route tree.
// Unknown URLs still reach NotFound; existing public routes stay accessible.
const accountRoutePaths = [
  "/hive/:id", "/profile/*", "/activity", "/search", "/volunteering",
  "/my-volunteering", "/volunteer-group/:groupId",
  "/issue-community/:communityId", "/issue-community/:communityId/details",
  "/chats", "/saved", "/notifications", "/map", "/settings/*",
  "/camera", "/create", "/admin/*", "/complete-profile",
];

export default function AppRouter() {
  const { user, loading, profileCompleted } = useAuth();
  const location = useLocation();
  const destination = authDestination((location.state as { from?: unknown } | null)?.from);

  if (loading) {
    return <HivezLoader fullScreen size="lg" progress={42} label="Loading Hivez" />;
  }

  if (!user) {
    return (
      <Routes>
        <Route path="/post/:id" element={<WorkspaceFrame className="hv-post-page"><PostPage /></WorkspaceFrame>} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/admin-setup" element={<WorkspaceFrame className="hv-admin"><AdminSetup /></WorkspaceFrame>} />
        <Route path="/" element={<Landing />} />
        {accountRoutePaths.map(path => (
          <Route key={path} path={path} element={<Navigate to="/" replace />} />
        ))}
        <Route path="*" element={<WorkspaceFrame className="hv-error"><NotFound /></WorkspaceFrame>} />
      </Routes>
    );
  }

  if (!profileCompleted) {
    return (
      <Routes>
        <Route path="/post/:id" element={<WorkspaceFrame className="hv-post-page"><PostPage /></WorkspaceFrame>} />
        <Route path="/admin-setup" element={<AdminSetup />} />
        <Route path="*" element={<CompleteProfile />} />
      </Routes>
    );
  }

  return (
    <Routes>
      <Route path="/login" element={<Navigate to={destination} replace />} />
      <Route path="/signup" element={<Navigate to={destination} replace />} />
      <Route path="/complete-profile" element={<Navigate to="/" replace />} />
      <Route path="/post/:id" element={<WorkspaceFrame className="hv-post-page"><PostPage /></WorkspaceFrame>} />

      <Route element={<MainLayout />}>
        <Route index element={<Home />} />
        <Route path="/hive/:id" element={<Community />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/activity" element={<Activity />} />
        <Route path="/search" element={<Search />} />
        <Route path="/volunteering" element={<Volunteering />} />
        <Route path="/my-volunteering" element={<MyVolunteering />} />
        <Route path="/volunteer-group/:groupId" element={<VolunteerGroupPage />} />
        <Route path="/issue-community/:communityId" element={<IssueCommunityPage />} />
        <Route path="/issue-community/:communityId/details" element={<CommunityDetails />} />
        <Route path="/chats" element={<Chats />} />
        <Route path="/saved" element={<SavedPosts />} />
        <Route path="/notifications" element={<Notifications />} />
        <Route path="/map" element={<Suspense fallback={<HivezLoader size="lg" label="Opening your neighbourhood" />}><MapPage /></Suspense>} />
        <Route path="/settings" element={<SettingsLayout />}>
            <Route index element={<Settings />} />
            <Route path="account" element={<AccountSettings />} />
            <Route path="privacy" element={<PrivacySettings />} />
            <Route path="security" element={<SecuritySettings />} />
            <Route path="notifications" element={<NotificationsSettings />} />
            <Route path="content" element={<ContentPreferencesSettings />} />
            <Route path="appearance" element={<AppearanceSettings />} />
            <Route path="accessibility" element={<AccessibilitySettings />} />
            <Route path="language" element={<LanguageSettings />} />
            <Route path="data" element={<DataSettings />} />
            <Route path="saved" element={<Navigate to="/saved" replace />} />
            <Route path="activity" element={<Navigate to="/activity" replace />} />
            <Route path="delete" element={<DeleteAccountSettings />} />
          </Route>
        <Route path="/profile/edit" element={<EditProfile />} />
      </Route>

      <Route path="/camera" element={<WorkspaceFrame className="hv-camera" dark><Camera /></WorkspaceFrame>} />
      <Route path="/create" element={<WorkspaceFrame className="hv-compose"><Create /></WorkspaceFrame>} />

      <Route element={<MobileLayout />}></Route>

      <Route element={<WorkspaceFrame className="hv-admin"><AdminLayout /></WorkspaceFrame>}>
        <Route path="/admin" element={<AdminDashboard />} />
        <Route path="/admin/users" element={<AdminUsers />} />
        <Route path="/admin/posts" element={<AdminPosts />} />
        <Route path="/admin/reports" element={<AdminReports />} />
        <Route path="/admin/issues" element={<AdminIssues />} />
        <Route path="/admin/hives" element={<AdminHives />} />
        <Route path="/admin/ai-queue" element={<AdminAIQueue />} />
        <Route path="/admin/notifications" element={<AdminNotifications />} />
        <Route path="/admin/analytics" element={<AdminAnalytics />} />
        <Route path="/admin/media" element={<AdminMedia />} />
        <Route path="/admin/roles" element={<AdminRoles />} />
        <Route path="/admin/settings" element={<AdminSettings />} />
        <Route path="/admin/logs" element={<AdminLogs />} />
      </Route>

      <Route path="/admin-setup" element={<WorkspaceFrame className="hv-admin"><AdminSetup /></WorkspaceFrame>} />
      <Route path="*" element={<WorkspaceFrame className="hv-error"><NotFound /></WorkspaceFrame>} />
    </Routes>
  );
}
