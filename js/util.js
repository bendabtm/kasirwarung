export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[c]));

export const valTeks = (id) => (document.getElementById(id)?.value || '').trim();
export const valDigits = (id) => (document.getElementById(id)?.value || '').replace(/\D/g, '');
export const valDesimal = (id) => parseFloat((document.getElementById(id)?.value || '').replace(',', '.'));
