/**
 * Programs that open a link without a person behind them: chat apps and social networks making
 * a preview (WhatsApp does this for every link typed into a chat), and search engines.
 * Browsers inside apps such as Facebook are people, and aren't matched. Neither are Cubot phones,
 * whose name ends in "bot".
 */
const PREVIEW_BOTS =
  /^WhatsApp\/|facebookexternalhit|facebookcatalog|meta-externalagent|SkypeUriPreview|bitlybot|(?<!cu)bot\b|crawler|spider|slurp|embedly|Slack-ImgProxy|Google-InspectionTool/i;

/** True when a request should get the redirect but not count as a click. */
export function isPreviewBot(userAgent: string | undefined): boolean {
  return userAgent !== undefined && PREVIEW_BOTS.test(userAgent);
}
