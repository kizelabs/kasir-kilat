"use client"

import { Checkbox as CheckboxPrimitive } from "@base-ui/react/checkbox"
import { cn } from "cn"
import { CheckIcon } from "lucide-react"

function Checkbox({ className, ...props }: CheckboxPrimitive.Root.Props) {
  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox"
      className={cn(
        "relative flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-sm border border-input bg-background transition-[background-color,border-color,transform] duration-[var(--duration-fast)] ease-[var(--ease-out)] after:absolute after:-inset-3 hover:border-foreground/60 active:scale-95 data-checked:border-primary data-checked:bg-primary data-checked:text-primary-foreground",
        className
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator
        data-slot="checkbox-indicator"
        className="grid place-content-center text-current transition-[transform,opacity] duration-[var(--duration-fast)] ease-[var(--ease-out)] data-[starting-style]:scale-75 data-[starting-style]:opacity-0"
      >
        <CheckIcon className="size-4" strokeWidth={2.5} aria-hidden="true" />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  )
}

export { Checkbox }
