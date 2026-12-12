// The open verification requests, shared by the sidebar count, the overview and the queue page.
import { useEffect } from "react";
import { createStore } from "@/lib/store";
import { coordinatorApi } from "@/lib/verification/api";
import type { QueueItem } from "@/lib/verification/types";

const store = createStore<QueueItem[]>(null, () => []);
let loading: Promise<void> | null = null;
let timer: number | null = null;

export function refreshOpenQueue() {
  loading ??= coordinatorApi
    .queue({ status: ["PENDING_VERIFICATION", "UNDER_REVIEW"] })
    .then((items) => store.set(items))
    .catch(() => undefined)
    .finally(() => {
      loading = null;
    });
  return loading;
}

/** Loads once and refreshes every minute while a coordinator page is open. */
export function useOpenQueue() {
  const items = store.use();
  useEffect(() => {
    void refreshOpenQueue();
    timer ??= window.setInterval(() => void refreshOpenQueue(), 60_000);
  }, []);
  return items;
}
