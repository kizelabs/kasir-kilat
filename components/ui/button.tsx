import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

const buttonVariants = cva(
  "inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg border font-semibold select-none enabled:active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-45",
  {
    variants: {
      variant: {
        default: "border-primary bg-primary text-primary-foreground focus-visible:outline-primary-foreground enabled:hover:bg-primary-hover",
        outline: "border-foreground bg-background enabled:hover:bg-muted",
        row: "w-full justify-start gap-3 rounded-none border-0 border-b border-border text-left font-normal enabled:hover:bg-muted enabled:active:scale-100 enabled:active:bg-primary-soft",
      },
      size: {
        default: "min-h-11 px-4 py-2",
        sm: "min-h-11 px-3 py-1 text-[13px]",
        icon: "size-11 text-lg",
        row: "min-h-13 px-1 py-2",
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
