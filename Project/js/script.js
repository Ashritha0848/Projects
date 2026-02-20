/* ==================== DATA ==================== */
let books   = JSON.parse(localStorage.getItem('libraryBooks'))   || [];
let issues  = JSON.parse(localStorage.getItem('libraryIssues'))  || [];
let returns = JSON.parse(localStorage.getItem('libraryReturns')) || [];

let selectedBookIndex = -1;

/* ==================== ELEMENTS ==================== */
const bookBody        = document.getElementById('bookBody');
const issuedCountEl   = document.getElementById('issuedCount');
const overdueCountEl  = document.getElementById('overdueCount');
const totalBooksEl    = document.getElementById('totalBooks');
const toast           = document.getElementById('toast');
const issueBtnText    = document.getElementById('issueBtnText');
const issueSpinner    = document.getElementById('issueSpinner');

/* ==================== INIT ==================== */
document.addEventListener('DOMContentLoaded', () => {
  renderTable();
  updateDashboard();
  setupSearch();
  setupModals();
  loadTheme();
});

/* ==================== THEME ==================== */
function loadTheme() {
  const theme = localStorage.getItem('theme') || 'light';
  document.documentElement.setAttribute('data-theme', theme);
  const icon = document.querySelector('.theme-toggle i');
  if (theme === 'dark') {
    icon.classList.replace('fa-moon', 'fa-sun');
  } else {
    icon.classList.replace('fa-sun', 'fa-moon');
  }
}

function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme');
  const next = current === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem('theme', next);
  const icon = document.querySelector('.theme-toggle i');
  icon.classList.toggle('fa-sun');
  icon.classList.toggle('fa-moon');
}

/* ==================== STORAGE ==================== */
function saveData() {
  localStorage.setItem('libraryBooks',   JSON.stringify(books));
  localStorage.setItem('libraryIssues',  JSON.stringify(issues));
  localStorage.setItem('libraryReturns', JSON.stringify(returns));
}

/* ==================== TOAST ==================== */
function showToast(msg, type = 'success') {
  const icon = type === 'error' ? 'times' : 'check';
  toast.innerHTML = `<i class="fas fa-${icon}-circle"></i> ${msg}`;
  toast.className = `toast${type === 'error' ? ' error' : ''}`;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 3000);
}

/* ==================== CONFETTI ==================== */
function launchConfetti() {
  const canvas = document.getElementById('confetti');
  const ctx = canvas.getContext('2d');
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  canvas.style.display = 'block';

  const pieces = [];
  for (let i = 0; i < 300; i++) {
    pieces.push({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height - canvas.height,
      r: Math.random() * 4 + 1,
      d: Math.random() * 300,
      color: `hsl(${Math.random() * 360}, 100%, 50%)`,
      tilt: Math.random() * 10 - 10,
      tiltAngle: 0
    });
  }

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    pieces.forEach((p, i) => {
      p.tiltAngle += 0.1;
      p.tilt = Math.sin(p.tiltAngle) * 15;

      ctx.beginPath();
      ctx.lineWidth = p.r;
      ctx.strokeStyle = p.color;
      ctx.moveTo(p.x + p.tilt + p.r / 2, p.y);
      ctx.lineTo(p.x + p.tilt, p.y + p.tilt + p.r / 2);
      ctx.stroke();

      p.y += p.d / 100;
      if (p.y > canvas.height) pieces[i] = { ...p, y: -20 };
    });
    requestAnimationFrame(draw);
  }
  draw();
  setTimeout(() => canvas.style.display = 'none', 5000);
}

/* ==================== DASHBOARD ==================== */
function updateDashboard() {
  const issued  = issues.filter(i => !i.returned).length;
  const overdue = issues.filter(i => !i.returned && new Date(i.returnDate) < new Date()).length;
  issuedCountEl.textContent  = issued;
  overdueCountEl.textContent = overdue;
  totalBooksEl.textContent   = books.reduce((sum, b) => sum + b.totalCopies, 0);
}

