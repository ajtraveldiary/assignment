import { CircleAlert } from 'lucide-react';

/** A failed write is shown in place: a line of help in the error colour, with its icon. */
export function ErrorLine({ message }: { readonly message: string | null }) {
  if (!message) return null;
  return (
    <p className="app-error" role="alert">
      <CircleAlert className="lg-icon lg-icon--sm" aria-hidden />
      {message}
    </p>
  );
}
