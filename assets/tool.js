import { convert } from "./convert.js";
const form = document.querySelector("#convert"), out = document.querySelector("#result"), input = form.elements.data;
const sample = input.value;
let rows = [], counted = location.pathname.endsWith("/convertido.html");
const el = (tag, text, cls) => Object.assign(document.createElement(tag), { textContent: text ?? "", className: cls ?? "" });
const show = (n) => n.toFixed(6).replace(".", form.elements.decimal.value);

function render() {
  rows = convert(input.value, Number(form.elements.zone.value));
  if (!input.value.trim()) rows = [];
  const bad = rows.filter((r) => r.error || r.warn).length, table = el("table"), body = el("tbody"), head = el("tr");
  for (const t of ["Punto", "Latitud", "Longitud"]) head.append(Object.assign(el("th", t), { scope: "col" }));
  table.append(el("thead"), body);
  table.tHead.append(head);
  for (const r of rows.slice(0, 200)) {
    const tr = el("tr", "", r.error || r.warn ? "bad" : ""), name = el("td", r.name || "—", "name"), remark = r.error || r.warn || r.note;
    if (remark) name.append(el("small", remark));
    tr.append(name, el("td", r.error ? "" : show(r.lat)), el("td", r.error ? "" : show(r.lon)));
    body.append(tr);
  }
  const count = rows.length === 1 ? "1 fila" : `${rows.length} filas`;
  out.querySelector("#summary").textContent = !rows.length ? "Pega al menos una fila" : bad ? `${count}, ${bad} por revisar` : `${count} sin avisos`;
  out.querySelector("#summary").className = bad ? "bad" : "";
  out.querySelector("#rows").replaceChildren(...(rows.length ? [table] : []), ...(rows.length > 200 ? [el("small", "Aquí se ven las 200 primeras. Al copiar van todas.")] : []));
  out.querySelector("#status").textContent = "";
  // El cambio de dirección cuenta una conversión con datos propios; no se envía ningún dato.
  if (!counted && input.value !== sample && rows.some((r) => !r.error)) {
    counted = true;
    history.pushState(null, "", "convertido.html");
  }
}

form.addEventListener("input", render);
form.addEventListener("submit", (event) => event.preventDefault());
document.querySelector("#copy").addEventListener("click", async () => {
  const text = rows.map((r) => (r.error ? "\t" : `${show(r.lat)}\t${show(r.lon)}`)).join("\n"), status = out.querySelector("#status");
  try {
    await navigator.clipboard.writeText(text);
    status.textContent = "Copiado: pégalo en las columnas de latitud y longitud";
  } catch {
    status.textContent = "El navegador no dejó copiar";
  }
});
form.hidden = out.hidden = false;
render();
