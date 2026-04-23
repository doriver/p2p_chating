const form = document.getElementById("form");
const errEl = document.getElementById("err");

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const action = e.submitter?.dataset.action || "login";
  const fd = new FormData(form);
  const body = { username: fd.get("username"), password: fd.get("password") };
  errEl.textContent = "";
  try {
    const res = await fetch(`/api/${action}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "failed");
    location.href = "/chat";
  } catch (err) {
    errEl.textContent = err.message;
  }
});
