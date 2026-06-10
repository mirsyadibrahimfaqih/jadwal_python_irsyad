/* =========================================
0. INISIALISASI PYTHON (PYODIDE)
========================================= */
window.pyodideReady = false;
window.pyodideInstance = null;
async function initPythonRuntime() {
    const statusEl = document.getElementById('pyodideStatus');
    try {
        if (statusEl) statusEl.textContent = '⏳ Memuat Python Engine...';
        window.pyodideInstance = await loadPyodide({
            indexURL: "https://cdn.jsdelivr.net/pyodide/v0.24.1/full/"
        });
        window.pyodideReady = true;
        if (statusEl) {
            statusEl.textContent = '✅ Python Siap!';
            statusEl.style.color = 'var(--emerald)';
            statusEl.style.borderColor = 'var(--emerald)';
        }
        console.log("Pyodide loaded successfully");
    } catch (err) {
        console.error("Pyodide load failed:", err);
        if (statusEl) statusEl.textContent = '❌ Gagal memuat Python';
    }
}
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initPythonRuntime);
} else {
    initPythonRuntime();
}

/* =========================================
1. DOM REFERENCES & INITIALIZATION
========================================= */
const dom = {
    sidebar: document.getElementById('sidebar'),
    mobileBtn: document.getElementById('mobileMenuBtn'),
    navItems: document.querySelectorAll('.nav-item'),
    views: document.querySelectorAll('.view'),
    modal: document.getElementById('learnModal'),
    modalContent: document.getElementById('modalContent'),
    closeModalBtn: document.getElementById('closeModal'),
    learningMap: document.getElementById('learningMap'),
    scheduleContainer: document.getElementById('scheduleContainer'),
    notesGrid: document.getElementById('notesGrid'),
    musicWidget: document.getElementById('musicWidget'),
    statCompleted: document.getElementById('statCompleted'),
    statNotes: document.getElementById('statNotes'),
    statRank: document.getElementById('statRank'),
    statStreak: document.getElementById('statStreak'),
    progressChart: document.getElementById('progressChart'),
    heatmapContainer: document.getElementById('heatmapContainer')
};

function initApp() {
    loadStateFromStorage();
    rotateVariationsOnRefresh();
    renderLearningMap();
    updateStats();
    renderScheduleView(appState.selectedMonth);
    setupNavigation();
    renderMusicWidget();
    renderCharts();
    setupPlayground();
    dom.mobileBtn.addEventListener('click', () => dom.sidebar.classList.toggle('open'));
    dom.closeModalBtn.addEventListener('click', closeLearningModal);
    dom.modal.addEventListener('click', (e) => { if (e.target === dom.modal) closeLearningModal(); });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeLearningModal();
    });
}

function setupPlayground() {
    const runBtn = document.getElementById('runPlayground');
    const clearBtn = document.getElementById('clearPlayground');
    const editor = document.getElementById('playgroundEditor');
    const outputDiv = document.getElementById('playgroundOutputContent');
    runBtn.addEventListener('click', async () => {
        const code = editor.value.trim();
        outputDiv.innerHTML = '';
        if (!code) {
            outputDiv.innerHTML = '<div class="output-line" style="color: var(--text-muted);">⚠️ Silakan tulis kode terlebih dahulu.</div>';
            return;
        }
        if (!window.pyodideReady) {
            outputDiv.innerHTML = '<div class="output-line" style="color: var(--py-yellow);">⚠️ Python sedang dimuat, tunggu sebentar...</div>';
            return;
        }
        runBtn.disabled = true;
        runBtn.textContent = '⏳ Menjalankan...';
        try {
            window.pyodideInstance.runPython(`
import sys
from io import StringIO
sys.stdout = StringIO()
sys.stderr = StringIO()
`);
            window.pyodideInstance.runPython(code);
            const stdout = window.pyodideInstance.runPython('sys.stdout.getvalue()');
            const stderr = window.pyodideInstance.runPython('sys.stderr.getvalue()');
            outputDiv.innerHTML = '';
            if (stdout) {
                stdout.split('\n').forEach(line => {
                    if (line) outputDiv.innerHTML += `<div class="output-line">${escapeHtml(line)}</div>`;
                });
            }
            if (stderr) {
                stderr.split('\n').forEach(line => {
                    if (line) outputDiv.innerHTML += `<div class="output-line error">❌ ${escapeHtml(line)}</div>`;
                });
            }
            if (!stdout && !stderr) {
                outputDiv.innerHTML = '<div class="output-line" style="color: var(--text-muted);">✅ Kode berjalan (tidak ada output)</div>';
            }
        } catch (error) {
            outputDiv.innerHTML = `<div class="output-line error">❌ Error: ${escapeHtml(error.message)}</div>`;
        } finally {
            runBtn.disabled = false;
            runBtn.textContent = '▶️ Jalankan Kode';
        }
    });
    clearBtn.addEventListener('click', () => {
        editor.value = '';
        outputDiv.innerHTML = '';
    });
}

