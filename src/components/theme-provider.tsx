"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";
import type { ComponentProps } from "react";

// Follows the OS; there is no theme control. attribute="class" must match the
// dark variant in globals.css, and shadcn charts depend on it.
export function ThemeProvider({
  children,
}: Pick<ComponentProps<typeof NextThemesProvider>, "children">) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      {children}
    </NextThemesProvider>
  );
}
