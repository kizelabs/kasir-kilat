"use client"

import { Toggle as TogglePrimitive } from "@base-ui/react/toggle"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

const toggleVariants = cva(
  "inline-flex cursor-pointer items-center justify-center gap-2 rounded-md border font-semibold select-none transition-[background-color,border-color,color,box-shadow,transform,opacity] duration-[var(--duration-instant)] ease-[var(--ease-out)] enabled:active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-45",
  {
    variants: {
      variant: {
        default:
          "border-border-strong bg-background text-foreground shadow-xs not-aria-pressed:hover:border-foreground/40 not-aria-pressed:hover:bg-surface-subtle aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background aria-pressed:focus-visible:outline-background",
      },
      size: {
        default: "min-h-12 min-w-12 px-4 py-2 text-sm",
        sm: "relative min-h-8 min-w-8 px-3 py-1 text-sm after:absolute after:-inset-y-2 after:inset-x-0",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Toggle({
  className,
  variant = "default",
  size = "default",
  ...props
}: TogglePrimitive.Props & VariantProps<typeof toggleVariants>) {
  return (
    <TogglePrimitive
      data-slot="toggle"
      className={cn(toggleVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Toggle, toggleVariants }
