"use client"

import { Toggle as TogglePrimitive } from "@base-ui/react/toggle"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

const toggleVariants = cva(
  "inline-flex cursor-pointer items-center justify-center gap-2 rounded-md border font-semibold select-none transition-[background-color,border-color,color,box-shadow,scale,transform,opacity] duration-[var(--duration-fast)] ease-[var(--ease-out)] enabled:active:scale-[0.96] disabled:cursor-not-allowed disabled:opacity-45",
  {
    variants: {
      variant: {
        default:
          "border-border-strong bg-background text-foreground shadow-xs not-aria-pressed:hover:border-foreground/40 not-aria-pressed:hover:bg-surface-subtle aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background aria-pressed:focus-visible:outline-background",
      },
      size: {
        default:
          "relative min-h-8 min-w-8 px-3 py-1 text-xs after:absolute after:-inset-y-2 after:inset-x-0 tablet:min-h-12 tablet:min-w-12 tablet:px-4 tablet:py-2 tablet:text-sm tablet:after:inset-0",
        sm: "relative min-h-8 min-w-8 px-3 py-1 text-xs after:absolute after:-inset-y-2 after:inset-x-0 tablet:text-sm",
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
