
// ── Sortable DB Table helper (Cluster D) ──
// Stateful click handler used by th.sortable elements in DB browser.
function onDbThClick(th) {
  var direction = th.classList.contains('sort-asc') ? 'desc' : 'asc';
  var col = parseInt(th.getAttribute('data-col'), 10);
  var table = th.closest('table');
  if (!table || isNaN(col)) return;
  // Use sortTable from ui-data.js (already wired to window.sortTable)
  if (typeof window.sortTable === 'function') {
    window.sortTable(table.id || ('db-' + Date.now()), col, direction);
  }
}
window.onDbThClick = onDbThClick;
