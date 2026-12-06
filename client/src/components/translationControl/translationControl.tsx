// Sends only the selected text to Gemini after the member requests a translation.
// Clear results when the source or language changes so an old translation is never mislabeled.
import React, { useEffect, useState } from "react";
import { useAppSelector } from "../../Redux/store";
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

type TranslationControlProps = {
  text: string;
};

export default function TranslationControl({ text }: TranslationControlProps) {
  const token = useAppSelector((state) => state.token);
  const navigate = useNavigate();
  const [targetLanguage, setTargetLanguage] = useState("English");
  const [translation, setTranslation] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    setTranslation("");
    setErrorMessage("");
  }, [text, targetLanguage]);

  if (typeof text !== "string" || !text.trim()) {
    return null;
  }

  const requestTranslation = async () => {
    if (!token) {
      navigate("/");
      return;
    }
    setLoading(true);
    setErrorMessage("");
    try {
      const result = await geminiRequest<{ translation: string }>(token, "translate", {
        text,
        targetLanguage,
      });
      setTranslation(result.translation);
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } } };
      setErrorMessage(err.response?.data?.message || "Unable to translate right now.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="translationControl">
      <div className="translationControlsRow">
        <select value={targetLanguage} onChange={(event) => setTargetLanguage(event.target.value)}>
          {languages.map((language) => (
            <option key={language.name} value={language.name}>
              {language.name}
            </option>
          ))}
        </select>
        <button type="button" onClick={requestTranslation} disabled={loading}>
          {loading ? "Translating..." : "Translate"}
        </button>
      </div>
      <small>This sends only this text to Gemini when you request a translation.</small>
      {errorMessage && <p className="translationError" role="alert">{errorMessage}</p>}
      {translation && (
        <p className="translationResult" lang={languages.find((language) => language.name === targetLanguage)?.code}>
          {translation}
        </p>
      )}
    </div>
  );
}
