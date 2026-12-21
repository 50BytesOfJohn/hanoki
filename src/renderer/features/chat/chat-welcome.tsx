import { cn } from "cn";

import markUrl from "@/assets/hanoki-mark.png";

const ENTER =
  "transition-[opacity,translate] duration-500 ease-hk motion-reduce:transition-none starting:translate-y-1.5 starting:opacity-0";

// What a new chat shows above the composer until the first message.
export function ChatWelcome() {
  return (
    <div className="m-auto flex flex-col items-center py-10 text-center select-none">
      {/* The negative margins trim the empty space above and below the bush in the PNG. */}
      <img
        src={markUrl}
        alt=""
        width={128}
        height={128}
        draggable={false}
        className={cn("-mt-5 -mb-4 size-32", ENTER)}
      />
      <h2 className={cn("text-hk-title text-hk-ink delay-75", ENTER)}>A fresh page</h2>
      <p className={cn("mt-1 text-hk-ui text-hk-muted delay-150", ENTER)}>
        Write anything. Every branch you take is kept.
      </p>
    </div>
  );
}
