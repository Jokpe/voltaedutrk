"use client";

import { signOut } from "next-auth/react";
import { Button } from "@/components/ui";

export function SignOutButton({ label = "Log out" }: { label?: string }) {
  return (
    <Button
      tone="white"
      onClick={() => signOut({ callbackUrl: "/login" })}
      className="w-full"
    >
      {label}
    </Button>
  );
}
