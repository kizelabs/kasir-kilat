import * as React from "react"
import { cn } from "cn"
import { ChevronDownIcon } from "lucide-react"

function NativeSelect({ className, ...props }: React.ComponentProps<"select">) {
  return (
    <div className={cn("relative w-full", className)} data-slot="native-select-wrapper">
      <select
        data-slot="native-select"
        className="min-h-12 w-full min-w-0 cursor-pointer appearance-none rounded-md border border-input bg-surface-subtle py-2 pr-12 pl-3 text-base text-foreground transition-[background-color,border-color,box-shadow] duration-[var(--duration-instant)] ease-[var(--ease-out)] hover:border-foreground/60 focus:border-foreground focus:bg-background focus:shadow-xs"
        {...props}
      />
      <ChevronDownIcon
        className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground transition-[color,rotate,transform] duration-[var(--duration-instant)]"
        strokeWidth={2}
        aria-hidden="true"
      />
    </div>
  )
}

function NativeSelectOption({ ...props }: React.ComponentProps<"option">) {
  return <option data-slot="native-select-option" {...props} />
}

export { NativeSelect, NativeSelectOption }