function rotateVariationsOnRefresh() {
    Object.keys(appState.dayVariationIndex).forEach(dayId => {
        appState.dayVariationIndex[dayId] = ((appState.dayVariationIndex[dayId] || 0) + 1) % MAX_VARIATIONS;
    });
    saveStateToStorage();
}

function setupNavigation() {
    dom.navItems.forEach(item => {
        item.addEventListener('click', () => {
            switchView(item.dataset.target);
            dom.sidebar.classList.remove('open');
        });
    });
}

function switchView(viewName) {
    dom.navItems.forEach(n => n.classList.toggle('active', n.dataset.target === viewName));
    dom.views.forEach(v => v.classList.toggle('active', v.id === `view-${viewName}`));
    appState.currentView = viewName;
    if (viewName === 'notes') renderNotes();
    if (viewName === 'dashboard') { renderLearningMap(); updateStats(); renderCharts(); }
    if (viewName === 'schedule') renderScheduleView(appState.selectedMonth);
}

function renderLearningMap() {
    dom.learningMap.innerHTML = '';
    monthThemes.forEach((theme, idx) => {
        const isActive = idx + 1 === appState.selectedMonth;
        const node = document.createElement('div');
        node.className = `map-node ${isActive ? 'active-month' : ''}`;
        node.innerHTML = `<div class="icon">${theme.icon}</div><div class="label">${theme.name}</div>`;
        node.title = theme.desc;
        node.onclick = () => { appState.selectedMonth = idx + 1; renderLearningMap(); switchView('schedule'); };
        dom.learningMap.appendChild(node);
        if (idx < 5) {
            const connector = document.createElement('div');
            connector.className = 'map-connector';
            dom.learningMap.appendChild(connector);
        }
    });
}

function updateStats() {
    const totalDays = 180;
    const completedCount = Object.keys(appState.completedDays).length;
    const percent = Math.round((completedCount / totalDays) * 100);
    const notesCount = Object.keys(appState.dayNotes).filter(k => appState.dayNotes[k].trim()).length;
    const streak = calculateStreak();
    dom.statCompleted.textContent = `${percent}%`;
    dom.statNotes.textContent = notesCount;
    dom.statStreak.textContent = `${streak} 🔥`;
    let rank = 'Newbie 🌱';
    if (percent >= 90) rank = 'Python Wizard 🧙‍♂️';
    else if (percent >= 70) rank = 'Senior Dev 🚀';
    else if (percent >= 40) rank = 'Intermediate 💡';
    else if (percent >= 15) rank = 'Apprentice 📚';
    dom.statRank.textContent = rank;
}

