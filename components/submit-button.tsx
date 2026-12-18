"use client";

import { useFormStatus } from "react-dom";

export default function SubmitButton({
  children,
  confirm,
  className,
  disabled,
  label,
}: {
  children: React.ReactNode;
  confirm?: string;
  className?: string;
  disabled?: boolean;
  label?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      className={className}
      disabled={pending || disabled}
      aria-label={label}
      onClick={(event) => {
        if (confirm && !window.confirm(confirm)) event.preventDefault();
      }}
    >
      {children}
    </button>
  );
}
