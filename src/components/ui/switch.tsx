"use client"

import { Switch as SwitchPrimitive } from "@base-ui/react/switch"
import { cn } from "cn"

// The root is the 44px touch target; the track inside it is only a drawing.
function Switch({ className, ...props }: SwitchPrimitive.Root.Props) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        "peer group/switch relative inline-flex h-11 w-13 shrink-0 items-center rounded-full outline-none data-disabled:cursor-not-allowed data-disabled:opacity-50",
        className
      )}
      {...props}
    >
      <span
        data-slot="switch-track"
        className="pointer-events-none flex h-8 w-13 items-center rounded-full border border-transparent bg-input px-[3px] transition-all group-focus-visible/switch:border-ring group-focus-visible/switch:ring-3 group-focus-visible/switch:ring-ring/50 group-aria-invalid/switch:border-destructive group-aria-invalid/switch:ring-3 group-aria-invalid/switch:ring-destructive/20 group-data-checked/switch:bg-foreground dark:group-aria-invalid/switch:ring-destructive/40"
      >
        <SwitchPrimitive.Thumb
          data-slot="switch-thumb"
          className="block size-6 rounded-full bg-background transition-transform data-checked:translate-x-5"
        />
      </span>
    </SwitchPrimitive.Root>
  )
}

export { Switch }
