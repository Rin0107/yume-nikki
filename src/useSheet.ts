// 下から出るシートの道具。開いたら焦点をシートの中へ。Esc で閉じ、閉じたら開く前の場所へ焦点を戻す。
import { useEffect, type RefObject } from "react";

export function useSheet(ref: RefObject<HTMLElement | null>, onClose: () => void) {
  useEffect(() => {
    const active = document.activeElement;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      if (active instanceof HTMLElement && active !== document.body) active.focus();
    };
  }, [ref, onClose]);
}