/* ==================== RETURN LOGIC ==================== */
window.doReturn = function(issueId) {
  const issue = issues.find(i => i.id === issueId);
  if (!issue) return showToast('Issue not found!', 'error');

  issue.returned = true;
  issue.actualReturnDate = new Date().toISOString().split('T')[0];
  returns.push({ ...issue, returnTime: new Date().toLocaleString() });
  saveData();
  renderTable();
  updateDashboard();
  showToast('Returned successfully!', 'success');
  launchConfetti();
  showReceipt(issue);
  closeReturnModal();
};

/* ==================== RECEIPT ==================== */
function showReceipt(issue) {
  const book = books[issue.bookId];
  document.getElementById('receiptBody').innerHTML = `
    <h3>Return Receipt</h3>
    <p><strong>Book:</strong> ${book.title} by ${book.author}</p>
    <p><strong>Student:</strong> ${issue.name} (${issue.studentId})</p>
    <p><strong>Issued:</strong> ${issue.issueDate}</p>
    <p><strong>Due:</strong> ${issue.returnDate}</p>
    <p><strong>Returned:</strong> ${issue.actualReturnDate}</p>
    <hr><small>Thank you! Keep reading!</small>
  `;
  document.getElementById('receiptModal').style.display = 'flex';
}

function printReceipt() {
  window.print();
}

