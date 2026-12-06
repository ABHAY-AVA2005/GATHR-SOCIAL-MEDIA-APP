// Initializes the client-side Redux store and PersistGate wrapper for Next.js App Router pages.
// Ensures persisted auth and theme state rehydrate before rendering protected routes.
"use client";

import { useEffect, useMemo, type ReactNode } from "react";
import axios from "axios";
import { Provider } from "react-redux";
import { PersistGate } from "redux-persist/integration/react";
import { setLogin } from "../src/Redux/reducer";
import { createAppStore, useAppDispatch, useAppSelector } from "../src/Redux/store";

// Keep persisted sign-ins synchronized with server-side account permissions.
// Temporary network failures are logged without clearing a potentially valid session.
function SessionMonitor() {
  const dispatch = useAppDispatch();
  const token = useAppSelector((state) => state.token);
  const user = useAppSelector((state) => state.user);

  useEffect(() => {
    if (!token) return;

    let active = true;
    const validateSession = async () => {
      try {
        const response = await axios.get(`${process.env.REACT_APP_SERVER}/`, {
          headers: { Authorization: `GATHR ${token}` },
        });
        if (
          active &&
          user &&
          typeof response.data?.isModerator === "boolean" &&
          user.isModerator !== response.data.isModerator
        ) {
          dispatch(setLogin({ user: { ...user, isModerator: response.data.isModerator }, token }));
        } else if (active && response.data === "Please Login") {
          dispatch(setLogin({ user: null, token: null }));
        }
      } catch (error) {
        if (axios.isAxiosError(error) && [401, 403].includes(error.response?.status ?? 0)) {
          dispatch(setLogin({ user: null, token: null }));
        } else if (axios.isAxiosError(error)) {
          console.error("Unable to validate the current session:", error.message);
        } else {
          console.error("Unable to validate the current session:", error);
        }
      }
    };

    void validateSession();
    return () => {
      active = false;
    };
  }, [dispatch, token, user]);

  return null;
}

function AppShell({ children }: Readonly<{ children: React.ReactNode }>) {
  const mode = useAppSelector((state) => state.mode);

  return (
    <div className={`App ${mode}`}>
      <SessionMonitor />
      {children}
    </div>
  );
}

export default function Providers({ children }: Readonly<{ children: ReactNode }>) {
  const runtime = useMemo(() => createAppStore(), []);
  return (
    <Provider store={runtime.store}>
      <PersistGate loading={null} persistor={runtime.persistor}>
        <AppShell>{children}</AppShell>
      </PersistGate>
    </Provider>
  );
}
