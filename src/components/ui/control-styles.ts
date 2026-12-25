/**
 * Shared look for text-like controls. Touch devices get 44px targets and 16px
 * text: iOS zooms the page when a smaller field is focused.
 */
export const CONTROL_CLASS =
  "w-full rounded-lg border border-input bg-background font-sans text-sm text-foreground transition-[border-color,box-shadow] duration-150 placeholder:text-muted-foreground/80 hover:border-foreground/25 focus:border-primary focus:outline-none focus:ring-[3px] focus:ring-primary/20 aria-invalid:border-destructive aria-invalid:focus:ring-destructive/20 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground disabled:hover:border-input pointer-coarse:text-base"

export const CONTROL_HEIGHT_CLASS = "h-10 pointer-coarse:h-11"
