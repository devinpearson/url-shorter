import axios from "axios";
import { Check, Copy, QrCode as QrCodeIcon, Search, Trash2 } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { CHOOSE_OWNER, LinkOwnerSelect, useLinkOwner } from "../components/LinkOwner";
import { Button, buttonVariants } from "../components/ui/button";
import { Card } from "../components/ui/card";
import { Input } from "../components/ui/input";
import {
  apiErrorMessage,
  createShortUrl,
  deleteLink,
  type ShortUrl,
  shortLink,
  shortLinkLabel,
} from "../lib/api";
import { useAuth } from "../lib/auth";
import { normalizeShortName, shortNameProblem, tidyShortNameInput } from "../lib/shortNames";
import { plural } from "../lib/utils";

export default function Dashboard() {
  const { user } = useAuth();
  const [urls, setUrls] = useState<ShortUrl[]>([]);
  const [originalUrl, setOriginalUrl] = useState("");
  const [customShortId, setCustomShortId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [copied, setCopied] = useState<string | null>(null);
  // /dashboard?club=<slug> starts with that club chosen (from the club's page).
  const [params] = useSearchParams();
  const owner = useLinkOwner(user, params.get("club"));

  useEffect(() => {
    if (!user) return;
    axios
      .get<ShortUrl[]>("/api/urls")
      .then((res) => setUrls(Array.isArray(res.data) ? res.data : []))
      .catch((err) => setError(apiErrorMessage(err)));
  }, [user]);

  if (user === null) return <Navigate to="/login?next=/dashboard" replace />;

  const { clubs, clubId } = owner;
  const clubFor = (url: ShortUrl) => clubs?.find((c) => c.id === url.clubId);

  const query = search.trim().toLowerCase();
  const visible = query
    ? urls.filter((u) =>
        [u.shortId, u.originalUrl, u.title ?? "", clubFor(u)?.name ?? ""].some((field) =>
          field.toLowerCase().includes(query),
        ),
      )
    : urls;

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!originalUrl.trim()) return;
    const name = normalizeShortName(customShortId);
    const problem = shortNameProblem(name);
    if (problem) {
      setError(problem);
      return;
    }
    if (clubId === null) {
      setError(CHOOSE_OWNER);
      return;
    }
    try {
      const created = await createShortUrl({ originalUrl, customShortId: name, clubId });
      setUrls((prev) => [created, ...prev]);
      setOriginalUrl("");
      setCustomShortId("");
      setError(null);
    } catch (err) {
      setError(apiErrorMessage(err));
    }
  };

  const handleCopy = async (shortId: string) => {
    try {
      await navigator.clipboard.writeText(shortLink(shortId));
      setCopied(shortId);
      window.setTimeout(() => setCopied((now) => (now === shortId ? null : now)), 2000);
    } catch {
      setError("Couldn't copy automatically. Press and hold the link to copy it instead.");
    }
  };

  const handleDelete = async (shortId: string) => {
    const sure = window.confirm(
      `Delete ${shortLinkLabel(shortId)}? Posters and QR codes using it will stop working.`,
    );
    if (!sure) return;
    try {
      await deleteLink(shortId);
      setUrls((prev) => prev.filter((url) => url.shortId !== shortId));
    } catch {
      setError("Failed to delete URL. Please try again.");
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="mb-4 text-2xl font-bold text-gray-900">Your short links</h1>
      {error && (
        <div
          role="alert"
          className="text-destructive bg-destructive/10 border-destructive mb-4 rounded border px-4 py-2"
        >
          {error}
        </div>
      )}
      <form onSubmit={handleCreate} className="mb-8 space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            className="flex-1 text-base"
            placeholder="Paste your long link (e.g. Zoom)"
            value={originalUrl}
            onChange={(e) => setOriginalUrl(e.target.value)}
            type="url"
            aria-label="Paste your long link"
          />
          <Input
            className="text-base sm:w-52"
            placeholder="Short name (optional)"
            value={customShortId}
            onChange={(e) => setCustomShortId(tidyShortNameInput(e.target.value))}
            type="text"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            aria-label="Short name (optional)"
            maxLength={32}
          />
        </div>
        <LinkOwnerSelect {...owner} />
        <Button type="submit" className="w-full sm:w-auto" disabled={!clubs}>
          Shorten
        </Button>
      </form>
      {user && urls.length === 0 && !error && (
        <p className="text-muted-foreground">
          No links yet. Paste one above to get started, or read the{" "}
          <Link to="/help" className="text-primary underline">
            first steps
          </Link>
          .
        </p>
      )}
      {urls.length > 0 && (
        <div className="relative mb-4">
          <Search
            className="pointer-events-none absolute top-2.5 left-3 size-5 text-gray-400"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search your links"
            aria-label="Search your links"
            className="pl-10 text-base"
          />
        </div>
      )}
      {urls.length > 0 && visible.length === 0 && (
        <p className="text-muted-foreground">No links match &ldquo;{search}&rdquo;.</p>
      )}
      <div className="space-y-4">
        {visible.map((url) => (
          <Card
            key={url.id}
            className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
          >
            <div className="min-w-0">
              <a
                href={shortLink(url.shortId)}
                target="_blank"
                rel="noreferrer"
                className="text-primary mb-1 block text-lg font-semibold wrap-anywhere hover:underline"
              >
                {shortLinkLabel(url.shortId)}
              </a>
              {url.title && (
                <div className="truncate text-sm font-medium text-gray-700">{url.title}</div>
              )}
              <div className="text-muted-foreground truncate text-sm">{url.originalUrl}</div>
              {clubFor(url) && (
                <div className="mt-1 text-xs text-gray-600">{clubFor(url)?.name}</div>
              )}
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <Link
                to={`/stats/${url.shortId}`}
                className="mr-auto font-bold whitespace-nowrap text-gray-900 hover:underline sm:mr-1"
              >
                {plural(url.clicks, "click")}
              </Link>
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5"
                aria-label={`Copy ${url.shortId}`}
                onClick={() => handleCopy(url.shortId)}
              >
                {copied === url.shortId ? (
                  <Check className="size-4" aria-hidden="true" />
                ) : (
                  <Copy className="size-4" aria-hidden="true" />
                )}
                {copied === url.shortId ? "Copied" : "Copy"}
              </Button>
              <Link
                to={`/stats/${url.shortId}`}
                className={buttonVariants({ variant: "outline", size: "sm", className: "gap-1.5" })}
                aria-label={`Manage ${url.shortId}: QR code, edit and stats`}
              >
                <QrCodeIcon className="size-4" aria-hidden="true" />
                Manage
              </Link>
              <Button
                variant="ghost"
                size="icon"
                className="text-destructive size-9"
                aria-label={`Delete ${url.shortId}`}
                onClick={() => handleDelete(url.shortId)}
              >
                <Trash2 className="size-4" />
              </Button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
