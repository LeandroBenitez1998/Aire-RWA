"use client";

import React from "react";
import Link from "next/link";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type MobileNavProps = {
  nav: {
    name: string;
    items: {
      label: string;
      href: string;
    }[];
  }[];
  className?: string;
};

// Adapted from the Radix version to Base UI (base-nova): `asChild` -> `render`,
// `--radix-popover-content-available-*` -> `--available-*`.
export function MobileNav({ nav, className }: MobileNavProps) {
  const [open, setOpen] = React.useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen} modal={true}>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className={cn(
              "block size-8 touch-manipulation items-center justify-start gap-2.5 hover:bg-transparent focus-visible:bg-transparent focus-visible:ring-0 active:bg-transparent md:hidden dark:hover:bg-transparent",
              className,
            )}
          />
        }
      >
        <div className="relative flex items-center justify-center">
          <div className="relative size-4">
            <span
              className={cn(
                "absolute left-0 block h-0.5 w-4 bg-current transition-all duration-100",
                open ? "top-[0.4rem] -rotate-45" : "top-1",
              )}
            />
            <span
              className={cn(
                "absolute left-0 block h-0.5 w-4 bg-current transition-all duration-100",
                open ? "top-[0.4rem] rotate-45" : "top-2.5",
              )}
            />
          </div>
          <span className="sr-only">Toggle Menu</span>
        </div>
      </PopoverTrigger>
      <PopoverContent
        className="no-scrollbar h-(--available-height) w-(--available-width) overflow-y-auto rounded-none bg-background/90 p-0 shadow-none ring-0 backdrop-blur duration-100"
        align="start"
        side="bottom"
        alignOffset={-16}
        sideOffset={4}
      >
        <div className="flex flex-col gap-12 overflow-auto px-6 py-6">
          {nav.map((category) => (
            <div className="flex flex-col gap-4" key={category.name}>
              <p className="text-sm font-medium text-muted-foreground">
                {category.name}
              </p>
              <div className="flex flex-col gap-3">
                {category.items.map((item) => (
                  <Link
                    key={item.label}
                    href={item.href}
                    className="text-2xl font-medium"
                    onClick={() => setOpen(false)}
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
