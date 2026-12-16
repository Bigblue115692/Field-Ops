import { useCallback, useEffect, useRef, useState } from "react";
import { parseApiError } from "../api/errors.js";

// Loads data from an API function and exposes loading/error state plus
// a reload callback. Pass `null` as fetcher to skip loading.
export default function useApiData(fetcher, deps = []) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [isLoading, setIsLoading] = useState(Boolean(fetcher));
  const requestId = useRef(0);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const load = useCallback(fetcher || (() => null), deps);

  const reload = useCallback(async () => {
    if (!fetcher) return;
    const id = ++requestId.current;
    setIsLoading(true);
    setError(null);
    try {
      const result = await load();
      if (id === requestId.current) setData(result);
    } catch (err) {
      if (id === requestId.current) setError(parseApiError(err, "Unable to load data."));
    } finally {
      if (id === requestId.current) setIsLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { data, error, isLoading, reload, setData };
}
