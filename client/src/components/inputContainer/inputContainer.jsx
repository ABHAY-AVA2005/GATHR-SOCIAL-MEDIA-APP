// Displays the shared text field and its label on account and profile forms.
// Clicking the label focuses the field so users can begin typing right away.
import React, { useId } from "react";
import "./inputContainer.css";

export default function InputContainer(props) {
  const generatedId = useId();
  const inputId = props.inputProps?.id || generatedId;

  return (
    <div className="inputContainer">
      <input id={inputId} type={props.type} required onChange={props.onChange} {...props.inputProps}/>
      <label htmlFor={inputId}>{props.label}</label>
    </div>
  );
}
