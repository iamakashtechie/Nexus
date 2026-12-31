"use client";

import { useEffect } from "react";

export function ContextMenuPolicy() {
  useEffect(() => {
    const suppress = (event: MouseEvent) => event.preventDefault();
    document.addEventListener("contextmenu", suppress);
    return () => document.removeEventListener("contextmenu", suppress);
  }, []);
  return null;
}
