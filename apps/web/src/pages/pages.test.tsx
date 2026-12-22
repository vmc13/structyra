import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { messages } from '../messages.js';
import { AnalysisPage } from './analysis-page.js';
import { ImportPage } from './import-page.js';

// jsdom cannot draw the scenery.
vi.mock('../scene/backdrop.js', () => ({ default: () => null }));

const id = '8f14e45f-ceea-467f-a0e6-1f2d3c4b5a69';
const analysis = {
  id,
  repository: { owner: 'octo', name: 'demo' },
  commitSha: 'a'.repeat(40),
  status: 'queued',
};
const answer = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

let events: { onmessage?: (event: { data: string }) => void; close: () => void };
beforeEach(() => {
  vi.stubGlobal(
    'EventSource',
    vi.fn(function () {
      events = { close: vi.fn() };
      return events;
    }),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const submit = (address: string): void => {
  fireEvent.change(screen.getByLabelText(messages.repositoryAddress), {
    target: { value: address },
  });
  fireEvent.click(screen.getByRole('button', { name: messages.buildCity }));
};

it('requests an analysis and opens its page', async () => {
  const fetch = vi.fn<(path: string, init: RequestInit) => Promise<Response>>(() =>
    answer(202, analysis),
  );
  vi.stubGlobal('fetch', fetch);
  const open = vi.fn();
  render(<ImportPage open={open} />);
  submit(' https://github.com/octo/demo ');
  await waitFor(() => {
    expect(open).toHaveBeenCalledWith(`/a/${id}`);
  });
  expect(fetch.mock.calls[0]?.[1].body).toBe('{"url":"https://github.com/octo/demo"}');
});

it('explains why an address was refused and lets people correct it', async () => {
  vi.stubGlobal('fetch', () => answer(404, { error: { code: 'repository-not-found' } }));
  render(<ImportPage open={vi.fn()} />);
  submit('https://github.com/octo/nope');
  expect(await screen.findByText(messages.errors['repository-not-found'])).toBeDefined();
  const button = screen.getByRole<HTMLButtonElement>('button', { name: messages.buildCity });
  expect(button.disabled).toBe(false);
});

it('says when Structyra itself does not answer', async () => {
  vi.stubGlobal('fetch', () => Promise.resolve(new Response('Bad gateway', { status: 500 })));
  render(<ImportPage open={vi.fn()} />);
  submit('https://github.com/octo/demo');
  expect(await screen.findByText(messages.errors.unreachable)).toBeDefined();
});

it('follows the progress and offers to try again after a failure', async () => {
  const fetch = vi.fn<(path: string, init: RequestInit) => Promise<Response>>(() =>
    answer(202, analysis),
  );
  vi.stubGlobal('fetch', fetch);
  render(<AnalysisPage id={id} />);
  const tell = (change: object): void => {
    events.onmessage?.({ data: JSON.stringify({ ...analysis, ...change }) });
  };
  tell({ status: 'analysing' });
  const step = await screen.findByText(messages.steps.analysing);
  expect(step.getAttribute('aria-current')).toBe('step');

  tell({ status: 'failed', errorCode: 'too-large' });
  expect(await screen.findByText(messages.errors['too-large'])).toBeDefined();
  expect(events.close).toHaveBeenCalled();

  fireEvent.click(screen.getByRole('button', { name: messages.tryAgain }));
  expect(await screen.findByText(messages.steps.queued)).toBeDefined();
  expect(fetch.mock.calls[0]?.[1].body).toContain(analysis.commitSha);
});
