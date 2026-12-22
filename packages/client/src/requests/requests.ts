import { request } from '../socket/socket';

/** Answers a request on its card (docs/requests.md). */
export function answerRequest(session: string, call: string, value: string) {
  return request('request.answer', { session, call, value });
}

/**
 * Sends a form's answers, one per question, and its secrets apart, which
 * the server saves and keeps out of the transcript.
 */
export function answerForm(
  session: string,
  call: string,
  answers: string[],
  secrets: Record<string, string>,
) {
  return request('request.answer', {
    session,
    call,
    value: JSON.stringify(answers),
    secrets,
  });
}

/** Closes a posted form without answering it. */
export function dismissForm(session: string, call: string) {
  return request('request.dismiss', { session, call });
}

/** Where a request's card is in the page, to scroll to it. */
export function requestCardId(call: string) {
  return `request-${call}`;
}
