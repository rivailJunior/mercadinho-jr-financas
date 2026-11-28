import { useEffect, useState } from "react";

/** Keeps a surface mounted while its exit animation plays. */
export const useDelayedUnmount = (open: boolean) => {
  const [mounted, setMounted] = useState(open);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    if (open) {
      setMounted(true);
      setLeaving(false);
    } else {
      setLeaving(true);
    }
  }, [open]);

  const finishExit = () => {
    setMounted(false);
    setLeaving(false);
  };

  return { mounted, leaving, finishExit };
};
