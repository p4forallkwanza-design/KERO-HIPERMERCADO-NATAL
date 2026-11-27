(() => {
  if (window.__keroMetaTrackerLoaded) return;
  window.__keroMetaTrackerLoaded = true;

  const pixelIds = ["2192712477984557", "4468671683455903"];
  const pageTypes = new Set([
    "home",
    "checkout",
    "payment",
    "confirmation",
    "delivery",
    "order_exit",
    "privacy",
    "other",
  ]);
  const eventIds = new Set();
  const uuidPattern =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  let consentGranted = false;
  let initialized = false;
  let scriptRequested = false;

  function initializePixels() {
    if (!window.fbq) {
      const fbq = function (...args) {
        if (fbq.callMethod) {
          fbq.callMethod.apply(fbq, args);
        } else {
          fbq.queue.push(args);
        }
      };
      fbq.queue = [];
      fbq.loaded = true;
      fbq.version = "2.0";
      fbq.push = fbq;
      window.fbq = fbq;
      window._fbq ||= fbq;
    }

    if (initialized) return;

    window.fbq("consent", "revoke");
    for (const id of pixelIds) {
      window.fbq("set", "autoConfig", false, id);
      window.fbq("init", id, {}, { agent: "lovable" });
    }

    initialized = true;
  }

  function loadPixelSdk() {
    if (
      !consentGranted ||
      scriptRequested ||
      document.getElementById("meta-pixel-sdk")
    ) {
      return;
    }

    scriptRequested = true;
    const script = document.createElement("script");
    script.id = "meta-pixel-sdk";
    script.async = true;
    script.src = "https://connect.facebook.net/en_US/fbevents.js";
    script.addEventListener("error", () => {
      script.remove();
      scriptRequested = false;
      console.error("Meta Pixel SDK failed to load.");
    });
    document.head.append(script);
  }

  function validEvent(data) {
    return (
      data &&
      typeof data === "object" &&
      typeof data.eventID === "string" &&
      uuidPattern.test(data.eventID) &&
      (data.type === "kero-pageview-started"
        ? pageTypes.has(data.pageType)
        : data.type === "kero-payment-started")
    );
  }

  function handleMessage(event) {
    if (
      window.parent === window ||
      event.source !== window.parent ||
      event.origin !== location.origin
    ) {
      return;
    }

    const data = event.data;
    if (data?.type === "kero-pixel-consent") {
      if (typeof data.granted !== "boolean") return;
      consentGranted = data.granted;
      initializePixels();
      window.fbq("consent", consentGranted ? "grant" : "revoke");
      loadPixelSdk();
      return;
    }

    if (!validEvent(data) || eventIds.has(data.eventID) || !consentGranted) {
      return;
    }

    if (eventIds.size >= 256) {
      eventIds.delete(eventIds.values().next().value);
    }
    eventIds.add(data.eventID);
    initializePixels();
    window.fbq("consent", "grant");
    loadPixelSdk();

    if (data.type === "kero-pageview-started") {
      window.fbq(
        "track",
        "PageView",
        { page_type: data.pageType },
        { eventID: data.eventID },
      );
    } else {
      window.fbq("track", "InitiateCheckout", {}, { eventID: data.eventID });
    }
  }

  initializePixels();
  window.addEventListener("message", handleMessage);
  if (window.parent !== window) {
    window.parent.postMessage({ type: "kero-payment-ready" }, location.origin);
  }
})();
