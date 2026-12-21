import React from "react";
import { Slot } from "@radix-ui/react-slot";
import * as SeparatorPrimitive from "@radix-ui/react-separator";
import * as TabsPrimitive from "@radix-ui/react-tabs";

export function cn(...parts) {
  return parts.filter(Boolean).join(" ");
}

export const Button = React.forwardRef(function Button(
  {
    asChild = false,
    className = "",
    variant = "default",
    size = "default",
    type = "button",
    ...props
  },
  ref,
) {
  const Component = asChild ? Slot : "button";
  return (
    <Component
      ref={ref}
      {...(!asChild ? { type } : {})}
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(
        "shadcn-button",
        `shadcn-button-${variant}`,
        `shadcn-button-${size}`,
        className,
      )}
      {...props}
    />
  );
});

export function Card({ className = "", ...props }) {
  return <section data-slot="card" className={cn("shadcn-card", className)} {...props} />;
}

export function Badge({ className = "", variant = "secondary", ...props }) {
  return (
    <span
      data-slot="badge"
      data-variant={variant}
      className={cn("shadcn-badge", `shadcn-badge-${variant}`, className)}
      {...props}
    />
  );
}

export const Separator = React.forwardRef(function Separator(
  { className = "", orientation = "horizontal", decorative = true, ...props },
  ref,
) {
  return (
    <SeparatorPrimitive.Root
      ref={ref}
      data-slot="separator"
      orientation={orientation}
      decorative={decorative}
      className={cn("shadcn-separator", className)}
      {...props}
    />
  );
});

export const Tabs = TabsPrimitive.Root;
export const TabsList = React.forwardRef(function TabsList(
  { className = "", ...props },
  ref,
) {
  return (
    <TabsPrimitive.List
      ref={ref}
      data-slot="tabs-list"
      className={cn("shadcn-tabs-list", className)}
      {...props}
    />
  );
});

export const TabsTrigger = React.forwardRef(function TabsTrigger(
  { className = "", ...props },
  ref,
) {
  return (
    <TabsPrimitive.Trigger
      ref={ref}
      data-slot="tabs-trigger"
      className={cn("shadcn-tabs-trigger", className)}
      {...props}
    />
  );
});
