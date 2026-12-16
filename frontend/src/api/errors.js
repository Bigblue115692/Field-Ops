// Turns an Axios error into a user-facing message plus DRF field errors.
export function parseApiError(error, fallback = "Something went wrong. Please try again.") {
  if (!error?.response) {
    return { message: "Unable to reach the server. Check your connection and try again.", fieldErrors: {} };
  }

  const { status, data } = error.response;
  const fieldErrors = {};
  let message = null;

  if (data && typeof data === "object" && !Array.isArray(data)) {
    for (const [key, value] of Object.entries(data)) {
      const text = Array.isArray(value) ? value.join(" ") : String(value);
      if (key === "detail" || key === "non_field_errors") {
        message = text;
      } else {
        fieldErrors[key] = text;
      }
    }
  }

  if (status === 429) {
    message = "Too many attempts. Please wait a minute and try again.";
  } else if (status === 403) {
    message = message || "You do not have permission to perform this action.";
  } else if (status === 404) {
    message = message || "The requested record no longer exists.";
  } else if (status >= 500) {
    message = "The server encountered an error. Please try again later.";
  }

  if (!message) {
    message = Object.keys(fieldErrors).length ? "Please correct the highlighted fields." : fallback;
  }

  return { message, fieldErrors, status };
}
