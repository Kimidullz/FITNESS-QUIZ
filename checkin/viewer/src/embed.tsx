/**
 * The check-in app is plain JavaScript, so this puts the React component on the page for it:
 *   const v = WDTBody.mount(el, { gender, baselineCm, currentCm });
 *   v.update({ currentCm });   // on every slider move
 *   v.unmount();
 */
import { createRoot } from "react-dom/client";
import BodyProgressViewer from "./BodyProgressViewer";
import type { BodyProgressViewerProps } from "./BodyProgressViewer";

function mount(el: HTMLElement, props: BodyProgressViewerProps) {
  const root = createRoot(el);
  let now = props;
  const draw = () => root.render(<BodyProgressViewer {...now} />);
  draw();
  return {
    update(next: Partial<BodyProgressViewerProps>) { now = { ...now, ...next }; draw(); },
    unmount() { root.unmount(); },
  };
}

declare global { interface Window { WDTBody: { mount: typeof mount } } }
window.WDTBody = { mount };
