import { type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes, forwardRef } from "react"
import { ChevronDown } from "lucide-react"
import { cn } from "@/lib/utils"
import { CONTROL_CLASS, CONTROL_HEIGHT_CLASS } from "./control-styles"
import { useFieldControlProps } from "./field"

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      {...props}
      {...useFieldControlProps(props)}
      className={cn(CONTROL_CLASS, CONTROL_HEIGHT_CLASS, "px-3", className)}
    />
  ),
)
Input.displayName = "Input"

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => (
    <textarea
      ref={ref}
      {...props}
      {...useFieldControlProps(props)}
      className={cn(CONTROL_CLASS, "field-sizing-content min-h-24 resize-none px-3 py-2.5 leading-relaxed", className)}
    />
  ),
)
Textarea.displayName = "Textarea"

/** A native select, so phones open their own picker. */
export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, children, ...props }, ref) => (
    <div className="relative">
      <select
        ref={ref}
        {...props}
        {...useFieldControlProps(props)}
        className={cn(CONTROL_CLASS, CONTROL_HEIGHT_CLASS, "cursor-pointer appearance-none truncate pl-3 pr-9", className)}
      >
        {children}
      </select>
      <ChevronDown aria-hidden className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
    </div>
  ),
)
Select.displayName = "Select"
