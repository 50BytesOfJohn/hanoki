import { cn } from "./cn";

type StateClassName<State> = string | ((state: State) => string | undefined) | undefined;

function withClassName<State>(
  base: string,
  className: StateClassName<State>,
): (state: State) => string {
  return (state) => cn(base, className instanceof Function ? className(state) : className);
}

export { withClassName };
export type { StateClassName };
