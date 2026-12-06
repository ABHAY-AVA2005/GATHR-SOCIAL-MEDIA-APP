// Displays the shared text field and its label on account and profile forms.
// Clicking the label focuses the field so users can begin typing right away.
import React, { useId, useState, type ChangeEvent, type InputHTMLAttributes } from "react";

type InputContainerProps = {
  type: string;
  label: string;
  required?: boolean;
  onChange?: (e: ChangeEvent<HTMLInputElement>) => void;
  inputProps?: InputHTMLAttributes<HTMLInputElement>;
};

export default function InputContainer(props: InputContainerProps) {
  const generatedId = useId();
  const inputId = props.inputProps?.id || generatedId;
  const usesFloatingPlaceholder = !["date", "file"].includes(props.type);
  const isPassword = props.type === "password";
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const isFile = props.type === "file";
  const isRequired = props.required ?? !isFile;

  return (
    <div className={`inputContainer${isPassword ? " inputContainer--password" : ""}`}>
      <input
        id={inputId}
        type={isPassword && isPasswordVisible ? "text" : props.type}
        required={isRequired}
        onChange={props.onChange}
        placeholder={usesFloatingPlaceholder ? " " : undefined}
        {...props.inputProps}
      />
      <label htmlFor={inputId}>{props.label}</label>
      {isPassword && (
        <button
          type="button"
          className="passwordVisibilityToggle"
          aria-label={isPasswordVisible ? "Hide password" : "Show password"}
          aria-pressed={isPasswordVisible}
          onClick={() => setIsPasswordVisible((visible) => !visible)}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            focusable="false"
          >
            <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
            <circle cx="12" cy="12" r="3" />
            {isPasswordVisible && <path d="m3 3 18 18" />}
          </svg>
        </button>
      )}
    </div>
  );
}
