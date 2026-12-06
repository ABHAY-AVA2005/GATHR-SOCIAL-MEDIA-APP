// Configures the Redux Toolkit store with redux-persist for auth, user, and theme state.
// Exports typed dispatch and selector hooks for TypeScript and Next.js route components.
import {
  FLUSH,
  PAUSE,
  PERSIST,
  persistReducer,
  persistStore,
  PURGE,
  REGISTER,
  REHYDRATE,
} from "redux-persist";
import storage from "redux-persist/lib/storage";
import { configureStore } from "@reduxjs/toolkit";
import authReducer from "./reducer";
import { useDispatch, useSelector, type TypedUseSelectorHook } from "react-redux";

const persistConfig = { key: "root", storage, version: 1 };

// Preserve the existing login, theme, and feed state across browser reloads.
// Redux Persist lifecycle actions are excluded from serializability warnings.
export function createAppStore() {
  const store = configureStore({
    reducer: persistReducer(persistConfig, authReducer),
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware({
        serializableCheck: {
          ignoredActions: [FLUSH, REHYDRATE, PAUSE, PERSIST, PURGE, REGISTER],
        },
      }),
  });

  return { store, persistor: persistStore(store) };
}

export type AppStore = ReturnType<typeof createAppStore>["store"];
export type AppDispatch = AppStore["dispatch"];

export type AppUser = {
  id: string;
  username: string;
  isModerator?: boolean;
  analyticsConsent?: boolean;
  [key: string]: unknown;
};

export type RootState = {
  mode: "light" | "dark";
  user: AppUser | null;
  token: string | null;
  posts: Array<Record<string, unknown>>;
};

export const useAppDispatch: () => AppDispatch = useDispatch;
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector;
