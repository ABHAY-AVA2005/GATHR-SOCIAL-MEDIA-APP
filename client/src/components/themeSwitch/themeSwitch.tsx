// Changes the saved light or dark setting in Redux, the shared client-side data store.
// Shared storage keeps the selected appearance consistent across every page.
import React from "react";
import { useAppDispatch, useAppSelector } from "../../Redux/store";
import { setMode } from "../../Redux/reducer";

export default function ThemeSwitch() {
  const dispatch = useAppDispatch();
  const mode = useAppSelector((state) => state.mode);
  const changeMode = (targetMode: "light" | "dark") => {
    if (mode !== targetMode) {
      dispatch(setMode());
    }
  };

  return (
    <div className="themeSwitch" role="group" aria-label="Color theme">
      <div className={`circle ${mode}`}></div>
      <button
        type="button"
        aria-label="Use light theme"
        aria-pressed={mode === "light"}
        onClick={() => changeMode("light")}
      >
        <i className="material-symbols-outlined" aria-hidden="true">light_mode</i>
      </button>
      <button
        type="button"
        aria-label="Use dark theme"
        aria-pressed={mode === "dark"}
        onClick={() => changeMode("dark")}
      >
        <i className="material-symbols-outlined" aria-hidden="true">dark_mode</i>
      </button>
    </div>
  );
}
