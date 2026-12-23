import { useState } from "react";
import { useWords } from "../i18n";

// The table's code, large enough to read out, and a link to send.
export function Invite({ code }: { code: string }) {
  const t = useWords();
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const url = `${location.origin}${location.pathname}#/t/${code}`;
    const text = t("inviteText", code);
    try {
      if (navigator.share) return await navigator.share({ text, url });
      await navigator.clipboard.writeText(`${text} ${url}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Closed without sending, or not allowed: the code can still be read out.
    }
  };
  return (
    <div className="invite">
      <div>
        <small>{t("tableCode")}</small>
        <b>{code}</b>
      </div>
      <button onClick={() => void share()}>{t(copied ? "copied" : "invite")}</button>
    </div>
  );
}
