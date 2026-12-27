import { Link2 } from "lucide-react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { Button } from "../components/ui/button";
import { startLogin } from "../lib/api";
import { useAuth } from "../lib/auth";

/** Why a login was turned away, from /login?used=…: this email signs in another way. */
const USED_BEFORE: Record<string, string> = {
  google:
    "You already have an account with this email. Last time you used Google, so choose Google.",
  password:
    "You already have an account with this email. Last time you used an email and password, so type those in. If you don't know the password, choose the option to reset it.",
  other:
    "You already have an account with this email. Please sign in the same way as you did last time.",
};

export default function Login() {
  const { user } = useAuth();
  const [params] = useSearchParams();
  const next = params.get("next");
  const returnTo = next?.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";

  const used = USED_BEFORE[params.get("used") ?? ""];

  if (user) return <Navigate to={returnTo} replace />;

  return (
    <div className="flex flex-col items-center justify-center px-6 py-20">
      <div className="mb-12">
        <div className="bg-primary flex size-10 items-center justify-center rounded-full">
          <Link2 className="text-primary-foreground size-5" aria-hidden="true" />
        </div>
      </div>

      <div className="w-full max-w-sm space-y-6">
        <div className="space-y-2 text-center">
          <h1 className="text-2xl font-semibold text-gray-900">Log in to Club Links</h1>
          <p className="text-sm text-gray-600">
            Create short links for your club and see how often they're clicked.
          </p>
        </div>

        {used && (
          <p role="alert" className="rounded-md bg-amber-50 p-3 text-sm text-amber-900">
            {used} Can&apos;t get in that way any more?{" "}
            <Link to="/contact" className="underline">
              Contact us
            </Link>
            .
          </p>
        )}

        <Button
          onClick={() => startLogin(returnTo, { choose: Boolean(used) })}
          className="h-12 w-full font-medium"
          disabled={user === undefined}
        >
          Continue
        </Button>
        <p className="text-center text-xs text-gray-500">
          By continuing you agree to the{" "}
          <Link to="/terms" className="underline hover:text-gray-700">
            Terms of Use
          </Link>
          . See{" "}
          <Link to="/privacy" className="underline hover:text-gray-700">
            what we keep about you
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