function calculateStreak() {
    let streak = 0;
    const today = new Date();
    for (let i = 0; i < 180; i++) {
        const checkDate = new Date(today);
        checkDate.setDate(today.getDate() - i);
        const dateStr = checkDate.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' });
        const dayData = scheduleData.find(d => d.date === dateStr);
        if (dayData && appState.completedDays[dayData.id]) {
            streak++;
        } else if (i > 0) {
            break;
        }
    }
    return streak;
}

function renderCharts() {
    renderProgressChart();
    renderHeatmap();
}

function renderProgressChart() {
    const canvas = dom.progressChart;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);
    const width = rect.width, height = rect.height;
    const padding = { top: 20, right: 20, bottom: 40, left: 40 };
    const chartWidth = width - padding.left - padding.right;
    const chartHeight = height - padding.top - padding.bottom;
    ctx.clearRect(0, 0, width, height);
    const monthlyProgress = [];
    for (let m = 1; m <= 6; m++) {
        const monthDays = scheduleData.filter(d => d.month === m);
        const completed = monthDays.filter(d => appState.completedDays[d.id]).length;
        monthlyProgress.push({ month: m, completed, total: monthDays.length });
    }
    const barWidth = chartWidth / 6 * 0.6;
    monthlyProgress.forEach((data, i) => {
        const x = padding.left + i * (chartWidth / 6) + (chartWidth / 6 * 0.2);
        const percent = data.total > 0 ? data.completed / data.total : 0;
        const barHeight = percent * chartHeight;
        const y = padding.top + chartHeight - barHeight;
        const gradient = ctx.createLinearGradient(0, y, 0, y + barHeight);
        gradient.addColorStop(0, '#3b82f6');
        gradient.addColorStop(1, '#10b981');
        ctx.fillStyle = gradient;
        ctx.fillRect(x, y, barWidth, barHeight);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '12px system-ui';
        ctx.textAlign = 'center';
        ctx.fillText(`B${data.month}`, x + barWidth / 2, height - padding.bottom + 20);
        ctx.fillStyle = '#fbbf24';
        ctx.fillText(`${Math.round(percent * 100)}%`, x + barWidth / 2, y - 5);
    });
    ctx.fillStyle = '#94a3b8';
    ctx.textAlign = 'right';
    for (let i = 0; i <= 4; i++) {
        const y = padding.top + (chartHeight / 4) * i;
        ctx.fillText(`${100 - (i * 25)}%`, padding.left - 5, y + 4);
        ctx.strokeStyle = 'rgba(255,255,255,0.05)';
        ctx.beginPath();
        ctx.moveTo(padding.left, y);
        ctx.lineTo(width - padding.right, y);
        ctx.stroke();
    }
}

function renderHeatmap() {
    if (!dom.heatmapContainer) return;
    dom.heatmapContainer.innerHTML = '';
    for (let m = 1; m <= 6; m++) {
        const monthLabel = document.createElement('div');
        monthLabel.className = 'heatmap-label';
        monthLabel.textContent = `B${m}`;
        dom.heatmapContainer.appendChild(monthLabel);
        const heatmap = document.createElement('div');
        heatmap.className = 'heatmap';
        scheduleData.filter(d => d.month === m).forEach(day => {
            const cell = document.createElement('div');
            cell.className = 'heatmap-cell';
            if (appState.completedDays[day.id]) cell.classList.add('completed');
            else if (appState.dayNotes[day.id]?.trim()) cell.classList.add('partial');
            cell.title = `${day.judul} - ${day.date}`;
            cell.onclick = () => {
                appState.selectedMonth = m;
                switchView('schedule');
                setTimeout(() => openLearningModal(day), 100);
            };
            heatmap.appendChild(cell);
        });
        dom.heatmapContainer.appendChild(heatmap);
    }
}

