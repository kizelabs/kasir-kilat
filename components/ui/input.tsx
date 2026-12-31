import * as React from "react"
import { Input as InputPrimitive } from "@base-ui/react/input"
import { cn } from "cn"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        "min-h-12 w-full min-w-0 rounded-md border border-input bg-surface-subtle px-3 py-2 text-base text-foreground placeholder:text-muted-foreground transition-[background-color,border-color,box-shadow] duration-[var(--duration-instant)] ease-[var(--ease-out)] hover:border-foreground/60 focus:border-foreground focus:bg-background focus:shadow-xs disabled:cursor-not-allowed disabled:opacity-45",
        className
      )}
      {...props}
    />
  )
}

export { Input }
