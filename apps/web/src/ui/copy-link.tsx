import { useState } from 'react';
import { messages } from '../messages.js';

const FEEDBACK_MS = 3000;

export function CopyLink() {
  const [feedback, setFeedback] = useState<string>();

  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(location.href);
      setFeedback(messages.linkCopied);
    } catch {
      setFeedback(messages.linkNotCopied);
    }
    setTimeout(() => {
      setFeedback(undefined);
    }, FEEDBACK_MS);
  };

  return (
    <button
      type="button"
      className="text-flow hover:underline"
      onClick={() => {
        void copy();
      }}
    >
      <span role="status">{feedback ?? messages.copyLink}</span>
    </button>
  );
}
