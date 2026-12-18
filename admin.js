// =============================================
// ЛР№10: Административная панель
// =============================================
const ADMIN_EMAIL = 'admin@mail.ru'; // ⚠️ замените на свой email администратора

document.addEventListener('DOMContentLoaded', function () {
    waitForAuthForAdmin();
});

function waitForAuthForAdmin() {
    if (window.firebaseReady && window.auth) checkAdminAccess();
    else setTimeout(waitForAuthForAdmin, 100);
}

async function checkAdminAccess() {
    const { onAuthStateChanged } = await import('https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js');
    onAuthStateChanged(window.auth, function (user) {
        const adminContent = document.getElementById('admin-content');
        const accessDenied = document.getElementById('access-denied');
        if (!adminContent || !accessDenied) return;
        if (user && user.email === ADMIN_EMAIL) {
            adminContent.style.display = 'block';
            accessDenied.style.display = 'none';
            document.getElementById('admin-email').textContent = user.email;
            loadStats();
            loadAdminGames();
        } else {
            adminContent.style.display = 'none';
            accessDenied.style.display = 'block';
        }
    });

    const logoutBtn = document.getElementById('admin-logout');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', async function () {
            const { signOut } = await import('https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js');
            await signOut(window.auth);
            window.location.href = 'index.html';
        });
    }
}

async function loadStats() {
    try {
        const { collection, getDocs } = await import('https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js');
        const gamesSnapshot = await getDocs(collection(window.db, 'games'));
        const gamesCount = gamesSnapshot.size;
        let totalRating = 0;
        gamesSnapshot.forEach(doc => totalRating += parseFloat(doc.data().rating) || 0);
        const avgRating = gamesCount > 0 ? (totalRating / gamesCount).toFixed(1) : 0;
        const scoresSnapshot = await getDocs(collection(window.db, 'scores'));
        document.getElementById('stat-games').textContent = gamesCount;
        document.getElementById('stat-scores').textContent = scoresSnapshot.size;
        document.getElementById('stat-avg').textContent = avgRating;
    } catch (error) {
        console.error('❌ Ошибка статистики:', error);
    }
}

async function loadAdminGames() {
    const tbody = document.getElementById('admin-games-body');
    if (!tbody) return;
    tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;">Загрузка...</td></tr>';
    try {
        const { collection, getDocs } = await import('https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js');
        const querySnapshot = await getDocs(collection(window.db, 'games'));
        tbody.innerHTML = '';
        if (querySnapshot.size === 0) {
            tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;">Нет игр</td></tr>';
            return;
        }
        querySnapshot.forEach(function (doc) {
            const game = doc.data();
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td><code>${doc.id.substring(0, 8)}...</code></td>
                <td>${game.title}</td>
                <td>${game.genre}</td>
                <td>⭐ ${game.rating}</td>
                <td>
                    <div class="admin-actions-cell">
                        <button class="mini-btn edit" data-id="${doc.id}">✏️</button>
                        <button class="mini-btn delete" data-id="${doc.id}">🗑️</button>
                    </div>
                </td>
            `;
            tbody.appendChild(tr);
        });
        attachAdminHandlers();
    } catch (error) {
        console.error('❌ Ошибка:', error);
        tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; color:red;">Ошибка: ${error.message}</td></tr>`;
    }
}

function attachAdminHandlers() {
    document.querySelectorAll('.mini-btn.delete').forEach(btn => {
        btn.addEventListener('click', async function () {
            const id = btn.getAttribute('data-id');
            if (!confirm('Удалить эту игру?')) return;
            try {
                const { doc, deleteDoc } = await import('https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js');
                await deleteDoc(doc(window.db, 'games', id));
                loadAdminGames();
                loadStats();
            } catch (error) {
                console.error('❌ Ошибка:', error);
                alert('Ошибка: ' + error.message);
            }
        });
    });
    document.querySelectorAll('.mini-btn.edit').forEach(btn => {
        btn.addEventListener('click', async function () {
            const id = btn.getAttribute('data-id');
            const row = btn.closest('tr');
            const currentTitle = row.cells[1].textContent;
            const newTitle = prompt('Новое название:', currentTitle);
            if (newTitle === null) return;
            try {
                const { doc, updateDoc } = await import('https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js');
                await updateDoc(doc(window.db, 'games', id), { title: newTitle.trim() });
                loadAdminGames();
            } catch (error) {
                console.error('❌ Ошибка:', error);
                alert('Ошибка: ' + error.message);
            }
        });
    });
}

document.addEventListener('DOMContentLoaded', function () {
    const exportBtn = document.getElementById('export-csv');
    if (exportBtn) exportBtn.addEventListener('click', exportToCSV);
    const refreshBtn = document.getElementById('refresh-btn');
    if (refreshBtn) refreshBtn.addEventListener('click', () => { loadAdminGames(); loadStats(); });
});

async function exportToCSV() {
    try {
        const { collection, getDocs } = await import('https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js');
        const querySnapshot = await getDocs(collection(window.db, 'games'));
        let csv = 'ID,Название,Жанр,Рейтинг,Картинка\n';
        querySnapshot.forEach(function (doc) {
            const game = doc.data();
            csv += `"${doc.id}","${game.title}","${game.genre}","${game.rating}","${game.imageUrl || ''}"\n`;
        });
        const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = 'games_' + new Date().toISOString().slice(0, 10) + '.csv';
        link.click();
    } catch (error) {
        console.error('❌ Ошибка экспорта:', error);
        alert('Ошибка: ' + error.message);
    }
}

document.addEventListener('DOMContentLoaded', function () {
    const form = document.getElementById('add-game-form');
    if (form) {
        form.addEventListener('submit', async function (event) {
            event.preventDefault();
            const title = document.getElementById('title').value.trim();
            const genre = document.getElementById('genre').value.trim();
            const rating = parseFloat(document.getElementById('rating').value);
            const imageUrl = document.getElementById('imageUrl').value.trim();
            const releaseDate = document.getElementById('releaseDate').value;
            if (!title || !genre || isNaN(rating)) { alert('❌ Заполните все обязательные поля!'); return; }
            try {
                const { collection, addDoc } = await import('https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js');
                await addDoc(collection(window.db, 'games'), { title, genre, rating, imageUrl: imageUrl || 'https://via.placeholder.com/280x150', releaseDate });
                alert('✅ Игра успешно добавлена!');
                form.reset();
                loadAdminGames();
                loadStats();
            } catch (error) {
                console.error('❌ Ошибка:', error);
                alert('❌ Ошибка при добавлении: ' + error.message);
            }
        });
    }
});