import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react"

const INPUT_CLASS =
  "min-h-12 w-full min-w-0 appearance-none rounded-full border border-input bg-transparent py-2.5 text-base text-foreground placeholder:text-muted-foreground focus:border-foreground focus:outline-none focus:ring-1 focus:ring-foreground disabled:opacity-50 transition-colors duration-150"

/** Wrapper for an icon-prefixed auth input field. */
export function AuthInputWrapper({ children }: { children: ReactNode }) {
  return <div className="relative">{children}</div>
}

/** Input field used inside login / signup forms. Supply `icon` to prepend an SVG. */
export function AuthInput({
  icon,
  paddingLeft = "pl-11",
  ...props
}: InputHTMLAttributes<HTMLInputElement> & {
  icon?: ReactNode
  paddingLeft?: string
}) {
  return (
    <div className="relative">
      {icon && (
        <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground">
          {icon}
        </span>
      )}
      <input {...props} className={`${INPUT_CLASS} ${icon ? paddingLeft : "pl-5"} pr-5`} />
    </div>
  )
}

/** Select field used inside signup forms. Supply `icon` to prepend an SVG. */
export function AuthSelect({
  icon,
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & {
  icon?: ReactNode
  children: ReactNode
}) {
  return (
    <div className="relative">
      {icon && (
        <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground">
          {icon}
        </span>
      )}
      <select
        {...props}
        className={`${INPUT_CLASS} appearance-none ${icon ? "pl-11" : "px-4"} pr-8 cursor-pointer`}
      >
        {children}
      </select>
      <svg
        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="currentColor"
      >
        <path d="M7 10l5 5 5-5z" />
      </svg>
    </div>
  )
}

/** Full-width submit button for auth forms. */
export function AuthSubmitButton({
  loading,
  loadingLabel,
  disabled = false,
  children,
}: {
  loading: boolean
  loadingLabel: string
  disabled?: boolean
  children: ReactNode
}) {
  return (
    <button
      type="submit"
      disabled={loading || disabled}
      className="mt-2 min-h-12 w-full rounded-full bg-primary px-5 py-2.5 text-base font-semibold text-primary-foreground hover:bg-primary/85 disabled:cursor-not-allowed disabled:opacity-50 transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
    >
      {loading ? loadingLabel : children}
    </button>
  )
}

/** Error banner rendered when an auth operation fails. */
export function AuthErrorBanner({ message }: { message: string }) {
  return (
    <div role="alert" className="text-base text-destructive">
      {message}
    </div>
  )
}
