
    // ══════════════════════════════════════════════
    //  CONFIG & STATE
    // ══════════════════════════════════════════════
    const API = '';  // Same-origin — served by express
    let token = localStorage.getItem('crp_token');
    let currentUser = JSON.parse(localStorage.getItem('crp_user') || 'null');
    let currentPage = 'dashboard';
    let appState = {};

    // ══════════════════════════════════════════════
    //  API HELPER
    // ══════════════════════════════════════════════
    async function api(method, path, body = null) {
      const opts = {
        method,
        headers: { 'Content-Type': 'application/json' },
      };
      if (token) opts.headers['Authorization'] = `Bearer ${token}`;
      if (body) opts.body = JSON.stringify(body);
      try {
        const res = await fetch(API + path, opts);
        const data = await res.json();
        return { ok: res.ok, status: res.status, data };
      } catch (e) {
        return { ok: false, data: { message: 'Network error. Is the server running?' } };
      }
    }

    // ══════════════════════════════════════════════
    //  TOAST
    // ══════════════════════════════════════════════
    function toast(msg, type = 'info') {
      const icons = { success: '✅', error: '❌', info: 'ℹ️', warning: '⚠️' };
      const el = document.createElement('div');
      el.className = `toast ${type}`;
      el.innerHTML = `<span>${icons[type] || 'ℹ️'}</span><span>${msg}</span>`;
      document.getElementById('toast-container').appendChild(el);
      setTimeout(() => el.remove(), 4000);
    }

    // ══════════════════════════════════════════════
    //  AUTH
    // ══════════════════════════════════════════════
    function switchAuthTab(tab) {
      document.querySelectorAll('.auth-tab button').forEach((b, i) => b.classList.toggle('active',
        (tab === 'login' && i === 0) || (tab === 'register' && i === 1)));
      document.getElementById('login-form').classList.toggle('hidden', tab !== 'login');
      document.getElementById('register-form').classList.toggle('hidden', tab !== 'register');
    }

    async function handleLogin() {
      const email = document.getElementById('login-email').value.trim();
      const password = document.getElementById('login-password').value;
      const alertEl = document.getElementById('login-alert');
      const btnText = document.getElementById('login-btn-text');

      if (!email || !password) { alertEl.innerHTML = '<div class="alert alert-error">Please fill in all fields.</div>'; return; }
      btnText.innerHTML = '<span class="spinner"></span> Signing in...';

      const { ok, data } = await api('POST', '/api/auth/login', { email, password });
      btnText.textContent = 'Sign In';

      if (!ok) { alertEl.innerHTML = `<div class="alert alert-error">${data.message}</div>`; return; }

      token = data.token;
      currentUser = data.user;
      localStorage.setItem('crp_token', token);
      localStorage.setItem('crp_user', JSON.stringify(currentUser));
      initApp();
    }

    async function handleRegister() {
      const alertEl = document.getElementById('register-alert');
      const body = {
        full_name: document.getElementById('reg-name').value.trim(),
        email: document.getElementById('reg-email').value.trim(),
        password: document.getElementById('reg-password').value,
        phone: document.getElementById('reg-phone').value.trim(),
        dob: document.getElementById('reg-dob').value,
        gender: document.getElementById('reg-gender').value,
      };
      if (Object.values(body).some(v => !v)) { alertEl.innerHTML = '<div class="alert alert-error">All fields are required.</div>'; return; }

      const { ok, data } = await api('POST', '/api/auth/register', body);
      if (!ok) { alertEl.innerHTML = `<div class="alert alert-error">${data.message}</div>`; return; }

      token = data.token;
      currentUser = data.user;
      localStorage.setItem('crp_token', token);
      localStorage.setItem('crp_user', JSON.stringify(currentUser));
      toast('Account created successfully! Welcome 🎉', 'success');
      initApp();
    }

    function logout() {
      localStorage.removeItem('crp_token');
      localStorage.removeItem('crp_user');
      token = null; currentUser = null;
      document.getElementById('app').classList.add('hidden');
      document.getElementById('auth-container').classList.remove('hidden');
    }

    // ══════════════════════════════════════════════
    //  NAVIGATION CONFIG
    // ══════════════════════════════════════════════
    const studentNav = [
      {
        section: 'Main', items: [
          { id: 'dashboard', icon: '📊', label: 'Dashboard' },
          { id: 'profile', icon: '👤', label: 'My Profile' },
          { id: 'programs', icon: '🎓', label: 'Programs & Courses' },
        ]
      },
      {
        section: 'Registration', items: [
          { id: 'enrollment', icon: '📋', label: 'Course Enrollment' },
          { id: 'my-courses', icon: '📚', label: 'My Courses' },
        ]
      },
      {
        section: 'Fees', items: [
          { id: 'fee-payment', icon: '💳', label: 'Pay Fees' },
          { id: 'receipts', icon: '🧾', label: 'Payment History' },
        ]
      },
      {
        section: 'Support', items: [
          { id: 'counselling', icon: '🗓️', label: 'Counselling' },
          { id: 'notifications', icon: '🔔', label: 'Notifications' },
        ]
      },
    ];

    const adminNav = [
      {
        section: 'Admin', items: [
          { id: 'dashboard', icon: '📊', label: 'Dashboard' },
          { id: 'admin-students', icon: '👥', label: 'All Students' },
          { id: 'admin-payments', icon: '💰', label: 'All Payments' },
          { id: 'programs', icon: '🎓', label: 'Programs' },
          { id: 'announcements', icon: '📢', label: 'Announcements' },
        ]
      },
    ];

    function buildNav() {
      const nav = currentUser?.role === 'admin' ? adminNav : studentNav;
      const html = nav.map(section => `
    <div class="nav-section">
      <div class="nav-section-label">${section.section}</div>
      ${section.items.map(item => `
        <div class="nav-item" id="nav-${item.id}" onclick="showPage('${item.id}')">
          <span class="nav-icon">${item.icon}</span>
          <span>${item.label}</span>
        </div>
      `).join('')}
    </div>
  `).join('');
      document.getElementById('sidebar-nav').innerHTML = html;
    }

    function setActiveNav(pageId) {
      document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
      const el = document.getElementById(`nav-${pageId}`);
      if (el) el.classList.add('active');
    }

    // ══════════════════════════════════════════════
    //  APP INIT
    // ══════════════════════════════════════════════
    function initApp() {
      document.getElementById('auth-container').classList.add('hidden');
      document.getElementById('app').classList.remove('hidden');
      document.getElementById('user-name-display').textContent = currentUser?.full_name || currentUser?.email || 'User';
      document.getElementById('user-role-display').textContent = currentUser?.role || 'student';
      document.getElementById('user-avatar').textContent = (currentUser?.full_name || 'U')[0].toUpperCase();
      applyTheme();
      buildNav();
      showPage('dashboard');
      startSSE();
    }

    // ══════════════════════════════════════════════
    //  PAGE ROUTER
    // ══════════════════════════════════════════════
    async function showPage(pageId) {
      currentPage = pageId;
      setActiveNav(pageId);
      const titles = {
        dashboard: 'Dashboard', profile: 'My Profile', programs: 'Programs & Courses',
        enrollment: 'Course Enrollment', 'my-courses': 'My Courses',
        'fee-payment': 'Fee Payment', receipts: 'Payment History',
        counselling: 'Counselling Sessions', notifications: 'Notifications',
        'admin-students': 'All Students', 'admin-payments': 'All Payments',
        announcements: 'Announcements',
      };
      document.getElementById('page-title').textContent = titles[pageId] || pageId;

      const area = document.getElementById('content-area');
      area.innerHTML = '<div class="page-loading"><div class="spinner dark"></div></div>';

      const pages = {
        dashboard: renderDashboard,
        profile: renderProfile,
        programs: renderPrograms,
        enrollment: renderEnrollment,
        'my-courses': renderMyCourses,
        'fee-payment': renderFeePayment,
        receipts: renderReceipts,
        counselling: renderCounselling,
        notifications: renderNotifications,
        'admin-students': renderAdminStudents,
        'admin-payments': renderAdminPayments,
        announcements: renderAnnouncements,
      };

      if (pages[pageId]) {
        await pages[pageId](area);
      } else {
        area.innerHTML = '<div class="empty-state"><div class="empty-icon">🚧</div><div class="empty-title">Page coming soon</div></div>';
      }
    }

    // ══════════════════════════════════════════════
    //  DASHBOARD
    // ══════════════════════════════════════════════
    async function renderDashboard(area) {
      if (currentUser?.role === 'admin') {
        area.innerHTML = skeletonStats(4) + skeletonTable(3,4);
        const { ok, data } = await api('GET', '/api/admin/dashboard');
        if (!ok) { area.innerHTML = err(data.message); return; }
        const s = data.stats;
        area.innerHTML = `
      <div class="stat-cards">
        ${statCard('👥', 'Total Students', s.total_students, 'blue')}
        ${statCard('📋', 'Active Enrollments', s.total_enrollments, 'green')}
        ${statCard('💰', 'Total Revenue', '₹' + Number(s.total_revenue || 0).toLocaleString('en-IN'), 'purple')}
        ${statCard('🗓️', 'Pending Sessions', s.pending_sessions, 'orange')}
      </div>
      <div class="grid-2" style="margin-top:20px">
        <div class="card"><div class="card-header"><div class="card-title">📈 Revenue Trend</div></div><div class="card-body" style="height:200px"><canvas id="revenue-chart"></canvas></div></div>
        <div class="card"><div class="card-header"><div class="card-title">🎓 Enrollments by Program</div></div><div class="card-body" style="height:200px"><canvas id="program-pie"></canvas></div></div>
      </div>
      <div class="grid-2" style="margin-top:20px">
        <div class="card">
          <div class="card-header"><div class="card-title">Recent Enrollments</div></div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Student</th><th>Program</th><th>Branch</th><th>Date</th></tr></thead>
              <tbody>
                ${(data.recent_enrollments || []).map(r => `
                  <tr>
                    <td><div class="fw-600">${r.full_name}</div><div class="text-sm text-muted">${r.student_id}</div></td>
                    <td>${r.program_name}</td>
                    <td>${r.branch_name}</td>
                    <td class="text-sm">${new Date(r.created_at).toLocaleDateString()}</td>
                  </tr>`).join('') || '<tr><td colspan="4" class="text-center text-muted">No enrollments yet</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
        <div class="card">
          <div class="card-header"><div class="card-title">Program Seat Status</div></div>
          <div class="card-body">
            ${(data.program_stats || []).map(p => {
          const pct = Math.round((p.enrolled_count / p.total_seats) * 100);
          return `<div class="mb-16">
                <div class="flex justify-between text-sm mb-8">
                  <span class="fw-600">${p.program_name}</span>
                  <span class="text-muted">${p.enrolled_count}/${p.total_seats}</span>
                </div>
                <div class="seats-bar">
                  <div class="seats-fill ${pct > 90 ? 'critical' : pct > 70 ? 'low' : ''}" style="width:${pct}%"></div>
                </div>
              </div>`;
        }).join('')}
          </div>
        </div>
      </div>
    `;
        // ── Activity Logs (now wired to UI) ──────────────────────────
        const logsRes = await api('GET', '/api/admin/activity-logs?limit=20');
        const logs = logsRes.data?.data || [];
        const logsHtml = logs.length ? logs.map(l => `
          <tr>
            <td class="text-sm">${new Date(l.created_at).toLocaleString()}</td>
            <td><span class="badge badge-blue">${l.action}</span></td>
            <td class="text-sm">${l.module}</td>
            <td class="text-sm text-muted">${l.user_email || 'system'}</td>
          </tr>`).join('') : '<tr><td colspan="4" class="text-center text-muted">No activity yet</td></tr>';
        area.innerHTML += `
        <div class="card mt-20">
          <div class="card-header">
            <div class="card-title">🕐 Recent Activity Logs</div>
            <span class="badge badge-blue">${logs.length}</span>
          </div>
          <div class="table-wrap">
            <table><thead><tr><th>Time</th><th>Action</th><th>Module</th><th>User</th></tr></thead>
            <tbody>${logsHtml}</tbody></table>
          </div>
        </div>`;

        // ── Pending Document Verification (now wired to UI) ───────────
        const docsRes = await api('GET', '/api/admin/documents/pending');
        const pendingDocs = docsRes.data?.data || [];
        const docsHtml = pendingDocs.length ? pendingDocs.map(d => `
          <tr>
            <td><div class="fw-600">${d.full_name}</div><div class="text-sm text-muted">${d.student_id}</div></td>
            <td class="text-sm">${(d.document_type||'').replace(/_/g,' ')}</td>
            <td><a href="${d.file_url}" target="_blank" class="text-sm" style="color:#4f46e5">${d.file_name}</a></td>
            <td class="text-sm">${new Date(d.uploaded_at).toLocaleDateString()}</td>
            <td>
              <button class="btn btn-sm" style="background:#d1fae5;color:#065f46;margin-right:4px" onclick="verifyDoc(${d.id},'approved')">✓ Approve</button>
              <button class="btn btn-sm" style="background:#fee2e2;color:#991b1b" onclick="verifyDoc(${d.id},'rejected')">✕ Reject</button>
            </td>
          </tr>`).join('') : '<tr><td colspan="5" class="text-center text-muted">No pending documents — all clear!</td></tr>';
        area.innerHTML += `
        <div class="card mt-20">
          <div class="card-header">
            <div class="card-title">📄 Pending Document Verification</div>
            <span class="badge ${pendingDocs.length > 0 ? 'badge-yellow' : 'badge-green'}">${pendingDocs.length} pending</span>
          </div>
          <div class="table-wrap">
            <table><thead><tr><th>Student</th><th>Type</th><th>File</th><th>Uploaded</th><th>Actions</th></tr></thead>
            <tbody>${docsHtml}</tbody></table>
          </div>
        </div>`;

        renderAdminCharts(s, data.program_stats);
        loadTicker();
      } else {
        const [profRes, enrollRes, notifRes, compRes] = await Promise.all([
          api('GET', '/api/students/profile'),
          api('GET', '/api/enrollment/status'),
          api('GET', '/api/students/notifications'),
          api('GET', '/api/students/profile-completion'),
        ]);
        const profile = profRes.data?.data || {};
        const enrollments = enrollRes.data?.data || [];
        const unread = (notifRes.data?.data || []).filter(n => !n.is_read).length;
        // Use real completion data from dedicated endpoint
        const compData = compRes.data?.data || {};
        const comp = compData.percentage ?? profile.profile_completion ?? 0;
        const compMissing = compData.missing || [];

        if (unread > 0) document.getElementById('notif-dot').style.display = 'block';

        const r = 45, circ = 2 * Math.PI * r;

        area.innerHTML = `
      <div class="stat-cards">
        ${statCard('👤', 'Profile', comp + '% complete', 'blue')}
        ${statCard('📋', 'Enrollments', enrollments.length, 'green')}
        ${statCard('📚', 'Courses', enrollments.reduce((s, e) => s + (e.courses_registered || 0), 0), 'purple')}
        ${statCard('🔔', 'Unread Alerts', unread, 'orange')}
      </div>
      <div class="grid-2">
        <div class="card">
          <div class="card-header"><div class="card-title">👋 Welcome, ${profile.full_name || 'Student'}!</div></div>
          <div class="card-body">
            <div style="display:flex;gap:20px;align-items:center">
              <div class="progress-wrap">
                <svg width="100" height="100" class="progress-ring">
                  <circle class="progress-ring-bg" cx="50" cy="50" r="${r}"/>
                  <circle class="progress-ring-fill" cx="50" cy="50" r="${r}"
                    stroke-dashoffset="${circ - (comp / 100) * circ}"/>
                  <text x="50" y="48" text-anchor="middle" class="progress-pct">${comp}%</text>
                  <text x="50" y="62" text-anchor="middle" class="progress-label">Profile</text>
                </svg>
              </div>
              <div style="flex:1">
                <p class="text-sm text-muted mb-16">Complete your profile to proceed with enrollment.</p>
                ${profile.student_id ? `<p class="text-sm"><span class="text-muted">Student ID:</span> <strong>${profile.student_id}</strong></p>` : ''}
                ${profile.enrollment_id ? `<p class="text-sm mt-8"><span class="text-muted">Enrollment:</span> <strong>${profile.enrollment_id}</strong></p>` : ''}
                ${profile.program_name ? `<p class="text-sm mt-8"><span class="text-muted">Program:</span> <strong>${profile.program_name} – ${profile.branch_name || ''}</strong></p>` : ''}
                <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:16px">
                  ${comp < 80 ? `<button class="btn btn-primary btn-sm" onclick="showPage(\'profile\')">Complete Profile</button>` : ''}
                  ${!profile.enrollment_id ? `<button class="btn btn-outline btn-sm" onclick="showPage('enrollment')">Enroll Now</button>` : ''}
                  ${profile.enrollment_id ? `<button class="btn btn-outline btn-sm" onclick="showPage('fee-payment')">Pay Fees 💳</button>` : ''}
                </div>
              </div>
            </div>
          </div>
        </div>
        <div class="card">
          <div class="card-header"><div class="card-title">My Enrollments</div></div>
          <div class="card-body">
            ${enrollments.length ? enrollments.map(e => `
              <div class="card" style="margin-bottom:10px;box-shadow:none;border:1px solid var(--gray-200)">
                <div class="card-body" style="padding:14px">
                  <div class="fw-600">${e.program_name}</div>
                  <div class="text-sm text-muted">${e.branch_name} • ${e.academic_year}</div>
                  <div class="text-sm mt-8">
                    <span class="badge badge-green">${e.status}</span>
                    <span class="text-muted" style="margin-left:8px">${e.courses_registered || 0} courses</span>
                  </div>
                </div>
              </div>`).join('') : `
              <div class="empty-state" style="padding:24px">
                <div class="empty-icon">📋</div>
                <div class="empty-title">No enrollments yet</div>
                <div class="empty-desc">Go to "Course Enrollment" to get started.</div>
                <button class="btn btn-primary btn-sm" style="margin-top:12px" onclick="showPage('enrollment')">Enroll Now</button>
              </div>`}
          </div>
        </div>
      </div>
    `;
      }
    }

    function statCard(icon, label, value, color) {
      return `
    <div class="stat-card">
      <div class="stat-icon ${color}">${icon}</div>
      <div>
        <div class="stat-value">${value}</div>
        <div class="stat-label">${label}</div>
      </div>
    </div>`;
    }

    function err(msg) {
      return `<div class="alert alert-error">${msg || 'Something went wrong'}</div>`;
    }

    // ══════════════════════════════════════════════
    //  PROFILE
    // ══════════════════════════════════════════════
    async function renderProfile(area) {
      area.innerHTML = '<div class="page-loading"><div class="spinner dark"></div></div>';

      const [profRes, compRes, histRes] = await Promise.all([
        api('GET', '/api/students/profile'),
        api('GET', '/api/students/profile-completion'),
        api('GET', '/api/enrollment/history'),
      ]);
      const p = profRes.ok ? (profRes.data.data || {}) : {};
      const comp = compRes.ok ? (compRes.data.data || {}) : { percentage: p.profile_completion || 0, missing: [] };
      const hist = histRes.ok ? (histRes.data.data || {}) : {};
      const enrollments = hist.enrollments || [];
      const payments    = hist.payments    || [];
      const documents   = hist.documents   || [];
      const summary     = hist.summary     || {};

      // ── Avatar ──
      const initials = (p.full_name || 'S').split(' ').map(w => w[0]).join('').substring(0,2).toUpperCase();
      const avatarColors = ['#4f46e5','#10b981','#f59e0b','#ef4444','#3b82f6','#8b5cf6','#ec4899'];
      const avatarBg = avatarColors[(p.full_name||'').charCodeAt(0) % avatarColors.length];
      const avatarHtml = p.photo_url
        ? `<img src="${p.photo_url}" style="width:90px;height:90px;border-radius:50%;object-fit:cover;border:3px solid #fff;box-shadow:0 2px 12px rgba(0,0,0,.15)"/>`
        : `<div style="width:90px;height:90px;border-radius:50%;background:${avatarBg};display:flex;align-items:center;justify-content:center;font-size:2rem;font-weight:800;color:#fff;border:3px solid #fff;box-shadow:0 2px 12px rgba(0,0,0,.15)">${initials}</div>`;

      // ── History Timeline ──
      const timelineHtml = enrollments.length ? enrollments.map(enr => {
        const semKeys = Object.keys(enr.semester_courses || {}).sort();
        const semsHtml = semKeys.map(sem => {
          const courses = enr.semester_courses[sem] || [];
          const coreC   = courses.filter(c => !c.is_bonus);
          const bonusC  = courses.filter(c => c.is_bonus);
          return `<div style="margin-left:16px;margin-top:10px;padding:10px;background:var(--gray-50);border-radius:8px;border-left:3px solid #4f46e5">
            <div class="fw-600 text-sm" style="color:#4f46e5">Semester ${sem}</div>
            ${coreC.map(c => `<div class="text-sm" style="margin:4px 0">📘 ${c.course_code} — ${c.course_name} <span class="text-muted">(${c.credits} cr)</span></div>`).join('')}
            ${bonusC.map(c => `<div class="text-sm" style="margin:4px 0">⭐ ${c.course_code} — ${c.course_name} <span class="badge badge-yellow" style="font-size:.65rem">Bonus</span></div>`).join('')}
          </div>`;
        }).join('');
        return `
        <div style="border-left:2px solid var(--gray-200);padding-left:16px;margin-bottom:20px;position:relative">
          <div style="position:absolute;left:-8px;top:0;width:14px;height:14px;border-radius:50%;background:#4f46e5"></div>
          <div class="fw-600">${enr.program_name} — ${enr.branch_name}</div>
          <div class="text-sm text-muted">${enr.enrollment_id} &bull; ${enr.academic_year} &bull; Sem ${enr.current_semester||1}/${enr.total_semesters}</div>
          ${enr.cgpa ? `<span class="badge badge-${enr.cgpa>=8?'green':'blue'}" style="margin-top:4px">CGPA: ${enr.cgpa}</span>` : ''}
          ${enr.cgpa>=8 ? '<span class="badge badge-yellow" style="margin-left:6px">🌟 Bonus Eligible</span>' : ''}
          ${semsHtml}
        </div>`;
      }).join('') : `<div class="empty-state" style="padding:20px"><div class="empty-icon">📋</div><div class="empty-title">No enrollments yet</div><button class="btn btn-primary btn-sm" onclick="showPage('enrollment')">Enroll Now</button></div>`;

      // ── Documents Status ──
      const docIcons = { approved:'✅', pending:'⏳', rejected:'❌' };
      const docsHtml = documents.length ? documents.map(d =>
        `<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid var(--gray-100)">
          <span class="text-sm">${(d.document_type||'').replace(/_/g,' ')}</span>
          <span class="badge badge-${d.status==='approved'?'green':d.status==='rejected'?'red':'yellow'}">${docIcons[d.status]||'⏳'} ${d.status}</span>
        </div>`).join('')
        : '<div class="text-sm text-muted">No documents uploaded yet. <a href="#" onclick="showPage(\"documents\")">Upload now →</a></div>';

      // ── Payments ──
      const paymentsHtml = payments.length ? payments.slice(0,5).map(pay =>
        `<tr><td class="text-sm">${pay.receipt_number||pay.payment_id}</td><td>₹${Number(pay.amount).toLocaleString('en-IN')}</td><td><span class="badge badge-${pay.payment_status==='completed'?'green':'yellow'}">${pay.payment_status}</span></td><td class="text-sm text-muted">${new Date(pay.payment_date).toLocaleDateString()}</td></tr>`
      ).join('') : '<tr><td colspan="4" class="text-center text-muted">No payments yet</td></tr>';

      area.innerHTML = `
      <div style="display:grid;grid-template-columns:260px 1fr;gap:20px;align-items:start">

        <!-- LEFT: Avatar Card -->
        <div>
          <div class="card">
            <div class="card-body" style="text-align:center;padding:24px 16px">
              ${avatarHtml}
              <div style="margin-top:12px;font-size:1.1rem;font-weight:700">${p.full_name||'Student'}</div>
              <div class="text-sm text-muted">${p.student_id||'ID Pending'}</div>
              <div class="text-sm" style="margin-top:4px">${p.program_name||'Not Enrolled'}</div>
              <span class="badge ${p.category==='ST'||p.category==='SC'?'badge-green':p.category==='OBC'?'badge-blue':'badge-yellow'}" style="margin-top:8px">${p.category||'General'}</span>
              <div style="margin-top:16px">
                <div style="display:flex;justify-content:space-between;font-size:.8rem;margin-bottom:4px"><span>Profile</span><span class="fw-600">${comp.percentage||0}%</span></div>
                <div class="seats-bar"><div class="seats-fill ${(comp.percentage||0)<50?'critical':(comp.percentage||0)<80?'low':''}" style="width:${comp.percentage||0}%"></div></div>
              </div>
              ${(comp.missing||[]).length ? `<div class="text-sm text-muted" style="margin-top:8px;text-align:left">Missing: ${comp.missing.slice(0,3).join(', ')}${comp.missing.length>3?'…':''}</div>` : ''}
              <button class="btn btn-outline btn-sm btn-full" style="margin-top:12px" onclick="showStudentIDCard()">🪪 View ID Card</button>
            </div>
          </div>
          <div class="card mt-16">
            <div class="card-header"><div class="card-title">📊 Summary</div></div>
            <div class="card-body">
              <div class="text-sm" style="line-height:2.2">
                <div>💳 Total Paid: <strong>₹${Number(summary.total_paid||0).toLocaleString('en-IN')}</strong></div>
                <div>📋 Enrollments: <strong>${summary.total_enrollments||0}</strong></div>
                <div>✅ Docs Approved: <strong>${summary.docs_approved||0}</strong></div>
                <div>⏳ Docs Pending: <strong>${summary.docs_pending||0}</strong></div>
              </div>
            </div>
          </div>
        </div>

        <!-- RIGHT: Tabs -->
        <div>
          <div style="display:flex;gap:0;border-bottom:2px solid var(--gray-200);margin-bottom:20px">
            ${['profile-tab-info','profile-tab-history','profile-tab-docs','profile-tab-payments'].map((id,i)=>{
              const labels=['✏️ Edit Profile','📅 Academic History','📄 Documents','💳 Payments'];
              return `<button id="${id}" onclick="switchProfileTab('${id}')" style="padding:10px 18px;background:none;border:none;border-bottom:${i===0?'2px solid #4f46e5':'none'};color:${i===0?'#4f46e5':'inherit'};font-weight:${i===0?'700':'400'};cursor:pointer;font-size:.88rem">${labels[i]}</button>`;
            }).join('')}
          </div>

          <div id="ptab-info">
            <div class="card"><div class="card-header"><div class="card-title">Personal Information</div></div><div class="card-body">
              <div id="profile-alert"></div>
              <div class="form-section"><div class="form-section-title">Basic Details</div><div class="form-grid">
                ${fld('Full Name','text','pf-name',p.full_name)}
                ${fld('Phone','tel','pf-phone',p.phone)}
                ${fld('Alternate Phone','tel','pf-alt-phone',p.alternate_phone)}
                ${fld('Date of Birth','date','pf-dob',p.dob?.substring(0,10))}
                ${sel('Gender','pf-gender',['Male','Female','Other'],p.gender)}
                ${sel('Blood Group','pf-blood',['A+','A-','B+','B-','O+','O-','AB+','AB-'],p.blood_group)}
                ${sel('Category','pf-category',['General','OBC','SC','ST','EWS'],p.category)}
                ${fld('Aadhaar Number','text','pf-aadhaar',p.aadhaar_number,'12-digit number')}
              </div></div>
              <div class="form-section"><div class="form-section-title">Address</div><div class="form-grid">
                ${fld('Address Line 1','text','pf-addr1',p.address_line1)}
                ${fld('Address Line 2','text','pf-addr2',p.address_line2)}
                ${fld('City','text','pf-city',p.city)}
                ${fld('State','text','pf-state',p.state)}
                ${fld('PIN Code','text','pf-pin',p.pincode)}
              </div></div>
              <div class="form-section"><div class="form-section-title">Guardian Information</div><div class="form-grid">
                ${fld('Guardian Name','text','pf-gname',p.guardian_name)}
                ${fld('Relation','text','pf-grel',p.guardian_relation,'Father/Mother/etc.')}
                ${fld('Guardian Phone','tel','pf-gphone',p.guardian_phone)}
                ${fld('Guardian Email','email','pf-gemail',p.guardian_email)}
                ${fld('Occupation','text','pf-gocc',p.guardian_occupation)}
                ${fld('Annual Income (₹)','number','pf-income',p.annual_income)}
              </div></div>
              <button class="btn btn-primary" onclick="saveProfile()">💾 Save Profile</button>
            </div></div>
          </div>

          <div id="ptab-history" class="hidden">
            <div class="card"><div class="card-header"><div class="card-title">📅 Academic History</div></div>
              <div class="card-body">${timelineHtml}</div>
            </div>
          </div>

          <div id="ptab-docs" class="hidden">
            <div class="card"><div class="card-header"><div class="card-title">📄 My Documents</div></div>
              <div class="card-body">${docsHtml}</div>
            </div>
          </div>

          <div id="ptab-payments" class="hidden">
            <div class="card"><div class="card-header"><div class="card-title">💳 Payment History</div></div>
              <div class="table-wrap"><table><thead><tr><th>Receipt</th><th>Amount</th><th>Status</th><th>Date</th></tr></thead><tbody>${paymentsHtml}</tbody></table></div>
            </div>
          </div>
        </div>
      </div>
    `;
    }

    function switchProfileTab(activeId) {
      const map = { 'profile-tab-info':'ptab-info','profile-tab-history':'ptab-history','profile-tab-docs':'ptab-docs','profile-tab-payments':'ptab-payments' };
      Object.entries(map).forEach(([btnId, divId]) => {
        const btn = document.getElementById(btnId);
        const div = document.getElementById(divId);
        const active = btnId === activeId;
        if (btn) { btn.style.borderBottom = active ? '2px solid #4f46e5' : 'none'; btn.style.color = active ? '#4f46e5' : ''; btn.style.fontWeight = active ? '700' : '400'; }
        if (div) div.classList.toggle('hidden', !active);
      });
    }

    function fld(label, type, id, val = '', placeholder = '') {
      return `<div class="form-group">
    <label>${label}</label>
    <input type="${type}" id="${id}" value="${val || ''}" placeholder="${placeholder}"/>
  </div>`;
    }
    function sel(label, id, opts, val = '') {
      return `<div class="form-group">
    <label>${label}</label>
    <select id="${id}">
      <option value="">Select</option>
      ${opts.map(o => `<option ${o === val ? 'selected' : ''}>${o}</option>`).join('')}
    </select>
  </div>`;
    }

    async function saveProfile() {
      const body = {
        full_name: v('pf-name'), phone: v('pf-phone'), alternate_phone: v('pf-alt-phone'),
        dob: v('pf-dob'), gender: v('pf-gender'), blood_group: v('pf-blood'),
        category: v('pf-category'), aadhaar_number: v('pf-aadhaar'),
        address_line1: v('pf-addr1'), address_line2: v('pf-addr2'),
        city: v('pf-city'), state: v('pf-state'), pincode: v('pf-pin'),
        guardian_name: v('pf-gname'), guardian_relation: v('pf-grel'),
        guardian_phone: v('pf-gphone'), guardian_email: v('pf-gemail'),
        guardian_occupation: v('pf-gocc'), annual_income: v('pf-income'),
      };
      const { ok, data } = await api('PUT', '/api/students/profile', body);
      const alertEl = document.getElementById('profile-alert');
      if (ok) { alertEl.innerHTML = '<div class="alert alert-success">✅ Profile saved successfully!</div>'; toast('Profile updated!', 'success'); }
      else { alertEl.innerHTML = `<div class="alert alert-error">${data.message}</div>`; }
    }

    function v(id) { const el = document.getElementById(id); return el ? el.value.trim() : ''; }

    // ══════════════════════════════════════════════
    //  PROGRAMS
    // ══════════════════════════════════════════════
    async function renderPrograms(area) {
      const { ok, data } = await api('GET', '/api/programs');
      if (!ok) { area.innerHTML = err(data.message); return; }
      const programs = data.data || [];

      area.innerHTML = `
    <div class="alert alert-info">Browse all available programs. Click a program to view branches, courses, and fees.</div>
    <div class="programs-grid">
      ${programs.map(p => {
        const enrolled = p.total_seats - p.available_seats;
        const pct = Math.round((enrolled / p.total_seats) * 100);
        return `
        <div class="program-card" onclick="showProgramDetail(${p.id})">
          <div class="program-card-header">
            <div style="display:flex;justify-content:space-between;align-items:flex-start">
              <div class="program-card-title">${p.program_name}</div>
              <span class="program-card-badge">${p.degree_type}</span>
            </div>
            <div class="text-sm" style="opacity:.85;margin-top:6px">${p.program_code}</div>
          </div>
          <div class="program-card-body">
            <div class="program-meta">
              <span class="program-meta-item">⏱️ ${p.duration_years} Years</span>
              <span class="program-meta-item">📅 ${p.total_semesters} Semesters</span>
              <span class="program-meta-item">🏛️ ${p.branch_count || 0} Branches</span>
            </div>
            <div style="display:flex;justify-content:space-between;font-size:.8rem;margin-top:8px">
              <span class="text-muted">Seats: ${p.available_seats}/${p.total_seats} available</span>
              <span class="fw-600" style="color:${pct > 90 ? 'var(--danger)' : pct > 70 ? 'var(--warning)' : 'var(--success)'}">${pct}% filled</span>
            </div>
            <div class="seats-bar mt-8">
              <div class="seats-fill ${pct > 90 ? 'critical' : pct > 70 ? 'low' : ''}" style="width:${pct}%"></div>
            </div>
          </div>
        </div>`;
      }).join('')}
    </div>
  `;
    }

    async function showProgramDetail(programId) {
      const { ok, data } = await api('GET', `/api/programs/${programId}`);
      if (!ok) { toast('Failed to load program details', 'error'); return; }
      const p = data.data;
      const branches = p.branches || [];

      const modal = createModal(`${p.program_name} (${p.degree_type})`, `
    <p class="text-muted text-sm mb-16">${p.eligibility_criteria || ''}</p>
    <div class="form-section-title">Available Branches</div>
    ${branches.map(b => `
      <div style="background:var(--gray-50);border:1px solid var(--gray-200);border-radius:8px;padding:14px;margin-bottom:10px">
        <div class="flex justify-between items-center">
          <div>
            <div class="fw-600">${b.branch_name}</div>
            <div class="text-sm text-muted">${b.branch_code} • Cutoff: ${b.cutoff_percentile || '-'}%ile</div>
          </div>
          <span class="badge ${b.available_seats > 0 ? 'badge-green' : 'badge-red'}">${b.available_seats} seats</span>
        </div>
      </div>`).join('')}
    <button class="btn btn-primary btn-full mt-16" onclick="closeModal();showPage('enrollment')">Apply for This Program</button>
  `);
      document.body.appendChild(modal);
    }

    // ══════════════════════════════════════════════
    //  ENROLLMENT
    // ══════════════════════════════════════════════
    // Enrollment wizard state
    let _enrState = { programId: null, branchId: null, category: 'General', cgpa: 0, enrollmentId: null, selectedElective: [], selectedBonus: [] };

    async function renderEnrollment(area) {
      area.innerHTML = '<div class="page-loading"><div class="spinner dark"></div></div>';
      const [enrollRes, progRes, profRes] = await Promise.all([
        api('GET', '/api/enrollment/status'),
        api('GET', '/api/programs'),
        api('GET', '/api/students/profile'),
      ]);
      const enrollments  = enrollRes.data?.data || [];
      const allPrograms  = progRes.data?.data   || [];
      const profile      = profRes.data?.data   || {};
      _enrState.category = profile.category || 'General';

      // Build set of degree types student is already enrolled in
      const enrolledDegreeTypes = new Set(enrollments.map(e => e.degree_type));

      // Only show programs of degree types NOT already enrolled
      const available = allPrograms.filter(p => !enrolledDegreeTypes.has(p.degree_type));

      const degreeIcons = { UG:'🎓', PG:'🏛️', Diploma:'📜' };
      const degreeColor = { UG:'#4f46e5', PG:'#10b981', Diploma:'#f59e0b' };

      // ── Current enrollment banner ──
      const enrolledBanner = enrollments.length ? `
        <div class="card" style="margin-bottom:16px;border-left:4px solid #10b981">
          <div class="card-body" style="padding:14px 16px">
            <div class="fw-600" style="color:#10b981;margin-bottom:8px">📚 Currently Enrolled</div>
            ${enrollments.map(e => `
            <div style="display:flex;justify-content:space-between;align-items:center;padding:6px 0;border-bottom:1px solid var(--gray-100)">
              <div><span class="fw-600">${e.program_name}</span> <span class="text-sm text-muted">&bull; ${e.branch_name}</span></div>
              <span class="badge badge-${e.degree_type==='UG'?'blue':'green'}">${e.degree_type}</span>
            </div>`).join('')}
            ${enrolledDegreeTypes.size ? `<div class="text-sm" style="margin-top:8px;color:#f59e0b">
              ⚠️ <strong>${[...enrolledDegreeTypes].join(', ')}</strong>-level programs are hidden — already enrolled at this level.
            </div>` : ''}
          </div>
        </div>` : '';

      // ── Fully enrolled state ──
      if (!available.length) {
        area.innerHTML = `${enrolledBanner}
          <div class="card"><div class="card-body" style="text-align:center;padding:48px 24px">
            <div style="font-size:3rem">✅</div>
            <div class="fw-600" style="font-size:1.1rem;margin:12px 0">You're Fully Enrolled!</div>
            <div class="text-sm text-muted">You already have an active enrollment at every available degree level.<br>No further enrollment is possible at this time.</div>
            <button class="btn btn-primary" style="margin-top:20px" onclick="showPage('profile')">📅 View Academic History →</button>
          </div></div>`;
        return;
      }

      area.innerHTML = `
    ${enrolledBanner}
    <div class="card">
      <div class="card-header"><div class="card-title">📋 New Enrollment</div></div>
      <div class="card-body">
        <div id="enroll-steps" class="steps">
          <div class="step active" id="step-1"><div class="step-circle">1</div><div class="step-label">Program</div></div>
          <div class="step" id="step-2"><div class="step-circle">2</div><div class="step-label">Branch & Fees</div></div>
          <div class="step" id="step-3"><div class="step-circle">3</div><div class="step-label">Courses</div></div>
          <div class="step" id="step-4"><div class="step-circle">4</div><div class="step-label">Confirm</div></div>
        </div>

        <!-- STEP 1: Program Cards (filtered) -->
        <div id="enroll-step-1">
          <div class="form-section-title">Select a Program</div>
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:14px;margin-top:12px">
            ${available.map(p => `
            <div onclick="selectProgram(${p.id},'${p.program_name}')" id="prog-card-${p.id}"
              style="border:2px solid var(--gray-200);border-radius:12px;padding:16px;cursor:pointer;transition:.2s">
              <div style="font-size:1.6rem;margin-bottom:6px">${degreeIcons[p.degree_type]||'📚'}</div>
              <div class="fw-600">${p.program_name}</div>
              <div class="text-sm text-muted">${p.degree_type} &bull; ${p.duration_years} yrs &bull; ${p.total_semesters} sem</div>
              ${p.min_fee ? `<div class="text-sm fw-600" style="color:${degreeColor[p.degree_type]};margin-top:6px">From ₹${Number(p.min_fee).toLocaleString('en-IN')}/sem</div>` : ''}
              <div class="text-sm text-muted" style="margin-top:4px">${p.available_seats} seats left</div>
            </div>`).join('')}
          </div>
          <button class="btn btn-primary mt-20" id="step1-btn" disabled onclick="enrollStep(2)">Next: Choose Branch →</button>
        </div>

        <!-- STEP 2: Branch + Fee Breakdown -->
        <div id="enroll-step-2" class="hidden">
          <div class="form-section-title" id="s2-prog-title">Select Branch</div>
          <div class="form-group">
            <label>Branch / Specialization</label>
            <select id="enroll-branch" onchange="loadFeeBreakdown(this.value)">
              <option value="">-- Choose a Branch --</option>
            </select>
          </div>
          <div class="form-group">
            <label>Admission Type</label>
            <select id="enroll-admission">
              <option value="regular">Regular</option><option value="lateral">Lateral Entry</option><option value="management">Management Quota</option>
            </select>
          </div>
          <div id="fee-breakdown-area"></div>
          <div class="flex gap-8 mt-16">
            <button class="btn btn-secondary" onclick="enrollStep(1)">← Back</button>
            <button class="btn btn-primary" id="step2-btn" disabled onclick="enrollStep(3)">Next: Select Courses →</button>
          </div>
        </div>

        <!-- STEP 3: Course Selection -->
        <div id="enroll-step-3" class="hidden">
          <div class="form-section-title">Select Your Courses — Semester 1</div>
          <div style="display:flex;gap:0;border-bottom:2px solid var(--gray-200);margin-bottom:16px">
            ${['Core (Mandatory)','Electives (Pick ≤2)','⭐ Bonus (CGPA 8+)'].map((t,i)=>`<button onclick="switchCourseTab(${i})" id="ctab-btn-${i}" style="padding:9px 16px;background:none;border:none;border-bottom:${i===0?'2px solid #4f46e5':'none'};color:${i===0?'#4f46e5':'inherit'};font-weight:${i===0?700:400};cursor:pointer;font-size:.85rem">${t}</button>`).join('')}
          </div>
          <div id="courses-loading"><div class="spinner dark" style="margin:20px auto"></div></div>
          <div id="ctab-0"></div>
          <div id="ctab-1" class="hidden"></div>
          <div id="ctab-2" class="hidden"></div>
          <div style="position:sticky;bottom:0;background:var(--content-bg);border-top:1px solid var(--gray-200);padding:12px 0;margin-top:16px;display:flex;justify-content:space-between;align-items:center">
            <div class="text-sm">Credits selected: <strong id="credit-count">0</strong></div>
            <div class="flex gap-8">
              <button class="btn btn-secondary" onclick="enrollStep(2)">← Back</button>
              <button class="btn btn-primary" onclick="enrollStep(4)">Review & Confirm →</button>
            </div>
          </div>
        </div>

        <!-- STEP 4: Confirm -->
        <div id="enroll-step-4" class="hidden">
          <div id="enroll-summary" style="background:var(--gray-50);border:1px solid var(--gray-200);border-radius:12px;padding:20px;margin-bottom:16px"></div>
          <div id="enroll-alert"></div>
          <div class="flex gap-8">
            <button class="btn btn-secondary" onclick="enrollStep(3)">← Back</button>
            <button class="btn btn-success" onclick="confirmEnrollment()">✅ Confirm Enrollment</button>
          </div>
        </div>
      </div>
    </div>`;

    function selectProgram(id, name) {
      document.querySelectorAll('[id^="prog-card-"]').forEach(el => {
        el.style.border = '2px solid var(--gray-200)';
        el.style.background = '';
      });
      const card = document.getElementById(`prog-card-${id}`);
      if (card) { card.style.border = '2px solid #4f46e5'; card.style.background = '#f5f3ff'; }
      _enrState.programId = id;
      document.getElementById('step1-btn').disabled = false;
      api('GET', `/api/programs/${id}`).then(({data}) => {
        const branches = data.data?.branches || [];
        const sel = document.getElementById('enroll-branch');
        if (sel) sel.innerHTML = '<option value="">-- Choose a Branch --</option>' +
          branches.map(b => `<option value="${b.id}">${b.branch_name} (${b.available_seats} seats left)</option>`).join('');
      });
    }

    async function loadFeeBreakdown(branchId) {
      _enrState.branchId = branchId;
      document.getElementById('step2-btn').disabled = !branchId;
      if (!branchId || !_enrState.programId) return;
      const feeDiv = document.getElementById('fee-breakdown-area');
      feeDiv.innerHTML = '<div class="spinner dark" style="margin:16px auto"></div>';
      const { ok, data } = await api('GET', `/api/programs/fee-structure?program_id=${_enrState.programId}&branch_id=${branchId}&semester=1&category=${_enrState.category}`);
      if (!ok) { feeDiv.innerHTML = ''; return; }
      const fees = data.data || [];
      const s = data.summary || {};

      // Compute totals from fees array as fallback (in case summary is missing)
      const mandatoryFees = fees.filter(f => f.is_mandatory || f.is_mandatory === 1);
      const grossFromFees = mandatoryFees.reduce((sum, f) => sum + parseFloat(f.amount || 0), 0);
      const gross      = isFinite(s.gross_total) ? s.gross_total : grossFromFees;
      const waiverAmt  = isFinite(s.waiver_amount) ? s.waiver_amount : 0;
      const waiverPct  = isFinite(s.waiver_percent) ? s.waiver_percent : 0;
      const netPayable = isFinite(s.net_payable) ? s.net_payable : (gross - waiverAmt);

      if (!fees.length) {
        feeDiv.innerHTML = `<div class="alert alert-info" style="margin-top:12px">ℹ️ Fee structure not configured for this branch yet. You can still proceed with enrollment.</div>`;
        _enrState.netFee = 0;
        document.getElementById('step2-btn').disabled = false;
        return;
      }

      feeDiv.innerHTML = `
      <div class="card" style="margin-top:16px">
        <div class="card-header"><div class="card-title">💰 Fee Breakdown — Semester 1</div>
          ${waiverPct>0?`<span class="badge badge-green">${waiverPct}% ${_enrState.category} Waiver Applied</span>`:''}
        </div>
        <div class="card-body">
          ${mandatoryFees.map(f=>`
          <div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--gray-100)">
            <span class="text-sm">${(f.fee_type||'').replace(/_/g,' ')}</span>
            <span class="fw-600">₹${Number(f.amount).toLocaleString('en-IN')}</span>
          </div>`).join('')}
          ${waiverPct>0?`<div style="display:flex;justify-content:space-between;padding:8px 0;color:var(--success)">
            <span class="text-sm">Category Waiver (${_enrState.category} ${waiverPct}% off)</span>
            <span class="fw-600">− ₹${Number(waiverAmt).toLocaleString('en-IN')}</span>
          </div>`:''}
          <div style="display:flex;justify-content:space-between;padding:12px 0;font-size:1rem;font-weight:700;border-top:2px solid var(--gray-200);margin-top:4px">
            <span>Total Payable</span>
            <span style="color:#4f46e5">₹${Number(netPayable).toLocaleString('en-IN')}</span>
          </div>
        </div>
      </div>`;
      _enrState.netFee = netPayable;
    }

    async function enrollStep(n) {
      [1,2,3,4].forEach(i => {
        const stepDiv = document.getElementById(`enroll-step-${i}`);
        if (stepDiv) stepDiv.classList.toggle('hidden', i !== n);
        const stepEl = document.getElementById(`step-${i}`);
        if (stepEl) { stepEl.classList.toggle('active', i === n); stepEl.classList.toggle('done', i < n); }
      });

      if (n === 3) {
        _enrState.branchId = document.getElementById('enroll-branch')?.value;
        await loadCoursesByTab();
      }

      if (n === 4) {
        const prog = document.getElementById('enroll-program') || document.querySelector('[id^="prog-card-"][style*="4f46e5"]');
        const branch = document.getElementById('enroll-branch');
        const allSelected = [..._enrState.selectedElective, ..._enrState.selectedBonus];
        document.getElementById('enroll-summary').innerHTML = `
        <div class="form-section-title">📋 Enrollment Summary</div>
        <div class="text-sm" style="line-height:2.2">
          <div><strong>Program:</strong> ${document.querySelector('[id^="prog-card-"][style*="4f46e5"] .fw-600')?.textContent||'Selected'}</div>
          <div><strong>Branch:</strong> ${branch?.options[branch?.selectedIndex]?.text||''}</div>
          <div><strong>Category:</strong> ${_enrState.category}</div>
          <div><strong>Electives chosen:</strong> ${_enrState.selectedElective.length}</div>
          <div><strong>Bonus courses:</strong> ${_enrState.selectedBonus.length}</div>
          ${_enrState.netFee?`<div><strong>Fee Payable:</strong> <span style="color:#4f46e5;font-size:1.1rem">₹${Number(_enrState.netFee).toLocaleString('en-IN')}</span></div>`:''}
          <div><strong>Academic Year:</strong> ${new Date().getFullYear()}-${String(new Date().getFullYear()+1).slice(-2)}</div>
        </div>`;
      }
    }

    async function loadCoursesByTab() {
      const cgpa = _enrState.cgpa || 0;
      const { ok, data } = await api('GET', `/api/programs/courses-by-semester?branch_id=${_enrState.branchId}&semester=1&cgpa=${cgpa}`);
      document.getElementById('courses-loading').style.display = 'none';
      if (!ok) return;
      const { core, elective, bonus } = data.data || {};
      _enrState.bonusEligible = data.bonus_eligible;

      // Core — auto-selected, readonly
      document.getElementById('ctab-0').innerHTML = core?.length
        ? `<div class="alert alert-info text-sm">📘 These subjects are <strong>mandatory</strong> and auto-enrolled.</div>` +
          core.map(c => `<div style="display:flex;justify-content:space-between;align-items:center;padding:12px;border:1px solid var(--gray-200);border-radius:8px;margin-bottom:8px;background:var(--gray-50)">
            <div><div class="fw-600">${c.course_code} — ${c.course_name}</div><div class="text-sm text-muted">${c.instructor||''} &bull; ${c.credits} Credits</div></div>
            <span class="badge badge-green">✓ Auto</span></div>`).join('')
        : '<div class="text-muted text-sm">No core courses found for this branch.</div>';

      // Electives — pick up to 2
      _enrState.selectedElective = [];
      document.getElementById('ctab-1').innerHTML = elective?.length
        ? `<div class="alert alert-info text-sm">Select <strong>up to 2</strong> elective subjects.</div>` +
          elective.map(c => `<div style="display:flex;justify-content:space-between;align-items:center;padding:12px;border:2px solid var(--gray-200);border-radius:8px;margin-bottom:8px;cursor:pointer" id="elec-${c.id}" onclick="toggleElective(${c.id},this)">
            <div><div class="fw-600">${c.course_code} — ${c.course_name}</div><div class="text-sm text-muted">${c.instructor||''} &bull; ${c.credits} Credits &bull; ${c.seats_left} seats</div></div>
            <span class="badge badge-blue" id="elec-badge-${c.id}">+ Select</span></div>`).join('')
        : '<div class="text-muted text-sm">No elective courses for this semester.</div>';

      // Bonus — locked if CGPA < 8
      _enrState.selectedBonus = [];
      document.getElementById('ctab-2').innerHTML = bonus?.length
        ? (!data.bonus_eligible ? `<div class="alert alert-error">🔒 Bonus courses require CGPA ≥ 8.0. Your current CGPA: <strong>${cgpa||'Not set'}</strong></div>` : `<div class="alert alert-success">🌟 Congratulations! You qualify for bonus courses (CGPA: ${cgpa}).</div>`) +
          bonus.map(c => `<div style="display:flex;justify-content:space-between;align-items:center;padding:12px;border:2px solid ${c.locked?'var(--gray-200)':'#f59e0b'};border-radius:8px;margin-bottom:8px;cursor:${c.locked?'not-allowed':'pointer'};opacity:${c.locked?.5:1}" id="bonus-${c.id}" ${c.locked?'':'onclick="toggleBonus('+c.id+',this)"'}>
            <div><div class="fw-600">⭐ ${c.course_code} — ${c.course_name}</div>
              <div class="text-sm text-muted">${c.instructor||''} &bull; ${c.credits} Credits</div>
              ${c.locked?`<div class="text-sm" style="color:#ef4444;margin-top:2px">${c.lock_reason}</div>`:''}
            </div>
            <span class="badge ${c.locked?'badge-yellow':'badge-green'}" id="bonus-badge-${c.id}">${c.locked?'🔒 Locked':'+ Select'}</span></div>`).join('')
        : '<div class="text-muted text-sm">No bonus courses for this semester.</div>';

      updateCreditCount(core||[]);
    }

    function switchCourseTab(n) {
      [0,1,2].forEach(i => {
        const btn = document.getElementById(`ctab-btn-${i}`);
        const div = document.getElementById(`ctab-${i}`);
        if (btn) { btn.style.borderBottom = i===n?'2px solid #4f46e5':'none'; btn.style.color=i===n?'#4f46e5':''; btn.style.fontWeight=i===n?700:400; }
        if (div) div.classList.toggle('hidden', i!==n);
      });
    }

    function toggleElective(id, el) {
      const idx = _enrState.selectedElective.indexOf(id);
      const badge = document.getElementById(`elec-badge-${id}`);
      if (idx === -1) {
        if (_enrState.selectedElective.length >= 2) { toast('Max 2 electives allowed!', 'warning'); return; }
        _enrState.selectedElective.push(id);
        el.style.border = '2px solid #4f46e5'; el.style.background = '#f5f3ff';
        if (badge) { badge.textContent = '✓ Selected'; badge.className = 'badge badge-green'; }
      } else {
        _enrState.selectedElective.splice(idx, 1);
        el.style.border = '2px solid var(--gray-200)'; el.style.background = '';
        if (badge) { badge.textContent = '+ Select'; badge.className = 'badge badge-blue'; }
      }
    }

    function toggleBonus(id, el) {
      const idx = _enrState.selectedBonus.indexOf(id);
      const badge = document.getElementById(`bonus-badge-${id}`);
      if (idx === -1) {
        _enrState.selectedBonus.push(id);
        el.style.border = '2px solid #f59e0b'; el.style.background = '#fffbeb';
        if (badge) { badge.textContent = '✓ Selected'; badge.className = 'badge badge-green'; }
      } else {
        _enrState.selectedBonus.splice(idx, 1);
        el.style.border = '2px solid #f59e0b'; el.style.background = '';
        if (badge) { badge.textContent = '+ Select'; badge.className = 'badge badge-yellow'; }
      }
    }

    function updateCreditCount(core) {
      const coreCredits = core.reduce((s,c) => s + (c.credits||0), 0);
      const el = document.getElementById('credit-count');
      if (el) el.textContent = coreCredits + ' (core only — elective credits add on selection)';
    }

    async function confirmEnrollment() {
      const branchId = parseInt(document.getElementById('enroll-branch')?.value || _enrState.branchId);
      const admissionType = document.getElementById('enroll-admission')?.value || 'regular';
      if (!_enrState.programId || !branchId) {
        toast('Please select a program and branch', 'error'); return;
      }
      const alertEl = document.getElementById('enroll-alert');
      const { ok, data } = await api('POST', '/api/enrollment/register', {
        program_id: parseInt(_enrState.programId),
        branch_id: branchId,
        admission_type: admissionType,
      });
      if (ok) {
        // Also register chosen electives/bonus
        const allExtra = [..._enrState.selectedElective, ..._enrState.selectedBonus];
        if (allExtra.length) {
          await api('POST', '/api/enrollment/register-courses', {
            enrollment_id: data.enrollment_id,
            course_ids: allExtra,
            semester: 1
          });
        }
        alertEl.innerHTML = `<div class="alert alert-success">🎉 Enrollment successful! ID: <strong>${data.enrollment_id}</strong><br>Proceed to fee payment to activate your enrollment.</div>`;
        toast('Enrolled successfully! 🎉', 'success');
        setTimeout(() => showPage('fee-payment'), 2500);
      } else {
        alertEl.innerHTML = `<div class="alert alert-error">${data.message}</div>`;
      }
    }

    // ══════════════════════════════════════════════
    //  MY COURSES
    // ══════════════════════════════════════════════
    async function renderMyCourses(area) {
      const { ok, data } = await api('GET', '/api/enrollment/courses');
      const courses = ok ? (data.data || []) : [];

      if (!courses.length) {
        area.innerHTML = `<div class="empty-state card card-body">
      <div class="empty-icon">📚</div>
      <div class="empty-title">No courses registered yet</div>
      <div class="empty-desc">Courses are automatically registered when you enroll in a program.</div>
      <button class="btn btn-primary btn-sm" style="margin-top:12px" onclick="showPage('enrollment')">Go to Enrollment</button>
    </div>`;
        return;
      }

      const bySemester = courses.reduce((acc, c) => {
        const s = c.semester;
        if (!acc[s]) acc[s] = [];
        acc[s].push(c);
        return acc;
      }, {});

      area.innerHTML = Object.entries(bySemester).map(([sem, list]) => `
    <div class="card mb-16">
      <div class="card-header"><div class="card-title">Semester ${sem}</div></div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Code</th><th>Course Name</th><th>Credits</th><th>Type</th><th>Faculty</th><th>Status</th></tr></thead>
          <tbody>
            ${list.map(c => `
              <tr>
                <td><span class="badge badge-blue">${c.course_code}</span></td>
                <td class="fw-600">${c.course_name}</td>
                <td>${c.credits}</td>
                <td><span class="badge badge-gray">${c.course_type}</span></td>
                <td class="text-sm">${c.faculty_name || 'TBD'}</td>
                <td><span class="badge badge-green">${c.status}</span></td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `).join('');
    }

    // ══════════════════════════════════════════════
    //  FEE PAYMENT
    // ══════════════════════════════════════════════
    async function renderFeePayment(area) {
      const { ok, data } = await api('GET', '/api/payment/pending-fees');

      if (!ok || !data.data?.length) {
        area.innerHTML = `
      <div class="alert alert-info">No pending fees or no active enrollment found.</div>
      ${!ok ? err(data.message) : ''}
      <button class="btn btn-outline" onclick="showPage('enrollment')">Go to Enrollment</button>
    `;
        return;
      }

      const fees = data.data;
      const totalFee = data.total_fees;
      const paid = data.total_paid;
      const pending = data.pending_amount;

      area.innerHTML = `
    <div class="grid-2">
      <div class="card">
        <div class="card-header"><div class="card-title">💳 Fee Payment</div></div>
        <div class="card-body">
          <div class="form-section-title">Fee Breakdown</div>
          <div class="fee-breakdown">
            ${fees.map(f => `
              <div class="fee-row">
                <div class="fee-label">
                  <span>${f.fee_type.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}</span>
                  <span class="fee-badge ${f.is_mandatory ? 'fee-mandatory' : 'fee-optional'}">${f.is_mandatory ? 'Required' : 'Optional'}</span>
                </div>
                <strong>₹${Number(f.amount).toLocaleString('en-IN')}</strong>
              </div>`).join('')}
            <div class="fee-row total">
              <div class="fee-label">Total Fee</div>
              <span>₹${Number(totalFee).toLocaleString('en-IN')}</span>
            </div>
            <div class="fee-row" style="background:#f0fdf4">
              <div class="fee-label" style="color:var(--success)">Already Paid</div>
              <span style="color:var(--success)">₹${Number(paid).toLocaleString('en-IN')}</span>
            </div>
            <div class="fee-row total" style="background:#fef2f2">
              <div class="fee-label" style="color:var(--danger)">Pending Amount</div>
              <span style="color:var(--danger)">₹${Number(pending).toLocaleString('en-IN')}</span>
            </div>
          </div>

          ${pending <= 0 ? `<div class="alert alert-success mt-16">✅ All fees paid! No pending amount.</div>` : `
          <div class="form-section-title" style="margin-top:20px">Select Payment Method</div>
          <div class="payment-methods">
            ${[['💳', 'Card', 'card'], ['📱', 'UPI', 'upi'], ['🏦', 'Net Banking', 'net_banking'], ['💰', 'Wallet', 'wallet']].map(([icon, label, val]) => `
              <div class="method-card" onclick="selectPayMethod('${val}',this)">
                <div class="method-icon">${icon}</div>
                <div>${label}</div>
              </div>`).join('')}
          </div>

          <div id="pay-upi" class="hidden form-group">
            <label>UPI ID</label>
            <input type="text" id="upi-id" placeholder="yourname@upi"/>
          </div>
          <div id="pay-card" class="hidden">
            <div class="form-grid">
              <div class="form-group"><label>Card Number</label><input type="text" id="card-num" placeholder="1234 5678 9012 3456"/></div>
              <div class="form-group"><label>Expiry</label><input type="text" id="card-exp" placeholder="MM/YY"/></div>
              <div class="form-group"><label>CVV</label><input type="text" id="card-cvv" placeholder="123"/></div>
              <div class="form-group"><label>Name on Card</label><input type="text" id="card-name"/></div>
            </div>
          </div>
          <div id="pay-net_banking" class="hidden form-group">
            <label>Select Bank</label>
            <select id="bank-name">
              <option>SBI</option><option>HDFC Bank</option><option>ICICI Bank</option>
              <option>Axis Bank</option><option>PNB</option><option>Canara Bank</option>
            </select>
          </div>

          <div id="pay-alert"></div>
          <button class="btn btn-success btn-full btn-lg" style="margin-top:16px" onclick="processPayment(${pending})"
            id="pay-btn" disabled>
            🔒 Pay ₹${Number(pending).toLocaleString('en-IN')}
          </button>
          <p class="text-center text-sm text-muted" style="margin-top:8px">🔒 Secured payment</p>
          `}
        </div>
      </div>

      <div>
        <div class="card mb-16">
          <div class="card-header"><div class="card-title">📊 Payment Summary</div></div>
          <div class="card-body">
            <div style="display:flex;justify-content:space-between;margin-bottom:12px">
              <span class="text-muted">Total Fees</span><strong>₹${Number(totalFee).toLocaleString('en-IN')}</strong>
            </div>
            <div style="display:flex;justify-content:space-between;margin-bottom:12px">
              <span class="text-muted">Paid</span><strong style="color:var(--success)">₹${Number(paid).toLocaleString('en-IN')}</strong>
            </div>
            <div style="display:flex;justify-content:space-between">
              <span class="text-muted">Balance</span><strong style="color:var(--danger)">₹${Number(pending).toLocaleString('en-IN')}</strong>
            </div>
            <hr class="divider"/>
            <div class="seats-bar">
              <div class="seats-fill ${pending > 0 ? 'critical' : ''}" style="width:${paid > 0 ? Math.round((paid / totalFee) * 100) : 0}%"></div>
            </div>
            <div class="text-sm text-muted text-center mt-8">${paid > 0 ? Math.round((paid / totalFee) * 100) : 0}% paid</div>
          </div>
        </div>
        <div class="alert alert-warning">
          ⚠️ <strong>Note:</strong> Enrollment confirmation and hall ticket issuance require full fee payment.
        </div>
      </div>
    </div>
  `;
      appState.fees = fees;
      appState.enrollmentId = fees[0]?.id; // Use fee structure to get enrollment ref

      // Get enrollment id properly
      const enrollRes = await api('GET', '/api/enrollment/status');
      if (enrollRes.ok && enrollRes.data?.data?.length) {
        appState.activeEnrollmentId = enrollRes.data.data[0].id;
      }
    }

    function selectPayMethod(method, el) {
      document.querySelectorAll('.method-card').forEach(c => c.classList.remove('selected'));
      el.classList.add('selected');
      document.getElementById('pay-btn').disabled = false;
      appState.payMethod = method;
      ['upi', 'card', 'net_banking'].forEach(m => {
        const el2 = document.getElementById(`pay-${m}`);
        if (el2) el2.classList.toggle('hidden', m !== method);
      });
    }

    async function processPayment(amount) {
      const method = appState.payMethod;
      const alertEl = document.getElementById('pay-alert');
      const btn = document.getElementById('pay-btn');
      btn.disabled = true;
      btn.innerHTML = '<span class="spinner"></span> Processing...';

      const body = {
        enrollment_id: appState.activeEnrollmentId,
        amount,
        payment_method: method,
        fee_breakdown: (appState.fees || []).map(f => ({ fee_type: f.fee_type, amount: f.amount })),
        upi_id: v('upi-id'),
        bank_name: v('bank-name'),
        card_last4: (v('card-num') || '').slice(-4),
      };

      const { ok, data } = await api('POST', '/api/payment/process', body);
      btn.innerHTML = `🔒 Pay ₹${Number(amount).toLocaleString('en-IN')}`;
      btn.disabled = false;

      if (ok) {
        fireConfetti();
        const pName = currentUser && (currentUser.full_name || currentUser.email) || 'Student';
        alertEl.innerHTML = `<div class="alert alert-success">✅ Payment successful!
      <div class="receipt-box" style="margin-top:12px"><div class="text-sm text-muted">Receipt Number</div><div class="receipt-number">${data.receipt_number}</div></div>
      <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap">
        <button class="btn btn-outline btn-sm" onclick="showPage('receipts')">View All Receipts</button>
        <button class="btn btn-success btn-sm" onclick="downloadReceiptPDF('${data.receipt_number}',${amount},'${method}','${pName}')">📄 Download PDF Receipt</button>
      </div></div>`;
        toast('Payment successful! 🎉','success',5000);
      } else {
        alertEl.innerHTML = `<div class="alert alert-error">${data.message}</div>`;
        toast('Payment failed', 'error');
      }
    }

    // ══════════════════════════════════════════════
    //  RECEIPTS
    // ══════════════════════════════════════════════
    async function renderReceipts(area) {
      const { ok, data } = await api('GET', '/api/payment/history');
      const payments = ok ? (data.data || []) : [];
      const summary = ok ? data.summary : {};

      area.innerHTML = `
    <div class="stat-cards" style="grid-template-columns:repeat(2,1fr)">
      ${statCard('💰', 'Total Paid', '₹' + Number(summary?.total_paid || 0).toLocaleString('en-IN'), 'green')}
      ${statCard('🧾', 'Total Transactions', summary?.successful_count || 0, 'blue')}
    </div>
    <div class="card">
      <div class="card-header"><div class="card-title">Payment History</div></div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Receipt No</th><th>Amount</th><th>Method</th><th>Date</th><th>Status</th><th>Program</th></tr></thead>
          <tbody>
            ${payments.length ? payments.map(p => `
              <tr>
                <td><span class="fw-600">${p.receipt_number || p.payment_id}</span></td>
                <td><strong>₹${Number(p.amount).toLocaleString('en-IN')}</strong></td>
                <td>${(p.payment_method || '').replace(/_/g, ' ')}</td>
                <td class="text-sm">${new Date(p.payment_date).toLocaleString()}</td>
                <td><span class="badge ${p.payment_status === 'completed' ? 'badge-green' : 'badge-yellow'}">${p.payment_status}</span></td>
                <td class="text-sm">${p.program_name || '—'}</td>
              </tr>`).join('') : '<tr><td colspan="6" class="text-center text-muted">No payments found</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>
  `;
    }

    // ══════════════════════════════════════════════
    //  COUNSELLING
    // ══════════════════════════════════════════════
    async function renderCounselling(area) {
      const [cRes, sRes] = await Promise.all([
        api('GET', '/api/counselling/counsellors'),
        api('GET', '/api/counselling/my-sessions'),
      ]);
      const counsellors = cRes.data?.data || [];
      const sessions = sRes.data?.data || [];

      area.innerHTML = `
    <div class="grid-2" style="margin-bottom:24px">
      <div>
        <h3 style="font-size:1rem;font-weight:700;margin-bottom:16px">Available Counsellors</h3>
        <div class="counsellors-grid">
          ${counsellors.map(c => `
            <div class="counsellor-card">
              <div class="counsellor-avatar">${c.name[0]}</div>
              <div class="counsellor-name">${c.name}</div>
              <div class="counsellor-role">${c.designation}</div>
              <div class="counsellor-role" style="font-size:.78rem">${c.specialization}</div>
              <div class="stars">${'⭐'.repeat(Math.round(c.rating || 4))}</div>
              <button class="btn btn-primary btn-full btn-sm" onclick="bookSession(${c.id},'${c.name}')">Book Session</button>
            </div>`).join('')}
        </div>
      </div>
      <div>
        <h3 style="font-size:1rem;font-weight:700;margin-bottom:16px">My Sessions</h3>
        ${sessions.length ? sessions.map(s => `
          <div class="card mb-16" style="box-shadow:none">
            <div class="card-body" style="padding:14px">
              <div class="flex justify-between items-center">
                <div>
                  <div class="fw-600">${s.counsellor_name}</div>
                  <div class="text-sm text-muted">${s.session_date} at ${s.session_time?.substring(0, 5)}</div>
                  <div class="text-sm text-muted">${s.mode === 'online' ? '🖥️ Online' : '🏫 Offline'}</div>
                  ${s.meeting_link ? `<div class="text-sm"><a href="${s.meeting_link}" target="_blank" style="color:var(--primary)">Join Meeting →</a></div>` : ''}
                </div>
                <div style="text-align:right">
                  <span class="badge ${s.status === 'completed' ? 'badge-green' : s.status === 'cancelled' ? 'badge-red' : 'badge-blue'}">${s.status}</span>
                  ${s.status === 'scheduled' ? `<br><button class="btn btn-danger btn-sm" style="margin-top:8px" onclick="cancelSession(${s.id})">Cancel</button>` : ''}
                </div>
              </div>
            </div>
          </div>`).join('') : `
          <div class="empty-state card card-body">
            <div class="empty-icon">🗓️</div>
            <div class="empty-title">No sessions booked</div>
            <div class="empty-desc">Book a counselling session with any of our counsellors.</div>
          </div>`}
      </div>
    </div>
  `;
    }

    async function bookSession(counsellorId, counsellorName) {
      // Get slots for today
      const today = new Date().toISOString().split('T')[0];
      const { ok, data } = await api('GET', `/api/counselling/slots?date=${today}&counsellor_id=${counsellorId}`);
      const slots = ok ? data.data : [];

      let selectedSlot = null;
      let selectedDate = today;

      const modal = createModal(`Book Session — ${counsellorName}`, `
    <div class="form-group">
      <label>Date</label>
      <input type="date" id="book-date" value="${today}" min="${today}" 
        onchange="reloadSlots(${counsellorId}, this.value)"/>
    </div>
    <div style="margin:14px 0">
      <label style="font-size:.85rem;font-weight:500;display:block;margin-bottom:8px">Available Time Slots</label>
      <div class="slot-grid" id="slot-grid">
        ${slots.map(s => `
          <button class="slot-btn ${s.available ? 'available' : 'booked'}"
            ${!s.available ? 'disabled' : ''}
            onclick="selectSlot('${s.time}',this)">${s.time}</button>`).join('')}
      </div>
    </div>
    <div class="form-group">
      <label>Mode</label>
      <select id="book-mode"><option value="online">Online (Video Call)</option><option value="offline">Offline (Campus)</option></select>
    </div>
    <div class="form-group">
      <label>Topics / Questions (optional)</label>
      <textarea class="form-control" id="book-topics" rows="2" placeholder="What would you like to discuss?"></textarea>
    </div>
    <div id="book-alert"></div>
  `, [{ label: 'Cancel', action: 'close', cls: 'btn-secondary' }, { label: 'Confirm Booking', action: `confirmBookSession(${counsellorId})`, cls: 'btn-success' }]);
      document.body.appendChild(modal);
      appState.bookingCounsellorId = counsellorId;
    }

    function selectSlot(time, el) {
      document.querySelectorAll('.slot-btn.available').forEach(b => b.classList.remove('selected'));
      el.classList.add('selected');
      appState.selectedSlot = time;
    }

    async function reloadSlots(counsellorId, date) {
      const { ok, data } = await api('GET', `/api/counselling/slots?date=${date}&counsellor_id=${counsellorId}`);
      const slots = ok ? data.data : [];
      document.getElementById('slot-grid').innerHTML = slots.map(s => `
    <button class="slot-btn ${s.available ? 'available' : 'booked'}" ${!s.available ? 'disabled' : ''}
      onclick="selectSlot('${s.time}',this)">${s.time}</button>`).join('');
      appState.selectedSlot = null;
    }

    async function confirmBookSession(counsellorId) {
      const alertEl = document.getElementById('book-alert');
      if (!appState.selectedSlot) {
        alertEl.innerHTML = '<div class="alert alert-error">Please select a time slot.</div>'; return;
      }
      const body = {
        counsellor_id: counsellorId,
        session_date: document.getElementById('book-date').value,
        session_time: appState.selectedSlot + ':00',
        mode: document.getElementById('book-mode').value,
        topics: document.getElementById('book-topics').value,
      };
      const { ok, data } = await api('POST', '/api/counselling/book', body);
      if (ok) {
        toast('Session booked! 🎉', 'success');
        closeModal();
        showPage('counselling');
      } else {
        alertEl.innerHTML = `<div class="alert alert-error">${data.message}</div>`;
      }
    }

    async function cancelSession(id) {
      if (!confirm('Cancel this session?')) return;
      const { ok, data } = await api('PUT', `/api/counselling/cancel/${id}`);
      if (ok) { toast('Session cancelled', 'info'); showPage('counselling'); }
      else toast(data.message, 'error');
    }

    // ══════════════════════════════════════════════
    //  NOTIFICATIONS
    // ══════════════════════════════════════════════
    async function renderNotifications(area) {
      const { ok, data } = await api('GET', '/api/students/notifications');
      const notifs = ok ? data.data : [];

      area.innerHTML = `
    <div class="card">
      <div class="card-header"><div class="card-title">🔔 Notifications</div></div>
      <div class="card-body">
        ${notifs.length ? notifs.map(n => `
          <div style="display:flex;gap:12px;padding:12px 0;border-bottom:1px solid var(--gray-100)">
            <div style="font-size:1.3rem">${{ payment: '💳', enrollment: '📋', counselling: '🗓️', general: '📢', urgent: '🚨' }[n.notification_type] || '📢'}</div>
            <div style="flex:1">
              <div class="fw-600">${n.title}</div>
              <div class="text-sm text-muted">${n.message}</div>
              <div class="text-sm text-muted" style="margin-top:4px">${new Date(n.created_at).toLocaleString()}</div>
            </div>
            ${!n.is_read ? '<span class="badge badge-blue">New</span>' : ''}
          </div>`).join('') : `
          <div class="empty-state">
            <div class="empty-icon">🔔</div>
            <div class="empty-title">No notifications</div>
          </div>`}
      </div>
    </div>
  `;
    }

    // ══════════════════════════════════════════════
    //  ADMIN PAGES
    // ══════════════════════════════════════════════
    async function renderAdminStudents(area) {
      const { ok, data } = await api('GET', '/api/admin/students');
      const students = ok ? data.data : [];

      area.innerHTML = `
    <div class="card">
      <div class="card-header">
        <div class="card-title">All Students (${data.total || students.length})</div>
        <button class="btn btn-outline btn-sm" onclick="exportCSV('students')">⬇️ Export CSV</button>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Student ID</th><th>Name</th><th>Email</th><th>Program</th><th>Branch</th><th>Category</th><th>Profile</th></tr></thead>
          <tbody>
            ${students.map(s => `
              <tr>
                <td><span class="badge badge-blue">${s.student_id || '—'}</span></td>
                <td class="fw-600">${s.full_name}</td>
                <td class="text-sm">${s.email}</td>
                <td class="text-sm">${s.program_name || 'Not enrolled'}</td>
                <td class="text-sm">${s.branch_name || '—'}</td>
                <td><span class="badge badge-gray">${s.category || 'General'}</span></td>
                <td><span class="badge ${s.profile_completion >= 80 ? 'badge-green' : 'badge-yellow'}">${s.profile_completion || 0}%</span></td>
              </tr>`).join('') || '<tr><td colspan="7" class="text-center text-muted">No students found</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>
  `;
    }

    async function renderAdminPayments(area) {
      const { ok, data } = await api('GET', '/api/admin/payments');
      const payments = ok ? data.data : [];

      area.innerHTML = `
    <div class="card">
      <div class="card-header">
        <div class="card-title">All Payments</div>
        <button class="btn btn-outline btn-sm" onclick="exportCSV('payments')">⬇️ Export CSV</button>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Payment ID</th><th>Student</th><th>Amount</th><th>Method</th><th>Status</th><th>Date</th></tr></thead>
          <tbody>
            ${payments.map(p => `
              <tr>
                <td class="text-sm">${p.payment_id}</td>
                <td><div class="fw-600">${p.full_name}</div><div class="text-sm text-muted">${p.student_id}</div></td>
                <td><strong>₹${Number(p.amount).toLocaleString('en-IN')}</strong></td>
                <td>${(p.payment_method || '').replace(/_/g, ' ')}</td>
                <td><span class="badge ${p.payment_status === 'completed' ? 'badge-green' : 'badge-yellow'}">${p.payment_status}</span></td>
                <td class="text-sm">${new Date(p.payment_date).toLocaleDateString()}</td>
              </tr>`).join('') || '<tr><td colspan="6" class="text-center text-muted">No payments found</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>
  `;
    }

    async function renderAnnouncements(area) {
      const { ok, data } = await api('GET', '/api/admin/announcements');
      const announcements = ok ? data.data : [];

      area.innerHTML = `
    <div class="card mb-16">
      <div class="card-header"><div class="card-title">Create Announcement</div></div>
      <div class="card-body">
        <div class="form-grid">
          <div class="form-group">
            <label>Title</label>
            <input type="text" id="ann-title" placeholder="Announcement title"/>
          </div>
          ${sel('Type', 'ann-type', ['admission', 'exam', 'holiday', 'event', 'important'])}
          ${sel('Audience', 'ann-audience', ['all', 'students', 'faculty'])}
          <div class="form-group">
            <label>Start Date</label><input type="date" id="ann-start"/>
          </div>
          <div class="form-group">
            <label>End Date</label><input type="date" id="ann-end"/>
          </div>
        </div>
        <div class="form-group mt-16">
          <label>Content</label>
          <textarea class="form-control" id="ann-content" rows="3" placeholder="Announcement content..."></textarea>
        </div>
        <button class="btn btn-primary mt-16" onclick="createAnnouncement()">📢 Publish</button>
      </div>
    </div>
    <div class="card">
      <div class="card-header"><div class="card-title">Active Announcements</div></div>
      <div class="card-body">
        ${announcements.length ? announcements.map(a => `
          <div style="padding:14px;border:1px solid var(--gray-200);border-radius:8px;margin-bottom:10px">
            <div class="flex justify-between items-center mb-8">
              <div class="fw-600">${a.title}</div>
              <span class="badge badge-blue">${a.announcement_type}</span>
            </div>
            <div class="text-sm text-muted">${a.content}</div>
            <div class="text-sm text-muted" style="margin-top:6px">📅 ${a.start_date || '—'} to ${a.end_date || '—'} • Audience: ${a.target_audience}</div>
          </div>`).join('') : '<div class="empty-state"><div class="empty-icon">📢</div><div class="empty-title">No announcements</div></div>'}
      </div>
    </div>
  `;
    }

    async function createAnnouncement() {
      const body = {
        title: v('ann-title'),
        content: v('ann-content'),
        announcement_type: v('ann-type'),
        target_audience: v('ann-audience'),
        start_date: v('ann-start'),
        end_date: v('ann-end'),
      };
      const { ok, data } = await api('POST', '/api/admin/announcements', body);
      if (ok) { toast('Announcement published!', 'success'); showPage('announcements'); }
      else toast(data.message, 'error');
    }

    async function exportCSV(type) {
      toast(`Downloading ${type} CSV...`, 'info');
      const res = await fetch(`/api/admin/export/csv?type=${type}`, { headers: { 'Authorization': `Bearer ${token}` } });
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `${type}_export.csv`; a.click();
    }

    // ── Document Verification (Admin) ──────────────
    async function verifyDoc(docId, status) {
      const remarks = status === 'rejected' ? prompt('Rejection reason (optional):') : null;
      const { ok, data } = await api('PUT', `/api/admin/document/${docId}/verify`, { status, remarks });
      if (ok) {
        toast(`Document ${status}!`, 'success');
        showPage('dashboard'); // Refresh to update the pending list
      } else {
        toast(data.message || 'Failed to verify document', 'error');
      }
    }

    // ══════════════════════════════════════════════
    //  MODAL HELPERS
    // ══════════════════════════════════════════════
    function createModal(title, bodyHtml, buttons = []) {
      const overlay = document.createElement('div');
      overlay.className = 'modal-overlay';
      overlay.id = 'active-modal';
      const btns = buttons.length ? buttons : [{ label: 'Close', action: 'close', cls: 'btn-secondary' }];
      overlay.innerHTML = `
    <div class="modal">
      <div class="modal-header">
        <div class="modal-title">${title}</div>
        <button class="modal-close" onclick="closeModal()">✕</button>
      </div>
      <div class="modal-body">${bodyHtml}</div>
      <div class="modal-footer">
        ${btns.map(b => `<button class="btn ${b.cls || 'btn-primary'}" 
          onclick="${b.action === 'close' ? 'closeModal()' : b.action}">${b.label}</button>`).join('')}
      </div>
    </div>`;
      overlay.addEventListener('click', e => { if (e.target === overlay) closeModal(); });
      return overlay;
    }

    function closeModal() {
      const m = document.getElementById('active-modal');
      if (m) m.remove();
    }

    
    // ══ DARK MODE ═══
    function toggleDarkMode(){const isDark=document.documentElement.getAttribute('data-theme')==='dark';const next=isDark?'light':'dark';document.documentElement.setAttribute('data-theme',next);localStorage.setItem('crp_theme',next);const btn=document.getElementById('dark-btn');if(btn)btn.innerHTML=next==='dark'?'☀️ Light':'🌙 Dark';}
    function applyTheme(){const saved=localStorage.getItem('crp_theme')||'light';document.documentElement.setAttribute('data-theme',saved);const btn=document.getElementById('dark-btn');if(btn)btn.innerHTML=saved==='dark'?'☀️ Light':'🌙 Dark';}
    applyTheme();
    // ══ SKELETON ══
    function skeletonStats(n){n=n||4;return '<div class="stat-cards">'+Array(n).fill('<div class="stat-card skeleton skeleton-stat"></div>').join('')+'</div>';}
    function skeletonTable(rows,cols){rows=rows||5;cols=cols||4;const th=Array(cols).fill('<th></th>').join('');const td=Array(cols).fill('<td><div class="skeleton" style="height:14px;border-radius:4px"></div></td>').join('');const trs=Array(rows).fill('<tr>'+td+'</tr>').join('');return '<div class="card"><div class="table-wrap"><table><thead><tr>'+th+'</tr></thead><tbody>'+trs+'</tbody></table></div></div>';}
    // ══ ENHANCED TOAST ══
    const _toastIcons={success:'✅',error:'❌',info:'ℹ️',warning:'⚠️'};
    function toast(msg,type,dur){type=type||'info';dur=dur||4000;const container=document.getElementById('toast-container');if(!container){return;}const el=document.createElement('div');el.className='toast '+type;el.style.setProperty('--dur',dur/1000+'s');el.innerHTML='<span style="font-size:1.1rem">'+(_toastIcons[type]||'ℹ️')+'</span><span style="flex:1">'+msg+'</span><button class="toast-close" onclick="dismissToast(this.parentElement)">✕</button><div class="toast-progress"></div>';el.onclick=function(e){if(!e.target.classList.contains('toast-close'))dismissToast(el);};container.appendChild(el);setTimeout(function(){dismissToast(el);},dur);}
    function dismissToast(el){if(!el||el.classList.contains('out'))return;el.classList.add('out');setTimeout(function(){el.remove();},280);}
    // ══ TICKER ══
    async function loadTicker(){const r=await api('GET','/api/admin/announcements');if(!r.ok)return;const items=(r.data.data||[]).slice(0,8);if(!items.length)return;const inner=document.getElementById('ticker-inner');if(inner){inner.textContent=items.map(function(a){return '📌 '+a.title;}).join('   ·   ');const bar=document.getElementById('ticker-bar');if(bar)bar.classList.add('show');}}
    // ══ LIVE SEARCH ══
    let _searchCache={students:[],programs:[]};
    async function handleSearch(q){const box=document.getElementById('search-results');if(!box)return;if(!q.trim()){box.classList.remove('show');return;}if(!_searchCache.students.length){const r=await api('GET','/api/admin/students');_searchCache.students=(r.data&&r.data.data)||[];}if(!_searchCache.programs.length){const r=await api('GET','/api/programs');_searchCache.programs=(r.data&&r.data.data)||[];}const lq=q.toLowerCase();const stu=_searchCache.students.filter(function(s){return(s.full_name||'').toLowerCase().includes(lq)||(s.email||'').toLowerCase().includes(lq);}).slice(0,4);const progs=_searchCache.programs.filter(function(p){return(p.program_name||'').toLowerCase().includes(lq);}).slice(0,3);if(!stu.length&&!progs.length){box.innerHTML='<div class="search-result-item" style="color:#6b7280">No results found</div>';}else{box.innerHTML=(stu.length?'<div style="padding:6px 14px;font-size:.72rem;font-weight:700;text-transform:uppercase;color:#6b7280">Students</div>':'')+stu.map(function(s){return '<div class="search-result-item" onclick="showPage(\'admin-students\');closeSearch()"><span style="font-size:1.1rem">👤</span><div><div class="fw-600">'+s.full_name+'</div><div class="text-sm text-muted">'+s.email+'</div></div></div>';}).join('')+(progs.length?'<div style="padding:6px 14px;font-size:.72rem;font-weight:700;text-transform:uppercase;color:#6b7280">Programs</div>':'')+progs.map(function(p){return '<div class="search-result-item" onclick="showPage(\'programs\');closeSearch()"><span style="font-size:1.1rem">🎓</span><div><div class="fw-600">'+p.program_name+'</div></div></div>';}).join('');}box.classList.add('show');}
    function closeSearch(){const box=document.getElementById('search-results');if(box)box.classList.remove('show');const inp=document.getElementById('global-search');if(inp)inp.value='';}
    document.addEventListener('click',function(e){if(!e.target.closest('#global-search-wrap'))closeSearch();});
    // ══ CHART.JS ══
    let _charts={};
    function destroyCharts(){Object.values(_charts).forEach(function(c){try{c.destroy();}catch(e){}});_charts={};}
    function renderAdminCharts(stats,programStats){destroyCharts();const revCtx=document.getElementById('revenue-chart');if(revCtx&&typeof Chart!=='undefined'){const months=['Oct','Nov','Dec','Jan','Feb','Mar'];const base=Number(stats.total_revenue||0);const revData=months.map(function(_,i){return Math.round(base*(0.3+i*0.14));});revData[revData.length-1]=base;_charts.revenue=new Chart(revCtx,{type:'bar',data:{labels:months,datasets:[{label:'Revenue (₹)',data:revData,backgroundColor:'rgba(79,70,229,.7)',borderColor:'#4f46e5',borderWidth:2,borderRadius:6}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{y:{beginAtZero:true,ticks:{callback:function(v){return '₹'+v.toLocaleString('en-IN');}}}}}});}const pieCtx=document.getElementById('program-pie');if(pieCtx&&typeof Chart!=='undefined'&&programStats&&programStats.length){_charts.pie=new Chart(pieCtx,{type:'doughnut',data:{labels:programStats.map(function(p){return p.program_name;}),datasets:[{data:programStats.map(function(p){return p.enrolled_count||0;}),backgroundColor:['#4f46e5','#10b981','#f59e0b','#ef4444','#3b82f6','#8b5cf6'],borderWidth:2,borderColor:'#fff'}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{position:'bottom',labels:{boxWidth:12,font:{size:11}}}}}});}}
    // ══ CONFETTI ══
    function fireConfetti(){if(typeof confetti==='undefined')return;const end=Date.now()+2500;const colors=['#4f46e5','#10b981','#f59e0b','#ef4444','#3b82f6'];(function frame(){confetti({particleCount:3,angle:60,spread:55,origin:{x:0},colors:colors});confetti({particleCount:3,angle:120,spread:55,origin:{x:1},colors:colors});if(Date.now()<end)requestAnimationFrame(frame);})();}
    // ══ PDF RECEIPT ══
    function downloadReceiptPDF(receiptNumber,amount,method,studentName){try{const{jsPDF}=window.jspdf;const doc=new jsPDF({unit:'mm',format:'a5'});const W=doc.internal.pageSize.getWidth();doc.setFillColor(79,70,229);doc.rect(0,0,W,32,'F');doc.setTextColor(255,255,255);doc.setFontSize(16);doc.setFont('helvetica','bold');doc.text('CourseReg Pro',10,14);doc.setFontSize(10);doc.setFont('helvetica','normal');doc.text('Fee Payment Receipt',10,22);doc.text(new Date().toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'}),W-10,22,{align:'right'});doc.setFillColor(240,253,244);doc.setDrawColor(16,185,129);doc.roundedRect(10,38,W-20,18,3,3,'FD');doc.setTextColor(6,95,70);doc.setFontSize(8);doc.setFont('helvetica','bold');doc.text('RECEIPT NUMBER',W/2,44,{align:'center'});doc.setFontSize(14);doc.text(receiptNumber||'RCP-XXXXXX',W/2,52,{align:'center'});doc.setTextColor(55,65,81);doc.setFontSize(9);doc.setFont('helvetica','normal');[['Student Name',studentName||'Student'],['Amount Paid','Rs.'+Number(amount).toLocaleString('en-IN')],['Payment Method',(method||'').replace(/_/g,' ')],['Payment Date',new Date().toLocaleString('en-IN')],['Status','COMPLETED']].forEach(function(row,i){const y=68+i*12;doc.setFillColor(i%2===0?249:255,i%2===0?250:255,i%2===0?251:255);doc.rect(10,y-5,W-20,11,'F');doc.setFont('helvetica','bold');doc.setTextColor(107,114,128);doc.text(row[0],14,y+1);doc.setFont('helvetica','normal');doc.setTextColor(17,24,39);doc.text(String(row[1]),W-14,y+1,{align:'right'});});doc.setFillColor(79,70,229);doc.rect(0,doc.internal.pageSize.getHeight()-16,W,16,'F');doc.setTextColor(255,255,255);doc.setFontSize(7);doc.text('Computer-generated receipt.',W/2,doc.internal.pageSize.getHeight()-9,{align:'center'});doc.save('Receipt_'+(receiptNumber||'payment')+'.pdf');toast('Receipt downloaded!','success');}catch(e){toast('PDF error: '+e.message,'error');}}
    // ══ STUDENT ID CARD ══
    async function showStudentIDCard(){const r=await api('GET','/api/students/profile');if(!r.ok){toast('Could not load profile','error');return;}const p=(r.data&&r.data.data)||{};const modal=createModal('🪪 Student ID Card','<div class="id-card"><div class="id-card-header"><div><div style="font-size:1.8rem">🎓</div><div style="font-size:1rem;font-weight:700;opacity:.9">CourseReg Pro</div></div><div class="qr-placeholder">⬛</div></div><div class="id-card-avatar">'+(p.full_name||'S')[0].toUpperCase()+'</div><div style="font-size:1.1rem;font-weight:800;margin-bottom:8px">'+(p.full_name||'Student')+'</div><div class="id-card-detail">Student ID: <strong>'+(p.student_id||'Pending')+'</strong></div><div class="id-card-detail">Program: <strong>'+(p.program_name||'Not enrolled')+'</strong></div><div class="id-card-detail">Branch: <strong>'+(p.branch_name||'—')+'</strong></div><div class="id-card-footer"><span>AY: '+new Date().getFullYear()+'-'+String(new Date().getFullYear()+1).slice(-2)+'</span><span>'+(p.email||'')+'</span></div></div><div style="text-align:center;margin-top:16px"><button class="btn btn-outline btn-sm" onclick="window.print()">🖨️ Print Card</button></div>',[{label:'Close',action:'close',cls:'btn-secondary'}]);document.body.appendChild(modal);}
    // ══ PROFILE CHECKLIST ══
    function renderProfileChecklist(profile){const checks=[{label:'Basic info (Name, Phone, DOB, Gender)',done:!!(profile.full_name&&profile.phone&&profile.dob&&profile.gender)},{label:'Address filled in',done:!!(profile.address_line1&&profile.city&&profile.state)},{label:'Guardian details',done:!!(profile.guardian_name&&profile.guardian_phone)},{label:'Aadhaar number',done:!!profile.aadhaar_number},{label:'Blood group & category',done:!!(profile.blood_group&&profile.category)},{label:'Profile 80%+ complete',done:(profile.profile_completion||0)>=80}];const done=checks.filter(function(c){return c.done;}).length;const pct=Math.round((done/checks.length)*100);return '<div class="card mt-16"><div class="card-header"><div class="card-title">✅ Profile Checklist</div><span class="badge '+(pct===100?'badge-green':'badge-yellow')+'">'+done+'/'+checks.length+' done</span></div><div class="card-body"><div style="margin-bottom:12px"><div style="display:flex;justify-content:space-between;font-size:.82rem;margin-bottom:4px"><span>Completion</span><span class="fw-600">'+pct+'%</span></div><div class="seats-bar"><div class="seats-fill '+(pct<50?'critical':pct<80?'low':'')+'" style="width:'+pct+'%"></div></div></div>'+checks.map(function(c){return '<div class="checklist-item"><div class="check-circle '+(c.done?'done':'todo')+'">'+(c.done?'✓':'○')+'</div><span>'+c.label+'</span></div>';}).join('')+(pct<100?'<button class="btn btn-primary btn-full mt-16 btn-sm" onclick="showPage(\'profile\')">Complete Profile →</button>':'')+'</div></div>';}
    // ══ REAL-TIME ══
    let _rtCount=0;
    function clearRTBadge(){_rtCount=0;const b=document.getElementById('rt-badge');if(b){b.textContent='0';b.style.display='none';}}
    function startSSE(){try{const es=new EventSource('/api/events?token='+token);es.onmessage=function(e){try{const d=JSON.parse(e.data);if(d.type==='notification'){_rtCount++;const b=document.getElementById('rt-badge');if(b){b.textContent=_rtCount;b.style.display='flex';}toast((d.icon||'🔔')+' '+d.message,d.level||'info',6000);}if(d.type==='announcement'){const inner=document.getElementById('ticker-inner');if(inner)inner.textContent='📌 '+d.title;const bar=document.getElementById('ticker-bar');if(bar)bar.classList.add('show');}}catch(e2){}};es.onerror=function(){es.close();};}catch(e){}}


    // ══════════════════════════════════════════════
    //  BOOT
    // ══════════════════════════════════════════════
    if (token && currentUser) {
      initApp();
    }

  