import { signInWithGoogle } from "@/app/actions/auth";

/** Google sign in form, shared by the login page and onboarding. */
export function GoogleSignIn({ next }: { next?: string }) {
  return (
    <form action={signInWithGoogle}>
      {next ? <input type="hidden" name="next" value={next} /> : null}
      <button type="submit" className="btn btn-outline w-full">
        <svg width="16" height="16" viewBox="0 0 18 18" fill="none" aria-hidden="true">
          <path
            d="M17.6 9.2c0-.6-.05-1.2-.16-1.8H9v3.4h4.8a4.1 4.1 0 0 1-1.8 2.7v2.2h2.9c1.7-1.6 2.7-3.9 2.7-6.5Z"
            fill="#14483A"
          />
          <path
            d="M9 18c2.4 0 4.5-.8 6-2.2l-2.9-2.2c-.8.5-1.8.8-3.1.8-2.4 0-4.4-1.6-5.1-3.8H.8v2.3A9 9 0 0 0 9 18Z"
            fill="#14483A"
            opacity=".8"
          />
          <path
            d="M3.9 10.6a5.4 5.4 0 0 1 0-3.4V4.9H.8a9 9 0 0 0 0 8.2l3.1-2.5Z"
            fill="#C8553D"
            opacity=".8"
          />
          <path
            d="M9 3.6c1.3 0 2.5.5 3.4 1.3l2.5-2.5A9 9 0 0 0 .8 4.9l3.1 2.3C4.6 5.1 6.6 3.6 9 3.6Z"
            fill="#F2B01E"
          />
        </svg>
        Continue with Google
      </button>
    </form>
  );
}
