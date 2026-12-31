import api from "../api/axios.js";

// Downloads a file from an authenticated endpoint. On failure the JSON error body
// (which arrives as a Blob because of responseType) is unpacked so getErrorMessage() works.
export async function downloadFile(url, params, fallbackName) {
  try {
    const res = await api.get(url, { params, responseType: "blob" });
    const disposition = res.headers["content-disposition"] || "";
    const name = /filename="?([^";]+)"?/i.exec(disposition)?.[1] || fallbackName;

    const href = URL.createObjectURL(res.data);
    const a = document.createElement("a");
    a.href = href;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  } catch (err) {
    if (err.response?.data instanceof Blob) {
      try {
        err.response.data = JSON.parse(await err.response.data.text());
      } catch {
        /* leave as is */
      }
    }
    throw err;
  }
}
