import { Compass } from "lucide-react";
import { ButtonLink, EmptyState } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="pt-4">
      <h1 className="sr-only">Page not found</h1>
      <EmptyState
        icon={<Compass size={26} />}
        title="That page is not here"
        action={
          <>
            <ButtonLink href="/">Back to today</ButtonLink>
            <ButtonLink href="/feed" variant="quiet">Browse papers</ButtonLink>
          </>
        }
      >
        The link may be old or mistyped. Today’s papers are still on the home screen.
      </EmptyState>
    </div>
  );
}