function renderScheduleView(monthId) {
    dom.scheduleContainer.innerHTML = '';
    const theme = monthThemes.find(m => m.id === monthId);
    const header = document.createElement('div');
    header.className = 'view-header';
    header.innerHTML = `<h3 class="view-title">${theme.icon} Bulan ${monthId}: ${theme.name}</h3><p class="view-sub">${theme.desc}</p>`;
    dom.scheduleContainer.appendChild(header);
    const grid = document.createElement('div');
    grid.className = 'days-grid';
    scheduleData.filter(d => d.month === monthId).forEach(day => {
        const isCompleted = appState.completedDays[day.id] === true;
        const card = document.createElement('div');
        let typeClass = '', badgeHtml = '';
        if (day.type === 'core') { typeClass = 'type-core'; badgeHtml = '<span class="day-type-badge badge-core">📚 Materi</span>'; }
        else if (day.type === 'study') { typeClass = 'type-study'; badgeHtml = '<span class="day-type-badge badge-study">🔬 Studi Kasus</span>'; }
        else if (day.type === 'practice') { typeClass = 'type-practice'; badgeHtml = '<span class="day-type-badge badge-practice">💪 Latihan</span>'; }
        else if (day.type === 'project') { typeClass = 'type-project'; badgeHtml = '<span class="day-type-badge badge-project">🏆 Project</span>'; }
        else if (day.type === 'review') { typeClass = 'type-review'; badgeHtml = '<span class="day-type-badge badge-review">🎯 Review</span>'; }
        card.className = `day-card ${isCompleted ? 'completed' : ''} ${typeClass}`;
        card.innerHTML = `<div class="day-num">${day.date}</div><div class="day-topic">${day.judul.replace(`Day ${day.dayNum}: `, '')}</div>${badgeHtml}`;
        card.onclick = () => openLearningModal(day);
        grid.appendChild(card);
    });
    dom.scheduleContainer.appendChild(grid);
}

