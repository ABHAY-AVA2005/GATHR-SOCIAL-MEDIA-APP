// Maps Next.js catch-all URL segments to GATHR page components and enforces route access guards.
// Preserves guest, member, and moderator redirects while delegating API authorization to Express.
"use client";

import { useEffect, type PropsWithChildren, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useAppSelector } from "../src/Redux/store";
import { RouteSegments } from "../src/hooks/routeContext";
import LoginPage from "../src/legacyPages/loginPage/loginPage";
import RegisterPage from "../src/legacyPages/registerPage/registerPage";
import ForgotPasswordPage from "../src/legacyPages/forgotPasswordPage/forgotPasswordPage";
import ResetPasswordPage from "../src/legacyPages/resetPasswordPage/resetPasswordPage";
import VerifyEmailPage from "../src/legacyPages/verifyEmailPage/verifyEmailPage";
import HomePage from "../src/legacyPages/HomePage/homepage";
import ExplorePage from "../src/legacyPages/explorePage/explorePage";
import ProfilePage from "../src/legacyPages/profilePage/profilePage";
import NewPost from "../src/components/uploadPost/uploadPost";
import FollowersPage from "../src/legacyPages/followersPage/followersPage";
import PostPage from "../src/legacyPages/postPage/postPage";
import EditProfilePage from "../src/legacyPages/editProfilePage/editProfilePage";
import ModerationPage from "../src/legacyPages/moderationPage/moderationPage";
import MessagesPage from "../src/legacyPages/messagesPage/messagesPage";
import NotificationsPage from "../src/legacyPages/notificationsPage/notificationsPage";
import GatheringPlannerPage from "../src/legacyPages/gatheringPlannerPage/gatheringPlannerPage";

type LegacyRouteProps = {
  segments: string[];
};

type Access = "public" | "guest" | "member" | "moderator";

// Preserve the prior route access rules while Next handles URL transitions.
// The API remains responsible for authorization on every protected operation.
function GuardedPage({ access, children }: PropsWithChildren<{ access: Access }>) {
  const router = useRouter();
  const token = useAppSelector((state) => state.token);
  const user = useAppSelector((state) => state.user);
  const allowed =
    access === "public" ||
    (access === "guest" && !token) ||
    (access === "member" && Boolean(token)) ||
    (access === "moderator" && Boolean(token && user?.isModerator));

  useEffect(() => {
    if (access === "guest" && token) {
      router.replace("/home");
    } else if ((access === "member" || access === "moderator") && !token) {
      router.replace("/");
    } else if (access === "moderator" && token && !user?.isModerator) {
      router.replace("/home");
    }
  }, [access, router, token, user?.isModerator]);

  return allowed ? children : null;
}

export default function LegacyRoute({ segments }: LegacyRouteProps) {
  const path = `/${segments.join("/")}`;
  let page: ReactNode = null;
  let access: Access = "public";

  if (path === "/") {
    page = <LoginPage />;
    access = "guest";
  } else if (path === "/signup") {
    page = <RegisterPage />;
  } else if (path === "/forgot-password") {
    page = <ForgotPasswordPage />;
    access = "guest";
  } else if (/^\/reset-password\/[^/]+\/[^/]+$/.test(path)) {
    page = <ResetPasswordPage />;
  } else if (/^\/users\/verify\/[^/]+\/[^/]+$/.test(path)) {
    page = <VerifyEmailPage />;
  } else if (path === "/home") {
    page = <HomePage />;
    access = "member";
  } else if (path === "/explore") {
    page = <ExplorePage />;
    access = "member";
  } else if (path === "/newpost") {
    page = <NewPost />;
    access = "member";
  } else if (path === "/accounts/edit" || path === "/acoounts/edit") {
    page = <EditProfilePage />;
    access = "member";
  } else if (path === "/moderation") {
    page = <ModerationPage />;
    access = "moderator";
  } else if (path === "/messages" || /^\/messages\/[^/]+$/.test(path)) {
    page = <MessagesPage />;
    access = "member";
  } else if (path === "/notifications") {
    page = <NotificationsPage />;
    access = "member";
  } else if (path === "/gather") {
    page = <GatheringPlannerPage />;
    access = "member";
  } else if (/^\/profile\/[^/]+\/followers$/.test(path)) {
    page = <FollowersPage type="followers" />;
    access = "member";
  } else if (/^\/profile\/[^/]+\/following$/.test(path)) {
    page = <FollowersPage type="followings" />;
    access = "member";
  } else if (/^\/profile\/[^/]+$/.test(path)) {
    page = <ProfilePage />;
  } else if (/^\/posts\/[^/]+$/.test(path)) {
    page = <PostPage />;
  } else {
    page = (
      <main className="routeLoading">
        <div>
          <h1>Page not found</h1>
          <a href="/">Return to GATHR</a>
        </div>
      </main>
    );
  }

  return (
    <RouteSegments.Provider value={segments}>
      <GuardedPage access={access}>{page}</GuardedPage>
    </RouteSegments.Provider>
  );
}
