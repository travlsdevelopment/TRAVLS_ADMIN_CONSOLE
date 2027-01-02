/** What went wrong, for an error that can be shown. */
export interface Failure {
  code: string;
  message: string;
  details?: Record<string, unknown>;
  requestId?: string;
}
/** For answers that do not come from our backend, such as the page of a proxy in front of it. */
const MESSAGES: Record<number, string> = {
  401: "Sign in to continue.",
  403: "You may not do this.",
  404: "Not found.",
  408: "This took too long. Try again.",
  413: "This is too large to send.",
  429: "Too many requests. Wait a moment, then try again.",
  502: "The service is not responding. Try again in a moment.",
  503: "The service is not available. Try again in a moment.",
  504: "The service took too long to answer.",
};
const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const textOf = (value: unknown) => (typeof value === "string" && value ? value : undefined);

/** Reads an answer in the form of the backend. `answer` is the parsed JSON, or undefined when it is none. */
export function readAnswer<T>(status: number, answer: unknown): { data: T } | { failure: Failure } {
  const body = isObject(answer) ? answer : {};
  const fine = status >= 200 && status <= 299;
  if (fine && body.success === true) return { data: body.data as T };
  const error = isObject(body.error) ? body.error : {};
  const requestId = isObject(body.meta) ? textOf(body.meta.requestId) : undefined;
  // It said yes, but not with what. So a change was probably made.
  if (fine && !textOf(error.code)) return { failure: { code: "ANSWER_UNREADABLE", message: "The answer could not be read.", requestId } };
  return {
    failure: {
      code: textOf(error.code) ?? `HTTP_${status}`,
      message: textOf(error.message) ?? MESSAGES[status] ?? "Something went wrong.",
      details: isObject(error.details) ? error.details : undefined,
      requestId,
    },
  };
}
/** These codes do not say whether a change was made. Others from the backend mean that it was not. */
export const isUnclear = (status: number, code: string): boolean => status === 0 || /^(INTERNAL_ERROR|GATEWAY_UNREACHABLE|ANSWER_UNREADABLE|HTTP_5\d\d)$/.test(code);
