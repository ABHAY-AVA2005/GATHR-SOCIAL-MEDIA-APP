// Provides a React context holding the active Next.js catch-all URL segments.
// Allows nested page components to read dynamic route parameters without prop drilling.
"use client";

import { createContext } from "react";

// Pass Next's catch-all URL segments to the existing pages that need route params.
// This avoids duplicating dynamic path parsing inside each page component.
export const RouteSegments = createContext<readonly string[]>([]);
