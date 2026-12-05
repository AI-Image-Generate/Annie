/** A page. It draws into `root` and may return a function that stops timers when the visitor leaves. */
export type View = (root: HTMLElement, param: string | undefined) => (() => void) | undefined;
