"use client"

import * as React from "react"
import { type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"
import { ToggleGroup as ToggleGroupPrimitive } from "radix-ui"

import { toggleVariants } from "@/components/ui/toggle"
import { Indicator } from "@/components/app/motion"

const ToggleGroupContext = React.createContext<
  VariantProps<typeof toggleVariants> & {
    spacing?: number
    value?: unknown
    id?: string
  }
>({
  size: "default",
  variant: "default",
  spacing: 0,
})

function ToggleGroup({
  className,
  variant,
  size,
  spacing = 0,
  children,
  ...props
}: React.ComponentProps<typeof ToggleGroupPrimitive.Root> &
  VariantProps<typeof toggleVariants> & {
    spacing?: number
  }) {
  const id = React.useId()
  return (
    <ToggleGroupPrimitive.Root
      data-slot="toggle-group"
      data-variant={variant}
      data-size={size}
      data-spacing={spacing}
      style={{ "--gap": spacing } as React.CSSProperties}
      className={cn(
        "group/toggle-group flex w-fit items-center gap-[--spacing(var(--gap))] rounded-md data-[spacing=default]:data-[variant=outline]:shadow-xs data-[variant=segmented]:gap-0.5 data-[variant=segmented]:rounded-sm data-[variant=segmented]:bg-muted data-[variant=segmented]:p-0.5",
        className
      )}
      {...props}
    >
      <ToggleGroupContext.Provider value={{ variant, size, spacing, value: props.value, id }}>
        {children}
      </ToggleGroupContext.Provider>
    </ToggleGroupPrimitive.Root>
  )
}

function ToggleGroupItem({
  className,
  children,
  variant,
  size,
  ...props
}: React.ComponentProps<typeof ToggleGroupPrimitive.Item> &
  VariantProps<typeof toggleVariants>) {
  const context = React.useContext(ToggleGroupContext)
  // Segmented: one pill slides between items (needs a controlled single value).
  const pill = context.variant === "segmented" && context.value === props.value

  return (
    <ToggleGroupPrimitive.Item
      data-slot="toggle-group-item"
      data-variant={context.variant || variant}
      data-size={context.size || size}
      data-spacing={context.spacing}
      className={cn(
        toggleVariants({
          variant: context.variant || variant,
          size: context.size || size,
        }),
        "w-auto min-w-0 shrink-0 px-3 focus:z-10 focus-visible:z-10",
        context.variant === "segmented" && "h-9 px-4 whitespace-nowrap",
        context.variant === "segmented" && typeof context.value === "string" && "relative data-[state=on]:bg-transparent data-[state=on]:shadow-none",
        "data-[spacing=0]:data-[variant!=segmented]:rounded-none data-[spacing=0]:data-[variant!=segmented]:shadow-none data-[spacing=0]:data-[variant!=segmented]:first:rounded-s-md data-[spacing=0]:data-[variant!=segmented]:last:rounded-e-md data-[spacing=0]:data-[variant=outline]:border-s-0 data-[spacing=0]:data-[variant=outline]:first:border-s",
        className
      )}
      {...props}
    >
      {pill && <Indicator id={`seg-${context.id}`} className="absolute inset-0 rounded-[6px] bg-card shadow-[0_0_0_1px_var(--border)]" />}
      {pill || (context.variant === "segmented" && typeof context.value === "string") ? <span className="relative inline-flex items-center gap-1.5">{children}</span> : children}
    </ToggleGroupPrimitive.Item>
  )
}

export { ToggleGroup, ToggleGroupItem }
