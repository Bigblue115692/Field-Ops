import { useCallback, useEffect, useRef, useState } from "react";
import { getLocationSummary } from "../api/locations.js";

export const POLL_INTERVAL_MS = 4000;
const THROTTLED_INTERVAL_MS = 15000;
// The backend retries Gemini with backoff; stop polling after this long.
export const MAX_WAIT_MS = 6 * 60 * 1000;

// Loads a location's AI summary independently of the service history:
// it never blocks or affects the reports, and any failure stays here.
// status: idle | loading | ready | empty | failed | hidden (403/404).
export default function useLocationSummary(locationId) {
  const [state, setState] = useState({ status: locationId ? "loading" : "idle", data: null });
  const [attempt, setAttempt] = useState(0);
  const timer = useRef(null);

  useEffect(() => {
    if (!locationId) {
      setState({ status: "idle", data: null });
      return undefined;
    }
    let cancelled = false;
    const deadline = Date.now() + MAX_WAIT_MS;
    setState({ status: "loading", data: null });

    const poll = (delay) => {
      if (Date.now() + delay > deadline) {
        setState({ status: "failed", data: null });
        return;
      }
      timer.current = setTimeout(load, delay);
    };

    async function load() {
      try {
        const data = await getLocationSummary(locationId);
        if (cancelled) return;
        if (data?.status === "ready") setState({ status: "ready", data });
        else if (data?.status === "empty") setState({ status: "empty", data: null });
        else poll(POLL_INTERVAL_MS);
      } catch (err) {
        if (cancelled) return;
        const status = err?.response?.status;
        if (status === 403 || status === 404) setState({ status: "hidden", data: null });
        else if (status === 429) poll(THROTTLED_INTERVAL_MS);
        else setState({ status: "failed", data: null });
      }
    }

    load();
    return () => {
      cancelled = true;
      clearTimeout(timer.current);
    };
  }, [locationId, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { ...state, retry };
}
