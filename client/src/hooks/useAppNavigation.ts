// Adapts Next.js App Router navigation and search params to match legacy React Router hooks.
// Exposes useNavigate, useLocation, and useAppParams for profile, post, message, and auth routes.
"use client";

import { useCallback, useContext } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { RouteSegments } from "./routeContext";

type NavigationOptions = {
  replace?: boolean;
  state?: Record<string, string>;
};

export function useNavigate() {
  const router = useRouter();

  return useCallback(
    (target: string | number, options: NavigationOptions = {}) => {
      if (typeof target === "number") {
        if (target === -1) router.back();
        else if (target === 1) router.forward();
        else throw new RangeError(`Unsupported history offset: ${target}`);
        return;
      }

      const url = new URL(target, window.location.origin);
      // Next navigation has no React Router location state, so preserve planner data in the URL.
      // Query parameters keep the generated caption and location available after navigation.
      Object.entries(options.state ?? {}).forEach(([key, value]) => {
        url.searchParams.set(key, value);
      });
      const destination = `${url.pathname}${url.search}${url.hash}`;

      if (options.replace) router.replace(destination);
      else router.push(destination);
    },
    [router],
  );
}

export function useLocation() {
  const searchParams = useSearchParams();
  const state = Object.fromEntries(searchParams.entries());

  return { state };
}

export function useAppParams() {
  const segments = useContext(RouteSegments);
  const isResetRoute = segments[0] === "reset-password";
  const isVerifyRoute = segments[0] === "users" && segments[1] === "verify";

  return {
    username: segments[0] === "profile" ? segments[1] : undefined,
    postId: segments[0] === "posts" ? segments[1] : undefined,
    userId:
      segments[0] === "messages" || isResetRoute
        ? segments[1]
        : isVerifyRoute
          ? segments[2]
          : undefined,
    token: isResetRoute ? segments[2] : isVerifyRoute ? segments[3] : undefined,
  };
}
