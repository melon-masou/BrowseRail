import type { MessageSender } from "@browserail/runtime-adapter";
import { getRuntimeAdapter } from "@browserail/runtime-adapter";
import type { TemporaryConfirmationResult } from "@browserail/protocol/content";

interface ConfirmationSource {
  sourceTabId: number;
  sourceWindowId: number;
}

interface ConfirmationContext extends ConfirmationSource {
  menuUid: string;
  uid: string;
}

export async function openTemporaryConfirmation(context: ConfirmationContext): Promise<TemporaryConfirmationResult> {
  return getRuntimeAdapter().host.openConfirmation(context, { menuUid: context.menuUid, uid: context.uid });
}

export async function openStaticConfirmation(source: ConfirmationSource, bookmark: { name: string; url: string }): Promise<void> {
  const result = await getRuntimeAdapter().host.openConfirmation(source, {
    kind: "static", name: bookmark.name, url: bookmark.url,
  }, { forceFocus: true });
  if (result !== "opened") throw new Error("Bookmark confirmation popup is unavailable");
}


function confirmationPage(sender: MessageSender): URL {
  if (sender.id !== getRuntimeAdapter().messaging.id || (sender.frameId !== undefined && sender.frameId !== 0) || !sender.url) throw new Error("Invalid confirmation page");
  const url = new URL(sender.url);
  const page = new URL(getRuntimeAdapter().resourceUrl("temporary-confirm.html"));
  if (url.protocol !== page.protocol || url.host !== page.host || url.pathname !== page.pathname) throw new Error("Invalid confirmation page");
  return url;
}

function confirmationSource(url: URL): ConfirmationSource {
  const tabId = url.searchParams.get("sourceTabId");
  const windowId = url.searchParams.get("sourceWindowId");
  if (!tabId || !windowId || !/^\d+$/.test(tabId) || !/^\d+$/.test(windowId)) throw new Error("Invalid confirmation context");
  const sourceTabId = Number(tabId);
  const sourceWindowId = Number(windowId);
  if (!Number.isSafeInteger(sourceTabId) || !Number.isSafeInteger(sourceWindowId)) throw new Error("Invalid confirmation context");
  return { sourceTabId, sourceWindowId };
}

export function temporaryConfirmationContext(sender: MessageSender): ConfirmationContext {
  const url = confirmationPage(sender);
  const menuUid = url.searchParams.get("menuUid");
  const uid = url.searchParams.get("uid");
  if (url.searchParams.has("kind") || !menuUid || !uid) throw new Error("Invalid confirmation context");
  return { ...confirmationSource(url), menuUid, uid };
}

export function staticConfirmationContext(sender: MessageSender): ConfirmationSource {
  const url = confirmationPage(sender);
  if (url.searchParams.get("kind") !== "static") throw new Error("Invalid static bookmark confirmation");
  return confirmationSource(url);
}
