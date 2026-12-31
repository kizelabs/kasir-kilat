"use client"

import { Tabs as TabsPrimitive } from "@base-ui/react/tabs"
import { cn } from "cn"

function Tabs({ ...props }: TabsPrimitive.Root.Props) {
  return <TabsPrimitive.Root data-slot="tabs" {...props} />
}

function TabsList({ className, indicatorClassName, children, ...props }: TabsPrimitive.List.Props & { indicatorClassName?: string }) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      className={cn("relative flex gap-2 overflow-x-auto", className)}
      {...props}
    >
      {children}
      <TabsPrimitive.Indicator
        data-slot="tabs-indicator"
        className={cn("pointer-events-none absolute bottom-0 left-0 h-0.5 rounded-full bg-primary", indicatorClassName)}
      />
    </TabsPrimitive.List>
  )
}

function TabsTrigger({ className, ...props }: TabsPrimitive.Tab.Props) {
  return (
    <TabsPrimitive.Tab
      data-slot="tabs-trigger"
      className={cn(
        "relative z-10 inline-flex min-h-12 cursor-pointer items-center px-4 text-sm font-semibold whitespace-nowrap text-muted-foreground transition-[color,scale,transform] duration-[var(--duration-fast)] ease-[var(--ease-out)] hover:text-foreground active:scale-[0.97] data-active:text-foreground",
        className
      )}
      {...props}
    />
  )
}

function TabsContent({ className, ...props }: TabsPrimitive.Panel.Props) {
  return <TabsPrimitive.Panel data-slot="tabs-content" className={cn("motion-enter", className)} {...props} />
}

export { Tabs, TabsList, TabsTrigger, TabsContent }