function openLearningModal(dayData) {
    const variationIndex = appState.dayVariationIndex[dayData.id] || 0;
    const variations = generateVariations(dayData, dayData.dayNum, dayData.month);
    const currentVariation = variations[variationIndex];
    dayData._currentVariation = currentVariation;
    dayData._variations = variations;
    const isCompleted = appState.completedDays[dayData.id];
    let typeBadge = '';
    if (dayData.type === 'study') typeBadge = '<span style="background:rgba(59,130,246,0.15);color:var(--py-blue);padding:2px 8px;border-radius:4px;font-size:0.75rem;margin-left:0.5rem;">🔬 STUDI KASUS</span>';
    else if (dayData.type === 'practice') typeBadge = '<span style="background:rgba(251,191,36,0.15);color:var(--py-yellow);padding:2px 8px;border-radius:4px;font-size:0.75rem;margin-left:0.5rem;">💪 LATIHAN</span>';
    else if (dayData.type === 'project') typeBadge = '<span style="background:rgba(244,63,94,0.15);color:var(--rose);padding:2px 8px;border-radius:4px;font-size:0.75rem;margin-left:0.5rem;">🏆 PROJECT</span>';
    else if (dayData.type === 'review') typeBadge = '<span style="background:rgba(245,158,11,0.15);color:var(--amber);padding:2px 8px;border-radius:4px;font-size:0.75rem;margin-left:0.5rem;">🎯 REVIEW</span>';
    else typeBadge = '<span style="background:rgba(16,185,129,0.15);color:var(--emerald);padding:2px 8px;border-radius:4px;font-size:0.75rem;margin-left:0.5rem;">📚 MATERI</span>';
    
    dom.modalContent.innerHTML = `
        <div class="step-indicator">
            <span class="step active">1. Penjelasan</span>
            <span class="step">2. Contoh</span>
            <span class="step">3. Tantangan</span>
            ${isCompleted ? '<span class="step" style="background: var(--emerald); color: #0f172a;">✓ Selesai</span>' : ''}
        </div>
        <h3 style="margin-bottom: 0.8rem; color: var(--py-blue);">${dayData.judul} ${typeBadge}</h3>
        <div class="variation-indicator">
            ${Array.from({length: MAX_VARIATIONS}).map((_, i) => `<div class="var-dot ${i === variationIndex ? 'active' : ''} ${i < variationIndex ? 'used' : ''}"></div>`).join('')}
            <span class="var-label">Soal ${variationIndex + 1} dari ${MAX_VARIATIONS}</span>
        </div>
        <p class="mentor-text">${dayData.penjelasan}</p>
        <div style="background: rgba(59,130,246,0.05); padding: 1rem; border-radius: 8px; margin: 1rem 0; border-left: 3px solid var(--py-blue);">
            <strong style="color: var(--py-blue); display: block; margin-bottom: 0.5rem;">💻 Contoh Kode</strong>
            <pre class="code-block">${escapeHtml(dayData.contohKode)}</pre>
            <p class="code-breakdown"><strong>🔍 Bedah Kode:</strong><br>${dayData.bedahKode}</p>
        </div>
        <div style="background: rgba(16,185,129,0.05); padding: 1rem; border-radius: 8px; border-left: 3px solid var(--emerald);">
            <strong style="color: var(--emerald); display: block; margin-bottom: 0.5rem;">🎯 Tantangan</strong>
            <p style="color: var(--text-main); margin-bottom: 0.5rem; white-space: pre-wrap;">${currentVariation.tantangan}</p>
            <textarea class="input-area" id="challengeInput" placeholder="Ketik solusi Python-mu di sini..."></textarea>
            <div class="output-panel" id="outputPanel" style="display: none;">
                <div class="output-panel-header">📤 Output</div>
                <div id="outputContent"></div>
            </div>
            <textarea class="input-area" id="noteInput" style="height: 60px; margin-top: 0.5rem; background: rgba(255,255,255,0.03);" placeholder="📝 Catatan pribadi...">${escapeHtml(appState.dayNotes[dayData.id] || '')}</textarea>
            <button class="btn-primary" id="runBtn">✅ Validasi Jawaban</button>
            <button class="btn-change" id="changeBtn" ${variationIndex >= MAX_VARIATIONS - 1 ? 'disabled' : ''}>🔄 Ganti Soal (${MAX_VARIATIONS - variationIndex - 1} sisa)</button>
            <a href="#" onclick="switchView('playground'); closeLearningModal(); return false;" class="btn-change" style="margin-top: 0.5rem; text-align: center; text-decoration: none;">💻 Coba di Playground</a>
            <div class="feedback" id="feedbackMsg"></div>
        </div>
        <div class="external-links">
            <a href="${dayData.linkW3}" target="_blank" rel="noopener noreferrer" class="link-btn">🔗 W3Schools Python</a>
            <a href="https://docs.python.org/3/search.html?q=${encodeURIComponent(dayData.judul.split(': ')[1] || dayData.judul)}" target="_blank" rel="noopener noreferrer" class="link-btn">📚 Python Docs</a>
            <button type="button" onclick="switchView('playground'); closeLearningModal();" class="btn-change" style="margin-top: 0.8rem;">💻 Coba di Playground</button>
        </div>
    `;
    dom.modal.classList.add('open');
    document.getElementById('runBtn').addEventListener('click', () => validateChallenge(dayData));
    document.getElementById('changeBtn').addEventListener('click', () => changeVariation(dayData));
    document.getElementById('noteInput').addEventListener('input', (e) => {
        appState.dayNotes[dayData.id] = e.target.value;
        saveStateToStorage();
    });
}

function closeLearningModal() {
    dom.modal.classList.remove('open');
}

function changeVariation(dayData) {
    const currentIndex = appState.dayVariationIndex[dayData.id] || 0;
    if (currentIndex < MAX_VARIATIONS - 1) {
        appState.dayVariationIndex[dayData.id] = currentIndex + 1;
        saveStateToStorage();
        openLearningModal(dayData);
    }
}

