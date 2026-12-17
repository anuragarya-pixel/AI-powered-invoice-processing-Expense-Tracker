// The same UI can run under Streamlit or directly from Express.
export function connection() {
  let current,
    waiting = null,
    owner = false;
  function update(component) {
    current = component;
    if (waiting && component.data?.id === waiting.id) {
      const done = waiting;
      waiting = null;
      clearTimeout(done.timeout);
      done.resolve(component.data.result);
    }
  }
  async function call(path, method = "GET", body) {
    let result;
    if (current.setTriggerValue) {
      if (waiting) throw new Error("An action is already in progress.");
      const id = crypto.randomUUID();
      result = await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
          waiting = null;
          reject(new Error("Request timed out. Refresh before retrying."));
        }, 100000);
        waiting = { id, resolve, timeout };
        current.setTriggerValue("request", {
          id,
          path,
          method,
          body: body ?? null,
          owner,
        });
      });
    } else {
      const headers = { "x-owner": String(owner) };
      if (path === "/invoices/extract") {
        const form = new FormData();
        form.append("mode", body.mode);
        const bytes = Uint8Array.from(atob(body.data), (x) => x.charCodeAt(0));
        form.append("file", new Blob([bytes], { type: body.type }), "invoice");
        body = form;
      } else if (body) {
        headers["Content-Type"] = "application/json";
        body = JSON.stringify(body);
      }
      const reply = await fetch("/api" + path, { method, headers, body });
      result = reply.status === 204 ? {} : await reply.json();
    }
    if (result.error) throw new Error(result.error);
    if (path === "/session") owner = result.owner;
    if (result.info) owner = result.info.owner;
    return result;
  }
  return { update, call };
}
