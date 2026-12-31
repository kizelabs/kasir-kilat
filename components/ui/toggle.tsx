"use client"

import { Toggle as TogglePrimitive } from "@base-ui/react/toggle"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

const toggleVariants = cva(
  "inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg border font-semibold select-none enabled:active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-45",
  {
    variants: {
      variant: {
        default:
          "border-foreground bg-background not-aria-pressed:hover:bg-muted aria-pressed:bg-foreground aria-pressed:text-background aria-pressed:focus-visible:outline-background",
      },
      size: {
        default: "min-h-11 min-w-11 px-4 py-2",
        sm: "min-h-11 min-w-11 px-3 py-1 text-[13px]",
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
