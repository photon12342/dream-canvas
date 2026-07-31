import { useEffect, useRef, useState } from "react";

/**
 * Keeps typing caret stable for controlled fields that also sync into
 * frequently re-rendered graph/node state (e.g. React Flow nodes).
 */
export function useStableField(
  externalValue: string,
  onCommit: (value: string) => void,
  resetKey: string,
  debounceMs = 180,
) {
  const [value, setValue] = useState(externalValue);
  const focusedRef = useRef(false);
  const composingRef = useRef(false);
  const commitRef = useRef(onCommit);
  const valueRef = useRef(value);
  const timerRef = useRef<number | null>(null);
  const externalRef = useRef(externalValue);

  commitRef.current = onCommit;
  valueRef.current = value;
  externalRef.current = externalValue;

  useEffect(() => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setValue(externalValue);
    focusedRef.current = false;
    composingRef.current = false;
  }, [resetKey]);

  useEffect(() => {
    if (focusedRef.current || composingRef.current) return;
    setValue(externalValue);
  }, [externalValue]);

  const flush = (next = valueRef.current) => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (next !== externalRef.current) {
      commitRef.current(next);
    }
  };

  useEffect(
    () => () => {
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      if (valueRef.current !== externalRef.current) {
        commitRef.current(valueRef.current);
      }
    },
    [],
  );

  const scheduleCommit = (next: string) => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      if (next !== externalRef.current) {
        commitRef.current(next);
      }
    }, debounceMs);
  };

  return {
    value,
    onFocus: () => {
      focusedRef.current = true;
    },
    onBlur: () => {
      focusedRef.current = false;
      composingRef.current = false;
      flush();
    },
    onChange: (next: string) => {
      setValue(next);
      if (!composingRef.current) {
        scheduleCommit(next);
      }
    },
    onCompositionStart: () => {
      composingRef.current = true;
      focusedRef.current = true;
    },
    onCompositionEnd: (next: string) => {
      composingRef.current = false;
      setValue(next);
      scheduleCommit(next);
    },
  };
}
