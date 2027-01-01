"use client"

import { Toaster as Sonner, type ToasterProps } from "sonner"
import { CircleCheckIcon, InfoIcon, TriangleAlertIcon, OctagonXIcon, Loader2Icon } from "lucide-react"

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      className="toaster group"
      position="bottom-center"
      richColors={false}
      icons={{
        success: (
          <CircleCheckIcon className="size-4" />
        ),
        info: (
          <InfoIcon className="size-4" />
        ),
        warning: (
          <TriangleAlertIcon className="size-4" />
        ),
        error: (
          <OctagonXIcon className="size-4" />
        ),
        loading: (
          <Loader2Icon className="size-4 animate-spin" />
        ),
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--radius)",
          // Sonner sets a system font of its own.
          fontFamily: "var(--font-geist-sans)",
        } as React.CSSProperties
      }
      {...props}
      // After the spread and merged: a caller's toastOptions, such as a longer
      // duration, must not drop the button styles.
      toastOptions={{
        ...props.toastOptions,
        // Sonner's stylesheet loads unlayered, so overrides need `!`. Its own
        // colours follow its light theme, not the tokens.
        classNames: {
          toast: "cn-toast focus-visible:ring-3! focus-visible:ring-ring/50!",
          error: "text-destructive!",
          title: "text-base! font-semibold!",
          description: "text-sm! text-muted-foreground!",
          actionButton:
            "h-11! rounded-lg! border! border-input! bg-background! px-4! text-base! font-semibold! text-foreground! hover:bg-muted! focus-visible:border-ring! focus-visible:ring-3! focus-visible:ring-ring/50!",
          cancelButton:
            "h-11! rounded-lg! bg-transparent! px-4! text-base! font-semibold! text-foreground! hover:bg-muted! focus-visible:ring-3! focus-visible:ring-ring/50!",
          ...props.toastOptions?.classNames,
        },
      }}
    />
  )
}

export { Toaster }
