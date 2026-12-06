// Sends only the selected text to Gemini after the member requests a translation.
// Clear results when the source or language changes so an old translation is never mislabeled.
import React, { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { useNavigate } from "../../hooks/useAppNavigation";
import geminiRequest from "../../utils/geminiRequest";

const languages = [
    { name: "English", code: "en" },
    { name: "Hindi", code: "hi" },
    { name: "Telugu", code: "te" },
    { name: "Tamil", code: "ta" },
    { name: "Malayalam", code: "ml" },
    { name: "Kannada", code: "kn" },
    { name: "Marathi", code: "mr" },
    { name: "Bengali", code: "bn" },
    { name: "Gujarati", code: "gu" },
    { name: "Punjabi", code: "pa" },
    { name: "Odia", code: "or" },
    { name: "Urdu", code: "ur" },
    { name: "Spanish", code: "es" },
    { name: "French", code: "fr" },
    { name: "Arabic", code: "ar" },
    { name: "Portuguese", code: "pt" },
    { name: "Japanese", code: "ja" },
];

export default function TranslationControl({ text }) {
    const token = useSelector((state) => state.token);
    const navigate = useNavigate();
    const [targetLanguage, setTargetLanguage] = useState("English");
    const [translation, setTranslation] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        setTranslation("");
        setError("");
    }, [text, targetLanguage]);

    const translate = async () => {
        if (!token) {
            navigate("/");
            return;
        }
        setLoading(true);
        setError("");
        try {
            const result = await geminiRequest(token, "translate", { text, targetLanguage });
            setTranslation(result.translation);
        } catch (requestError) {
            setError(requestError.response?.data?.message || "Unable to translate this text.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="translationControl">
            <label>
                <span className="srOnly">Translate to</span>
                <select value={targetLanguage} onChange={(event) => setTargetLanguage(event.target.value)}>
                    {languages.map((language) => <option value={language.name} key={language.code}>{language.name}</option>)}
                </select>
            </label>
            <button type="button" onClick={translate} disabled={loading}>
                {loading ? "Translating..." : translation ? "Translate again" : "Translate"}
            </button>
            <small>This sends only this text to Gemini when you request a translation.</small>
            {error && <p role="alert">{error}</p>}
            {translation && <p className="translationResult" lang={languages.find((language) => language.name === targetLanguage)?.code}>{translation}</p>}
        </div>
    );
}
