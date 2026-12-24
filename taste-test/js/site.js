// Booking form: a sample that checks the fields and confirms locally. It sends nothing.
const form = document.getElementById('booking');
const note = document.getElementById('booking-note');
if (form && note) {
  const day = form.elements.day;
  const today = new Date();
  const iso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  day.min = iso(today);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const missing = [...form.elements].find((el) => el.required && !el.value.trim());
    if (missing) {
      note.textContent = `Please fill in ${missing.closest('label').firstChild.textContent.trim().toLowerCase()}.`;
      missing.focus();
      return;
    }
    const when = new Date(`${form.elements.day.value}T${form.elements.time.value}`);
    const label = when.toLocaleString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' });
    note.textContent = `Sample only: a table for ${form.elements.people.value} on ${label} would be requested here. Nothing was sent.`;
  });
}

// "Reserve a table" links move focus to the booking heading, so keyboard users land in the form.
for (const a of document.querySelectorAll('a[href="#visit"]')) {
  a.addEventListener('click', () => {
    requestAnimationFrame(() => document.getElementById('visit-title')?.focus({ preventScroll: true }));
  });
}