function validateChallenge(dayData) {
    const input = document.getElementById('challengeInput').value.trim();
    const feedback = document.getElementById('feedbackMsg');
    const runBtn = document.getElementById('runBtn');
    const currentVariation = dayData._currentVariation;
    if (!input) {
        feedback.className = 'feedback error';
        feedback.textContent = '⚠️ Silakan ketik kode terlebih dahulu.';
        feedback.style.display = 'block';
        return;
    }
    runBtn.disabled = true;
    runBtn.textContent = '⏳ Memvalidasi...';
    setTimeout(() => {
        runBtn.disabled = false;
        runBtn.textContent = '🚀 Jalankan & Validasi';
        const isValid = currentVariation.regexValidator.test(input);
        if (isValid) {
            feedback.className = 'feedback success';
            feedback.innerHTML = '✅ <strong>Benar!</strong> Kode Anda sudah tepat. Bagus!';
            feedback.style.display = 'block';
            if (!appState.completedDays[dayData.id]) {
                appState.completedDays[dayData.id] = true;
                saveStateToStorage();
                updateStats();
                renderScheduleView(appState.selectedMonth);
                spawnParticles(runBtn);
            }
        } else {
            feedback.className = 'feedback error';
            feedback.innerHTML = '❌ <strong>Belum tepat.</strong> ' + getRegexHint(currentVariation);
            feedback.style.display = 'block';
        }
    }, 400);
}

function analyzeError(errorMsg) {
    if (errorMsg.includes('Unexpected token')) {
        if (errorMsg.includes('}')) return '⚠️ <strong>Syntax Error:</strong> Kurung kurawal } tidak seimbang.';
        if (errorMsg.includes(')')) return '⚠️ <strong>Syntax Error:</strong> Kurung ) tidak seimbang.';
        return `⚠️ <strong>Syntax Error:</strong> ${errorMsg}`;
    }
    if (errorMsg.includes('is not defined')) {
        const varName = errorMsg.match(/(\w+) is not defined/)?.[1];
        return `⚠️ <strong>Variabel "${varName}" belum dideklarasikan.</strong> Gunakan variabel dengan benar.`;
    }
    return `⚠️ <strong>Error:</strong> ${errorMsg}`;
}

function getRegexHint(variation) {
    const regex = variation.regexValidator.toString();
    if (regex.includes('print\\s*\\(')) return '💡 Hint: Gunakan print()';
    if (regex.includes('def\\s+\\w+')) return '💡 Hint: Deklarasikan fungsi dengan def nama():';
    if (regex.includes('for .* in .*')) return '💡 Hint: Gunakan for item in sequence:';
    if (regex.includes('if .*:')) return '💡 Hint: Gunakan if kondisi:';
    if (regex.includes('class ')) return '💡 Hint: Deklarasikan class dengan class Nama:';
    if (regex.includes('import ')) return '💡 Hint: Jangan lupa import module yang diperlukan';
    return '💡 Hint: Cek kembali target yang diminta pada deskripsi tantangan.';
}

function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

function spawnParticles(element) {
    const rect = element.getBoundingClientRect();
    for (let i = 0; i < 15; i++) {
        const particle = document.createElement('div');
        particle.style.cssText = `position: fixed; left: ${rect.left + rect.width/2}px; top: ${rect.top + rect.height/2}px; width: 5px; height: 5px; border-radius: 50%; background: ${['#fbbf24', '#3b82f6', '#10b981'][i % 3]}; pointer-events: none; z-index: 200; animation: pop 0.6s ease-out forwards;`;
        const angle = (i / 15) * Math.PI * 2, distance = 30 + Math.random() * 40;
        particle.style.setProperty('--dx', `${Math.cos(angle) * distance}px`);
        particle.style.setProperty('--dy', `${Math.sin(angle) * distance}px`);
        document.body.appendChild(particle);
        setTimeout(() => particle.remove(), 600);
    }
}