function downloadReceipt() {
  const content = document.getElementById('receiptBody').innerText;
  const blob = new Blob([content], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `return-receipt-${issue.studentId}.txt`;
  a.click();
  URL.revokeObjectURL(url);
}

function closeReceipt() {
  document.getElementById('receiptModal').style.display = 'none';
}

/* ==================== TABLE RENDERING ==================== */
function renderTable(filter = '') {
  bookBody.innerHTML = '';
  const lower = filter.toLowerCase();

  books.forEach((book, idx) => {
    const active = issues.filter(i => i.bookId === idx && !i.returned);
    const available = book.totalCopies - active.length;

    // Filter logic
    if (filter) {
      const matchesBook = book.title.toLowerCase().includes(lower) || book.author.toLowerCase().includes(lower);
      const matchesStudent = active.some(i => 
        i.name.toLowerCase().includes(lower) || i.studentId.toLowerCase().includes(lower)
      );
      if (!matchesBook && !matchesStudent) return;
    }

    const row = document.createElement('tr');
    row.dataset.index = idx;
    row.onclick = () => selectRow(idx);
    if (selectedBookIndex === idx) row.classList.add('selected');

    const studentsHTML = active.map(i => `${i.name}<br><small>${i.studentId}</small>`).join('<br>') || '-';
    const issueDatesHTML = active.map(i => i.issueDate).join('<br>') || '-';
    const dueDatesHTML = active.map(i => {
      const overdue = new Date(i.returnDate) < new Date();
      return `<span class="${overdue ? 'overdue' : ''}">${i.returnDate}</span>`;
    }).join('<br>') || '-';

    const returnBtn = active.length
      ? `<button onclick="event.stopPropagation(); quickReturn(${idx})" class="btn-return">Return</button>`
      : '—';

    row.innerHTML = `
      <td><strong>${book.title}</strong></td>
      <td>${book.author}</td>
      <td>${book.totalCopies}</td>
      <td>${active.length}</td>
      <td><strong style="color:#2ecc71;">${available}</strong></td>
      <td>${studentsHTML}</td>
      <td>${issueDatesHTML}</td>
      <td>${dueDatesHTML}</td>
      <td>${returnBtn}</td>
    `;
    bookBody.appendChild(row);
  });

  updateDashboard();
}

window.quickReturn = function(bookId) {
  const active = issues.filter(i => i.bookId === bookId && !i.returned);
  if (active.length === 1) {
    doReturn(active[0].id);
  } else {
    selectedBookIndex = bookId;
    returnBook();
  }
};

/* ==================== ISSUE BOOK ==================== */
function issueBook() {
  if (selectedBookIndex === -1) return showToast('Please select a book first!', 'error');
  const book = books[selectedBookIndex];
  const active = issues.filter(i => i.bookId === selectedBookIndex && !i.returned);
  if (book.totalCopies <= active.length) return showToast('No copies available!', 'error');

  document.getElementById('issueInfo').innerHTML = `
    <strong>${book.title}</strong> by ${book.author}<br>
    <strong>Available Copies:</strong> ${book.totalCopies - active.length}
  `;

  issueBtnText.textContent = 'Issue Now';
  issueSpinner.style.display = 'none';
  document.getElementById('issueModal').style.display = 'flex';
}

document.getElementById('issueForm').onsubmit = function(e) {
  e.preventDefault();
  const name = document.getElementById('issueName').value.trim();
  const sid  = document.getElementById('issueId').value.trim();
  if (!name || !sid) return showToast('Please fill all fields!', 'error');

  issueBtnText.textContent = 'Issuing...';
  issueSpinner.style.display = 'inline-block';

  setTimeout(() => {
    issues.push({
      id: Date.now(),
      bookId: selectedBookIndex,
      name,
      studentId: sid,
      issueDate: new Date().toISOString().split('T')[0],
      returnDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      returned: false
    });
    saveData();
    renderTable();
    updateDashboard();
    showToast(`Book issued to ${name}!`, 'success');
    document.getElementById('issueForm').reset();
    closeIssueModal();
  }, 800);
};

/* ==================== RETURN BOOK ==================== */
function returnBook() {
  if (selectedBookIndex === -1) return showToast('Please select a book!', 'error');
  const active = issues.filter(i => i.bookId === selectedBookIndex && !i.returned);
  if (!active.length) return showToast('No books issued for this title!', 'error');

  let list = '';
  active.forEach(iss => {
    list += `<div class="return-card" onclick="doReturn(${iss.id})">
      <strong>${iss.name}</strong> (${iss.studentId})<br>
      <small>Issued: ${iss.issueDate} | Due: ${iss.returnDate}</small>
    </div>`;
  });
  document.getElementById('returnList').innerHTML = list;
  document.getElementById('returnModal').style.display = 'flex';
}

/* ==================== ADD BOOK ==================== */
document.getElementById('addBookForm').onsubmit = function(e) {
  e.preventDefault();
  const title  = document.getElementById('bookTitle').value.trim();
  const author = document.getElementById('bookAuthor').value.trim();
  const copies = parseInt(document.getElementById('bookCopies').value, 10);

  if (!title || !author || isNaN(copies) || copies < 1) {
    return showToast('Please enter valid book details!', 'error');
  }

  books.push({ title, author, totalCopies: copies });
  saveData();
  renderTable();
  showToast(`"${title}" added successfully!`, 'success');
  closeAddModal();
  document.getElementById('addBookForm').reset();
};

/* ==================== HELPERS ==================== */
function setupSearch() {
  document.getElementById('searchInput').addEventListener('input', (e) => {
    renderTable(e.target.value);
  });
}

function refreshTable() {
  document.getElementById('searchInput').value = '';
  renderTable();
  showToast('Table refreshed!');
}

function selectRow(index) {
  selectedBookIndex = index;
  renderTable(document.getElementById('searchInput').value);
}

function setupModals() {
  window.addEventListener('click', (e) => {
    if (e.target.classList.contains('modal')) {
      e.target.style.display = 'none';
    }
  });
}

/* ==================== MODAL CONTROLS ==================== */
function openAddModal() {
  document.getElementById('addModal').style.display = 'flex';
}

function closeAddModal() {
  document.getElementById('addModal').style.display = 'none';
}

function closeIssueModal() {
  document.getElementById('issueModal').style.display = 'none';
  issueBtnText.textContent = 'Issue Now';
  issueSpinner.style.display = 'none';
}

function closeReturnModal() {
  document.getElementById('returnModal').style.display = 'none';
}