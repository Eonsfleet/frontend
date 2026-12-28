/** Paystack InlineJS v2: opens a payment the server has already started. */
const SCRIPT = "https://js.paystack.co/v2/inline.js";

interface Popup {
  resumeTransaction: (accessCode: string, callbacks?: { onCancel?: () => void; onError?: () => void }) => void;
}

declare global {
  interface Window {
    PaystackPop?: new () => Popup;
  }
}

const load = () =>
  new Promise<void>((resolve, reject) => {
    if (window.PaystackPop) return resolve();
    const script = document.createElement("script");
    script.src = SCRIPT;
    script.onload = () => resolve();
    script.onerror = () => {
      script.remove();
      reject(new Error("The payment window could not be loaded."));
    };
    document.body.appendChild(script);
  });

/**
 * Nothing the popup reports is treated as payment: the caller asks our server.
 */
export async function openPayment(accessCode: string, onClosed: () => void): Promise<void> {
  await load();
  if (!window.PaystackPop) throw new Error("The payment window could not be loaded.");
  new window.PaystackPop().resumeTransaction(accessCode, { onCancel: onClosed, onError: onClosed });
}
