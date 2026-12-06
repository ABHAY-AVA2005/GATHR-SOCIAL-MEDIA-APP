// Displays the shared input as a file picker and limits allowed file types.
// Reusing it keeps image and video selection consistent on registration and post forms.
import React, { type ChangeEvent } from "react";
import InputContainer from "./inputContainer";

type FileInputProps = {
  accept?: string;
  label?: string;
  onChange?: (e: ChangeEvent<HTMLInputElement>) => void;
};

export default function FileInput(props: FileInputProps) {
  return (
    <div className="fileInput">
      <InputContainer
        type="file"
        label={props.label || "Choose file"}
        onChange={props.onChange}
        inputProps={{ accept: props.accept }}
      />
    </div>
  );
}
