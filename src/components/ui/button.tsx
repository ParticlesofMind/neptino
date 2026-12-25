import { type ButtonHTMLAttributes, type ReactNode } from "react"
import { cn } from "@/lib/utils"

export type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "destructive"
export type ButtonSize = "sm" | "md" | "lg"

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "bg-primary text-primary-foreground hover:bg-primary/90 focus-visible:outline-primary",
  secondary:
    "bg-secondary text-secondary-foreground hover:bg-secondary/90 shadow-sm focus-visible:outline-secondary",
  outline:
    "border border-foreground bg-transparent text-foreground hover:bg-foreground hover:text-background focus-visible:outline-primary",
  ghost:
    "bg-transparent text-foreground hover:bg-muted/50 focus-visible:outline-primary",
  destructive:
    "bg-destructive text-destructive-foreground hover:bg-destructive/90 shadow-sm focus-visible:outline-destructive",
}

const sizeClasses: Record<ButtonSize, string> = {
  sm: "h-8 px-3.5 text-xs rounded-full pointer-coarse:h-10 pointer-coarse:text-sm",
  md: "h-10 px-5 text-sm rounded-full pointer-coarse:h-11 pointer-coarse:text-base",
  lg: "h-11 px-6 text-base rounded-full pointer-coarse:h-12",
}

const BASE =
  "inline-flex items-center justify-center gap-2 font-sans font-normal cursor-pointer transition-[background-color,border-color,transform] duration-150 active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-50"

/** Generates button Tailwind classes without rendering. Use on <Link> or any element. */
export function buttonVariants({
  variant = "primary",
  size = "md",
  className,
}: {
  variant?: ButtonVariant
  size?: ButtonSize
  className?: string
} = {}) {
  return cn(BASE, variantClasses[variant], sizeClasses[size], className)
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant
  size?: ButtonSize
  loading?: boolean
  children: ReactNode
}

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  disabled,
  className,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type="button"
      {...props}
      disabled={disabled || loading}
      className={cn(BASE, variantClasses[variant], sizeClasses[size], className)}
    >
      {children}
    </button>
  )
}