function renderNotes() {
    dom.notesGrid.innerHTML = '';
    const entries = Object.entries(appState.dayNotes).filter(([_, note]) => note.trim().length > 0).sort((a, b) => b[0].localeCompare(a[0]));
    if (entries.length === 0) {
        dom.notesGrid.innerHTML = '<p style="color: var(--text-muted); grid-column: 1/-1; text-align: center; padding: 2rem;">Belum ada catatan.</p>';
        return;
    }
    entries.forEach(([dayId, note]) => {
        const [month, day] = dayId.split('-');
        const dayData = scheduleData.find(d => d.id === dayId);
        const card = document.createElement('div');
        card.className = 'note-card';
        card.innerHTML = `<div class="note-header"><span>📅 Bulan ${month} Hari ${day}</span><span style="color: var(--text-muted);">${dayData?.date || ''}</span></div><div class="note-body">${escapeHtml(note)}</div>`;
        dom.notesGrid.appendChild(card);
    });
}

function renderMusicWidget() {
    const isExpanded = appState.isMusicExpanded;
    dom.musicWidget.innerHTML = isExpanded ? `
        <div class="music-expanded">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
                <span style="color: var(--text-main); font-weight: 600;">🎵 Fokus Belajar</span>
                <button id="minMusicBtn" style="background: transparent; border: none; color: var(--text-muted); cursor: pointer; font-size: 1.2rem;">−</button>
            </div>
            <div class="channel-row">
                ${Object.entries(musicChannels).map(([key, val]) => `<button class="channel-btn ${appState.currentChannel === key ? 'active' : ''}" data-channel="${key}">${val.label}</button>`).join('')}
            </div>
            <iframe class="yt-frame" src="https://www.youtube.com/embed/${musicChannels[appState.currentChannel].id}?autoplay=0&mute=0&controls=1" title="Music Player" frameborder="0" allowfullscreen loading="lazy"></iframe>
        </div>
    ` : `<div class="music-minimized" id="expMusicBtn">🎧</div>`;
    
    if (isExpanded) {
        document.getElementById('minMusicBtn').addEventListener('click', () => { appState.isMusicExpanded = false; renderMusicWidget(); });
        document.querySelectorAll('.channel-btn').forEach(btn => btn.addEventListener('click', () => { appState.currentChannel = btn.dataset.channel; renderMusicWidget(); }));
    } else {
        document.getElementById('expMusicBtn').addEventListener('click', () => { appState.isMusicExpanded = true; renderMusicWidget(); });
    }
}

function saveStateToStorage() {
    try {
        localStorage.setItem('pythonMasteryConsole', JSON.stringify({
            completedDays: appState.completedDays,
            dayNotes: appState.dayNotes,
            dayVariationIndex: appState.dayVariationIndex,
            dayAttempts: appState.dayAttempts,
            currentChannel: appState.currentChannel,
            theme: appState.theme
        }));
    } catch (error) {
        console.warn('Gagal simpan:', error);
    }
}

function loadStateFromStorage() {
    try {
        const saved = localStorage.getItem('pythonMasteryConsole');
        if (saved) {
            const parsed = JSON.parse(saved);
            appState.completedDays = parsed.completedDays || {};
            appState.dayNotes = parsed.dayNotes || {};
            appState.dayVariationIndex = parsed.dayVariationIndex || {};
            appState.dayAttempts = parsed.dayAttempts || {};
            appState.currentChannel = parsed.currentChannel || 'lofi';
            appState.theme = parsed.theme || 'dark';
            document.documentElement.setAttribute('data-theme', appState.theme);
        }
    } catch (error) {
        console.warn('Gagal load:', error);
    }
}

// Initialize Application
document.addEventListener('DOMContentLoaded', initApp);
window.addEventListener('resize', () => {
    if (appState.currentView === 'dashboard') renderCharts();
});