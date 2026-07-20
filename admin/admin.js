/* BestTech · Team Admin — password login + CRUD over Supabase RPCs.
   The password is verified server-side (admin_login) and passed to the
   password-gated team_save / team_remove RPCs; it is never stored in code. */

import { listTeam, saveMember, removeMember, adminLogin } from '../js/supa.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const initials = (n) => n.trim().split(/\s+/).slice(0, 2).map((w) => w[0] || '').join('').toUpperCase();

let PW = sessionStorage.getItem('bt_admin_pw') || '';
const login = $('#login'), panel = $('#panel'), logout = $('#logout'), modal = $('#modal'), adminBar = $('#adminBar');

async function renderRows() {
  const rows = $('#rows');
  let team;
  try { team = await listTeam(); }
  catch (e) { rows.innerHTML = `<p class="err">Could not load team: ${esc(e.message || e)}</p>`; return; }
  if (!team.length) { rows.innerHTML = `<p style="color:var(--ink-dim)">No members yet — add one.</p>`; return; }
  rows.innerHTML = team.map((m) => `
    <div class="row">
      <div class="row__av">${esc(initials(m.name))}</div>
      <div class="row__info">
        <b>${esc(m.name)}</b>
        <span>${esc(m.role || '—')} · ${(+m.experience_years || 0)} yrs · order ${(+m.order_index || 0)}</span>
        <small>${esc(m.expertise || '')}</small>
      </div>
      <div class="row__act">
        <button data-edit="${m.id}">Edit</button>
        <button data-del="${m.id}" class="danger">Delete</button>
      </div>
    </div>`).join('');
  rows.querySelectorAll('[data-edit]').forEach((b) => (b.onclick = () => openEditor(team.find((x) => x.id === b.dataset.edit))));
  rows.querySelectorAll('[data-del]').forEach((b) => (b.onclick = () => remove(b.dataset.del, team.find((x) => x.id === b.dataset.del)?.name)));
}

function openEditor(m) {
  modal.hidden = false;
  $('#editorTitle').textContent = m ? 'Edit member' : 'Add member';
  $('#f_id').value = m?.id || '';
  $('#f_name').value = m?.name || '';
  $('#f_role').value = m?.role || '';
  $('#f_expertise').value = m?.expertise || '';
  $('#f_exp').value = m?.experience_years ?? '';
  $('#f_order').value = m?.order_index ?? '';
  $('#editErr').textContent = '';
  $('#f_name').focus();
}

async function remove(id, name) {
  if (!confirm(`Delete ${name || 'this member'}? This cannot be undone.`)) return;
  try { await removeMember(PW, id); await renderRows(); }
  catch (e) { alert('Delete failed: ' + (e.message || e)); }
}

function showPanel() { login.hidden = true; login.style.display = 'none'; adminBar.hidden = false; panel.hidden = false; renderRows(); }

$('#loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const lid = $('#loginId').value.trim();
  const pw = $('#pw').value;
  $('#loginErr').textContent = 'Checking…';
  try {
    if (lid !== pw) { $('#loginErr').textContent = 'Invalid credentials.'; return; }
    if (await adminLogin(pw)) { PW = pw; sessionStorage.setItem('bt_admin_pw', pw); showPanel(); }
    else $('#loginErr').textContent = 'Invalid credentials.';
  } catch (err) { $('#loginErr').textContent = 'Connection error: ' + (err.message || err); }
});

logout.addEventListener('click', () => { PW = ''; sessionStorage.removeItem('bt_admin_pw'); location.reload(); });
$('#addBtn').addEventListener('click', () => openEditor(null));
$('#cancel').addEventListener('click', () => (modal.hidden = true));
modal.addEventListener('click', (e) => { if (e.target === modal) modal.hidden = true; });

$('#editor').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('#editErr').textContent = 'Saving…';
  const member = {
    id: $('#f_id').value,
    name: $('#f_name').value.trim(),
    role: $('#f_role').value.trim(),
    expertise: $('#f_expertise').value.trim(),
    experience_years: +$('#f_exp').value || 0,
    order_index: +$('#f_order').value || 0,
  };
  if (!member.name) { $('#editErr').textContent = 'Name is required.'; return; }
  try { await saveMember(PW, member); modal.hidden = true; await renderRows(); }
  catch (err) { $('#editErr').textContent = 'Save failed: ' + (err.message || err); }
});

/* resume a session if the stored password still validates */
(async () => { if (PW && await adminLogin(PW).catch(() => false)) showPanel(); })();
