import type { ButtonHTMLAttributes, ReactNode } from "react";

import "./animated-button.css";

type AnimatedButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  children: ReactNode;
};

export function AnimatedButton({
  children,
  className = "",
  type = "button",
  ...props
}: AnimatedButtonProps) {
  return (
    <button
      {...props}
      type={type}
      className={`rt-animated-button ${className}`.trim()}
    >
      <span>{children}</span>
      <span aria-hidden="true" />
    </button>
  );
}
