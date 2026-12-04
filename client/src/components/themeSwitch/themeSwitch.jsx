// Changes the saved light or dark setting in Redux, the shared client-side data store.
// Shared storage keeps the selected appearance consistent across every page.
import React from "react";
import { useDispatch,useSelector } from "react-redux";
import { setMode } from "../../Redux/reducer";
import './themeSwitch.css'
export default function ThemeSwitch(){
    const dispatch = useDispatch();
    const mode = useSelector((state)=>state.mode);
    const changeMode = (targetMode) => {
        if (mode !== targetMode) {
            dispatch(setMode());
        }
    };
    return(
        <div className="themeSwitch" role="group" aria-label="Color theme">
            <div className={`circle ${mode}`}></div>
            <button type="button" aria-label="Use light theme" aria-pressed={mode === "light"} onClick={()=>changeMode("light")}>
                <i className="material-symbols-outlined" aria-hidden="true">light_mode</i>
            </button>
            <button type="button" aria-label="Use dark theme" aria-pressed={mode === "dark"} onClick={()=>changeMode("dark")}>
                <i className="material-symbols-outlined" aria-hidden="true">dark_mode</i>
            </button>
        </div>
    )
}