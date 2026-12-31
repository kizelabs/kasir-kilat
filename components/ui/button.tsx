import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

const buttonVariants = cva(
  "inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-md border font-semibold select-none transition-[background-color,border-color,color,box-shadow,scale,translate,transform,opacity] duration-[var(--duration-instant)] ease-[var(--ease-out)] enabled:active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-45",
  {
    variants: {
      variant: {
        default:
          "border-primary bg-primary text-primary-foreground shadow-xs focus-visible:outline-primary-foreground enabled:hover:border-primary-hover enabled:hover:bg-primary-hover enabled:active:bg-primary-active",
        secondary:
          "border-border bg-surface-muted text-foreground enabled:hover:border-border-strong enabled:hover:bg-surface-hover",
        outline:
          "border-border-strong bg-card text-foreground shadow-xs enabled:hover:border-foreground/40 enabled:hover:bg-surface-subtle",
        ghost:
          "border-transparent bg-transparent text-foreground-secondary enabled:hover:bg-surface-muted enabled:hover:text-foreground",
        destructive:
          "border-destructive bg-destructive text-destructive-foreground shadow-xs focus-visible:outline-destructive-foreground enabled:hover:border-destructive-hover enabled:hover:bg-destructive-hover",
        "destructive-outline":
          "border-destructive-border bg-card text-destructive enabled:hover:border-destructive/40 enabled:hover:bg-destructive-soft",
        "destructive-ghost":
          "border-transparent bg-transparent text-destructive enabled:hover:bg-destructive-soft",
        row: "w-full justify-start gap-3 rounded-none border-0 border-b border-border bg-transparent text-left font-normal last:border-b-0 enabled:hover:bg-surface-subtle/60 enabled:active:scale-[0.994] enabled:active:bg-primary-soft",
      },
      size: {
        default: "min-h-12 px-4 py-2 text-sm",
        sm: "relative min-h-8 px-3 py-1 text-sm after:absolute after:-inset-y-2 after:inset-x-0",
        icon: "size-12 text-base",
        "icon-sm": "relative size-8 text-sm after:absolute after:-inset-2",
        row: "min-h-12 px-2 py-3 text-base",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
