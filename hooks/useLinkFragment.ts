"use client";
import { useEffect, useState } from "react";

/**
 * Values passed after the # of a link. The browser never sends that part to a
 * server, so an email address there stays out of request logs.
 */
export function useLinkFragment(): URLSearchParams {
  const [values, setValues] = useState(() => new URLSearchParams());

  useEffect(() => {
    setValues(new URLSearchParams(window.location.hash.slice(1)));
  }, []);

  return values;
}
