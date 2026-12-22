import { useState } from 'react';
import { ApiFailure, requestAnalysis } from '../api.js';
import { messages } from '../messages.js';
import { Screen } from './screen.js';

const EXAMPLES = ['colinhacks/zod', 'pallets/flask'];
const FIELD =
  'w-full rounded-xs border border-line bg-surface px-3 py-2 placeholder:text-muted/70 aria-invalid:border-alert';

export function ImportPage({
  open = (path) => {
    location.assign(path);
  },
}: {
  open?: (path: string) => void;
}) {
  const [url, setUrl] = useState('');
  const [ref, setRef] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [problem, setProblem] = useState<string>();

  const submit = async (): Promise<void> => {
    setIsSending(true);
    setProblem(undefined);
    try {
      const { id } = await requestAnalysis(url.trim(), ref.trim() || undefined);
      open(`/a/${id}`);
    } catch (error) {
      setProblem(messages.errors[error instanceof ApiFailure ? error.code : 'internal']);
      setIsSending(false);
    }
  };

  return (
    <Screen>
      <div>
        <h1 className="text-3xl leading-tight font-semibold">{messages.tagline}</h1>
        <p className="mt-2 text-base">{messages.importIntroduction}</p>
      </div>
      <form
        className="grid gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <label className="grid gap-1">
          {messages.repositoryAddress}
          <input
            autoFocus
            required
            maxLength={300}
            className={FIELD}
            placeholder="https://github.com/owner/name"
            autoComplete="off"
            spellCheck={false}
            value={url}
            aria-invalid={problem !== undefined}
            aria-describedby="problem"
            onChange={({ target }) => {
              setUrl(target.value);
            }}
          />
        </label>
        <p className="text-muted">
          {messages.examples}{' '}
          {EXAMPLES.map((name) => (
            <button
              key={name}
              type="button"
              className="mr-3 text-flow hover:underline"
              onClick={() => {
                setUrl(`https://github.com/${name}`);
              }}
            >
              {name}
            </button>
          ))}
        </p>
        <label className="grid gap-1">
          {messages.repositoryRef}
          <input
            maxLength={255}
            className={FIELD}
            placeholder={messages.defaultBranch}
            autoComplete="off"
            spellCheck={false}
            value={ref}
            onChange={({ target }) => {
              setRef(target.value);
            }}
          />
        </label>
        <p id="problem" role="alert" className="text-alert empty:hidden">
          {problem}
        </p>
        <button
          type="submit"
          disabled={isSending}
          className="rounded-xs bg-signal px-4 py-2 font-semibold text-ground hover:brightness-110 disabled:opacity-60"
        >
          {isSending ? messages.lookingUp : messages.buildCity}
        </button>
      </form>
    </Screen>
  );
}
