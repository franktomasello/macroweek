"use client"

import { Radio as RadioPrimitive } from "@base-ui/react/radio"
import { RadioGroup as RadioGroupPrimitive } from "@base-ui/react/radio-group"
import { cn } from "cn"

function RadioGroup({ className, ...props }: RadioGroupPrimitive.Props) {
  return (
    <RadioGroupPrimitive
      data-slot="radio-group"
      className={cn("grid w-full gap-2", className)}
      {...props}
    />
  )
}

// The root is the 44px touch target; the circle inside it is only a drawing.
function RadioGroupItem({ className, ...props }: RadioPrimitive.Root.Props) {
  return (
    <RadioPrimitive.Root
      data-slot="radio-group-item"
      className={cn(
        "group/radio-group-item peer relative inline-flex size-11 shrink-0 items-center justify-center rounded-full outline-none disabled:cursor-not-allowed disabled:opacity-50 data-disabled:cursor-not-allowed data-disabled:opacity-50",
        className
      )}
      {...props}
    >
      <span
        data-slot="radio-group-circle"
        className="pointer-events-none flex size-6 items-center justify-center rounded-full border border-input bg-background transition-all group-focus-visible/radio-group-item:border-ring group-focus-visible/radio-group-item:ring-3 group-focus-visible/radio-group-item:ring-ring/50 group-data-checked/radio-group-item:border-foreground group-data-checked/radio-group-item:bg-foreground group-aria-invalid/radio-group-item:border-destructive! group-aria-invalid/radio-group-item:ring-3 group-aria-invalid/radio-group-item:ring-destructive/20 dark:group-aria-invalid/radio-group-item:ring-destructive/40"
      >
        <RadioPrimitive.Indicator
          data-slot="radio-group-indicator"
          className="size-2 rounded-full bg-background"
        />
      </span>
    </RadioPrimitive.Root>
  )
}

export { RadioGroup, RadioGroupItem }
