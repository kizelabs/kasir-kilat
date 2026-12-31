"use client"

import * as React from "react"
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog"
import { cn } from "cn"

function Dialog({ ...props }: DialogPrimitive.Root.Props) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />
}

function DialogClose({ ...props }: DialogPrimitive.Close.Props) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />
}

function DialogContent({
  className,
  children,
  popupRef,
  backdropRef,
  ...props
}: DialogPrimitive.Popup.Props & {
  popupRef?: React.Ref<HTMLDivElement>
  backdropRef?: React.Ref<HTMLDivElement>
}) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Backdrop
        ref={backdropRef}
        data-slot="dialog-overlay"
        className="fixed inset-0 z-40 bg-foreground/45"
      />
      <DialogPrimitive.Popup
        ref={popupRef}
        data-slot="dialog-content"
        className={cn(
          "fixed inset-x-3 bottom-0 z-50 mx-auto flex max-h-[92dvh] w-[calc(100%-24px)] max-w-lg flex-col rounded-t-xl border border-border bg-popover text-popover-foreground shadow-lg outline-none after:pointer-events-none after:absolute after:inset-x-[-1px] after:top-full after:h-16 after:border-x after:border-border after:bg-popover tablet:inset-x-0 tablet:top-1/2 tablet:bottom-auto tablet:w-full tablet:rounded-xl tablet:after:hidden",
          className
        )}
        {...props}
      >
        <div
          data-slot="dialog-handle"
          className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-border-strong tablet:hidden"
          aria-hidden="true"
        />
        {children}
      </DialogPrimitive.Popup>
    </DialogPrimitive.Portal>
  )
}

function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-header"
      className={cn("flex items-center justify-between gap-3 border-b-2 border-foreground px-4 py-3", className)}
      {...props}
    />
  )
}

function DialogBody({ className, children, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-body"
      className={cn("min-h-0 flex-1 overflow-y-auto overscroll-contain p-4", className)}
      {...props}
    >
      <div data-slot="dialog-body-inner" className="grid gap-3 tablet:gap-4">
        {children}
      </div>
    </div>
  )
}

function DialogFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        "grid gap-3 rounded-b-xl border-t border-border bg-surface-subtle/70 px-4 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))]",
        className
      )}
      {...props}
    />
  )
}

function DialogTitle({ className, ...props }: DialogPrimitive.Title.Props) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn("font-heading text-lg leading-snug font-semibold tracking-[-0.01em]", className)}
      {...props}
    />
  )
}

export { Dialog, DialogBody, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle }
