"use client";

import type { ButtonHTMLAttributes } from "react";
import { Button } from "./index";

/** Submit button that asks for confirmation first. */
export function ConfirmButton({ message, variant = "secondary", ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { message: string; variant?: "primary" | "secondary" | "danger" | "ghost"; size?: "sm" | "md" | "lg" }) {
  return (
    <Button
      {...rest}
      variant={variant}
      type="submit"
      onClick={(e) => {
        if (!window.confirm(message)) e.preventDefault();
      }}
    />
  );
}
