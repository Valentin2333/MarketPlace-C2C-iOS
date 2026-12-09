import { Link } from "expo-router";
import { MessageScreen } from "@/ui";

export default function NotFoundRoute() {
  return (
    <MessageScreen
      title="Page not found"
      body="There's nothing at this address. It might have been moved, deleted, or never existed."
      action={
        <Link
          href="/listings"
          replace
          className="mt-2 font-semibold text-base text-primary-text"
        >
          Browse listings
        </Link>
      }
    />
  );
}
