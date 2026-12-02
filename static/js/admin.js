"use strict";

document.addEventListener("DOMContentLoaded", () => {
  const table = document.querySelector("[data-admin-table]");
  const rows = table ? [...table.querySelectorAll("tbody tr[data-role]")] : [];
  const search = document.querySelector("[data-admin-search]");
  const role = document.querySelector("[data-admin-role]");
  const status = document.querySelector("[data-admin-status]");
  const count = document.querySelector("[data-admin-count]");
  const empty = document.querySelector("[data-admin-empty]");

  const filterUsers = () => {
    if (!rows.length) return;
    const term = (search?.value || "").trim().toLocaleLowerCase("es");
    const selectedRole = role?.value || "";
    const selectedStatus = status?.value || "";
    let visible = 0;
    rows.forEach((row) => {
      const matches = row.textContent.toLocaleLowerCase("es").includes(term)
        && (!selectedRole || row.dataset.role === selectedRole)
        && (!selectedStatus || row.dataset.status === selectedStatus);
      row.hidden = !matches;
      if (matches) visible += 1;
    });
    if (count) count.textContent = `${visible} ${visible === 1 ? "cuenta" : "cuentas"}`;
    if (empty) empty.hidden = visible !== 0;
  };

  [search, role, status].forEach((control) => {
    control?.addEventListener("input", filterUsers);
    control?.addEventListener("change", filterUsers);
  });

  document.querySelectorAll("[data-admin-copy]").forEach((button) => {
    button.addEventListener("click", async () => {
      const password = document.querySelector("[data-admin-password]")?.textContent?.trim();
      if (!password) return;
      try {
        await navigator.clipboard.writeText(password);
        button.textContent = "Copiada ✓";
      } catch (_) {
        const field = document.createElement("textarea");
        field.value = password;
        field.style.position = "fixed";
        field.style.opacity = "0";
        document.body.appendChild(field);
        field.select();
        document.execCommand("copy");
        field.remove();
        button.textContent = "Copiada ✓";
      }
      button.disabled = true;
    });
  });
});
