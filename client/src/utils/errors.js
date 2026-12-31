export function getErrorMessage(err, fallback = "Something went wrong. Please try again.") {
  const serverMessage = err?.response?.data?.message;
  if (serverMessage) return serverMessage;
  if (!err?.response) return "Can't reach the server. Check your connection and try again.";
  return fallback;
}
